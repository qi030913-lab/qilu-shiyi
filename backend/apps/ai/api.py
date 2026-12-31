"""AI 助手：会话持久化 + mock/LLM 双通道 + SSE 流式占位。

- 匿名可问答（视图内 get_optional_user 解析，路由不挂 auth），但不持久化，消息 id 返回 0
- 登录用户首问自动建会话，后续问答携带 conversationId 续写，消息/引用全部落库
- Accept: text/event-stream 或 ?stream=true 时返回 SSE 流（citations → delta* → done），
  一期 mock 分片；query 开关为 EventSequence 等无法自定义请求头的客户端预留
- 真实 LLM 仅由 LLM_BASE_URL + LLM_API_KEY 环境变量开启，代码路径已在 services 预留
"""

from __future__ import annotations

import json

from django.db import transaction
from django.http import StreamingHttpResponse
from django.utils import timezone
from ninja import Router

from apps.ai import schemas as ai_schemas
from apps.ai.models import AiCitation, AiConversation, AiMessage
from apps.ai.services import get_responder, retrieve_citations
from apps.common.api_errors import ApiError, not_found
from apps.common.api_schemas import iso
from apps.common.api_security import BearerAuth, get_optional_user
from apps.stats.models import LearningEvent

# 不设路由级 auth：Ninja 对 auth 回调返回 None 一律 401，无法表达匿名放行；
# 问答端点在视图内用 get_optional_user 可选识别身份，会话管理端点单独挂 BearerAuth。
router = Router(tags=["AI 助手"])

SUGGESTED_QUESTIONS = [
    {
        "group": "推荐提问",
        "questions": [
            "泰山为什么被称为“五岳独尊”？",
            "济南的泉水文化有哪些特点？",
            "鲁菜的起源和代表菜有哪些？",
            "曲阜三孔的历史意义是什么？",
            "推荐一条适合学生的齐鲁文化研学路线",
            "山东有哪些非物质文化遗产？",
        ],
    },
    {
        "group": "田野探访",
        "questions": ["帮我找找关于山东剪纸的图片", "潍坊杨家埠村怎么去？有哪些作坊可参观？"],
    },
    {
        "group": "文化知识",
        "questions": ["分析一下《论语》对齐鲁文化的影响", "齐国与鲁国的文化气质有什么不同？"],
    },
    {
        "group": "学习创作",
        "questions": ["帮我生成一份祭孔大典的研学提纲", "怎么给家乡的老手艺写一份口述史？"],
    },
]

CAPABILITIES = [
    {"key": "search", "title": "智能语义搜索", "desc": "用自然语言，找到想要的文化内容", "icon": "search"},
    {"key": "chat", "title": "AI问答", "desc": "随时提问，深入了解齐鲁文化", "icon": "chat"},
    {"key": "guide", "title": "对话式田野向导", "desc": "规划行程、实地探访的智能伙伴", "icon": "compass"},
    {"key": "push", "title": "智能推送与互动激励", "desc": "个性推荐，激发学习与参与", "icon": "bell"},
    {"key": "vision", "title": "跨模态以图搜图", "desc": "上传图片，发现相似的文化遗产（敬请期待）", "icon": "image"},
]

CONV_TITLE_MAX = 24


# ---------- 输出组装 ----------
def _citation_cards(entries) -> list[ai_schemas.AiCitation]:
    return [ai_schemas.AiCitation(entryId=e.id, title=e.title, regionName=e.region_name) for e in entries]


def _message_out(message: AiMessage) -> ai_schemas.AiMessage:
    return ai_schemas.AiMessage(
        id=message.id,
        role=message.role,
        content=message.content,
        citations=[
            ai_schemas.AiCitation(
                entryId=citation.entry_id,
                title=citation.title,
                regionName=citation.entry.region_name if citation.entry else "",
            )
            for citation in message.citations.all()
        ],
        createdAt=iso(message.created_at),
        feedback=message.feedback,
    )


def _conversation_out(conv: AiConversation) -> ai_schemas.AiConversationOut:
    return ai_schemas.AiConversationOut(
        id=conv.id,
        title=conv.title,
        messageCount=conv.message_count,
        createdAt=iso(conv.created_at),
        updatedAt=iso(conv.updated_at),
    )


def _owned_conversation(user, conversation_id: int) -> AiConversation:
    conv = AiConversation.objects.filter(id=conversation_id, user=user).first()
    if conv is None:
        raise not_found("会话不存在", "ai_conversation_not_found")
    return conv


def _history_dicts(conv: AiConversation) -> list[dict[str, str]]:
    return [
        {"role": m.role, "content": m.content}
        for m in conv.messages.order_by("created_at", "id").only("role", "content")
    ]


def _persist_turn(conv: AiConversation, question: str, answer: str, entries) -> tuple[AiMessage, AiMessage]:
    """一次问答落库：用户消息 + 助手消息 + 引用卡 + 会话计数，单事务。"""
    with transaction.atomic():
        user_msg = AiMessage.objects.create(conversation=conv, role="user", content=question)
        assistant_msg = AiMessage.objects.create(conversation=conv, role="assistant", content=answer)
        AiCitation.objects.bulk_create(
            [
                AiCitation(
                    message=assistant_msg,
                    entry=entry,
                    title=entry.title,
                    snippet=entry.summary[:500],
                    position=position,
                )
                for position, entry in enumerate(entries)
            ]
        )
        if not conv.title:
            conv.title = question[:CONV_TITLE_MAX]
        conv.message_count += 2
        conv.save(update_fields=["title", "message_count", "updated_at"])
    return user_msg, assistant_msg


def _record_ask_event(user, conv: AiConversation | None, question: str) -> None:
    """提问行为入学习事件流，供教学看板提问词云聚合。"""
    LearningEvent.objects.create(
        user=user,
        event_type="ask",
        target_type="ai",
        target_id=str(conv.id) if conv else "",
        payload={"term": question[:50]},
    )


def _sse(event: str, data) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


# ---------- 静态资料 ----------
# C4 起 DB 优先：站点运营可在控制台改 AiContentSetting，查询失败或无行时回落本模块常量
from apps.common.choices import AiContentKey
from apps.siteops.services import get_ai_payload


@router.get("/ai/suggestions", response=list[ai_schemas.SuggestedQuestion], summary="推荐提问分组")
def suggestions(request):
    return get_ai_payload(AiContentKey.SUGGESTED_QUESTIONS)


@router.get("/ai/capabilities", response=list[ai_schemas.AiCapability], summary="五大能力卡")
def capabilities(request):
    return get_ai_payload(AiContentKey.CAPABILITIES)


# ---------- 会话管理（需登录） ----------
# 注意：Ninja 路径参数按 [^/]+ 正则匹配，静态子路径必须先于 {conversation_id} 注册，
# 否则 /ai/conversations/messages 会被参数路由吞掉（405）。
@router.post("/ai/conversations", response=ai_schemas.AiConversationOut, auth=BearerAuth(), summary="新建空会话")
def create_conversation(request, payload: ai_schemas.AiConversationCreateIn):
    conv = AiConversation.objects.create(
        user=request.auth, title=payload.title.strip() or f"新会话 {timezone.now():%m-%d %H:%M}"
    )
    return _conversation_out(conv)


@router.get("/ai/conversations", response=list[ai_schemas.AiConversationOut], auth=BearerAuth(), summary="我的会话列表")
def list_conversations(request):
    convs = AiConversation.objects.filter(user=request.auth).order_by("-updated_at")[:50]
    return [_conversation_out(conv) for conv in convs]


# ---------- 问答（匿名可用，登录持久化）：静态路径，必须在 {id} 路由之前 ----------
@router.post("/ai/conversations/messages", response=ai_schemas.AiMessageResult, summary="AI 问答（mock/LLM 双通道，支持 SSE）")
def send_message(request, payload: ai_schemas.AiMessageIn, stream: bool = False):
    question = payload.content.strip()
    if not question:
        raise ApiError(422, "问题不能为空", "ai_question_required")

    user = get_optional_user(request)
    conv = None
    if user is not None:
        if payload.conversationId:
            conv = _owned_conversation(user, payload.conversationId)
        else:
            conv = AiConversation.objects.create(user=user, title=question[:CONV_TITLE_MAX])

    entries = retrieve_citations(question)
    history = _history_dicts(conv) if conv else []
    responder = get_responder()

    # SSE 占位：同一端点按 Accept 头或 ?stream=true 切流，事件序列 citations → delta* → done
    wants_stream = stream or "text/event-stream" in request.headers.get("Accept", "")
    if wants_stream:
        def event_stream():
            yield _sse("citations", [c.dict() for c in _citation_cards(entries)])
            buffer = ""
            try:
                for delta in responder.stream(question, entries, history):
                    buffer += delta
                    yield _sse("delta", {"content": delta})
            except GeneratorExit:
                # 客户端中途断连：先落库已生成片段再退出，不可在异常后继续 yield
                if user is not None and buffer:
                    _persist_turn(conv, question, buffer, entries)
                    _record_ask_event(user, conv, question)
                raise
            if user is not None:
                _, assistant_msg = _persist_turn(conv, question, buffer, entries)
                _record_ask_event(user, conv, question)
                done = {"messageId": assistant_msg.id, "conversationId": conv.id}
            else:
                done = {"messageId": 0, "conversationId": None}
            yield _sse("done", done)

        return StreamingHttpResponse(event_stream(), content_type="text/event-stream; charset=utf-8")

    # 普通 JSON 通道
    reply = responder.reply(question, entries, history)
    if user is not None:
        _, assistant_msg = _persist_turn(conv, question, reply.content, entries)
        _record_ask_event(user, conv, question)
        message = _message_out(assistant_msg)
        conversation_id = conv.id
    else:
        message = ai_schemas.AiMessage(
            id=0,
            role="assistant",
            content=reply.content,
            citations=_citation_cards(entries),
            createdAt=timezone.now().isoformat(),
        )
        conversation_id = None
    return ai_schemas.AiMessageResult(message=message, conversationId=conversation_id, mode=reply.mode)


# ---------- 参数化会话路由：必须排在所有静态子路径之后 ----------
@router.get(
    "/ai/conversations/{conversation_id}",
    response=ai_schemas.AiConversationDetailOut,
    auth=BearerAuth(),
    summary="会话详情（含全部消息与引用）",
)
def conversation_detail(request, conversation_id: int):
    conv = _owned_conversation(request.auth, conversation_id)
    return ai_schemas.AiConversationDetailOut(
        id=conv.id,
        title=conv.title,
        messageCount=conv.message_count,
        createdAt=iso(conv.created_at),
        updatedAt=iso(conv.updated_at),
        messages=[_message_out(m) for m in conv.messages.order_by("created_at", "id")],
    )


@router.delete(
    "/ai/conversations/{conversation_id}",
    response=ai_schemas.AiConversationDeletedOut,
    auth=BearerAuth(),
    summary="删除会话（级联消息与引用）",
)
def delete_conversation(request, conversation_id: int):
    conv = _owned_conversation(request.auth, conversation_id)
    conv_id = conv.id
    conv.delete()
    return ai_schemas.AiConversationDeletedOut(id=conv_id, deleted=True)


@router.patch(
    "/ai/messages/{message_id}/feedback",
    response=ai_schemas.AiMessage,
    auth=BearerAuth(),
    summary="标记回答有用/无用（仅本人会话消息）",
)
def message_feedback(request, message_id: int, payload: ai_schemas.AiMessageFeedbackIn):
    if payload.feedback not in ("", "up", "down"):
        raise ApiError(422, "反馈仅支持 up/down/空", "invalid_feedback")
    message = AiMessage.objects.filter(id=message_id, role="assistant").first()
    if message is None:
        raise not_found("消息不存在", "message_not_found")
    if message.conversation.user_id != request.auth.id:
        raise ApiError(403, "只能反馈自己的会话消息", "forbidden")
    message.feedback = payload.feedback
    message.save(update_fields=["feedback", "updated_at"])
    return _message_out(message)
