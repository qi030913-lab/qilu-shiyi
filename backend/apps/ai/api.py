"""AI 助手一期：后端关键词 mock（无真实 LLM 调用，无 Key）。

阶段 6 在此替换为 OpenAI 兼容服务（LLM_BASE_URL/LLM_API_KEY 仅切环境变量），
表结构 ai_conversations/ai_messages/ai_citations 已在阶段 4 建好；
本阶段不持久化会话，应答引用卡全部指向真实条目。
"""

from __future__ import annotations

import re

from django.utils import timezone
from ninja import Router

from apps.ai.schemas import (
    AiCapability,
    AiCitation,
    AiMessage,
    AiMessageIn,
    AiMessageResult,
    SuggestedQuestion,
)
from apps.common.choices import EntryStatus
from apps.entries.models import Entry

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

CJK_RE = re.compile(r"[一-鿿]")


@router.get("/ai/suggestions", response=list[SuggestedQuestion], summary="推荐提问分组")
def suggestions(request):
    return SUGGESTED_QUESTIONS


@router.get("/ai/capabilities", response=list[AiCapability], summary="五大能力卡")
def capabilities(request):
    return CAPABILITIES


@router.post("/ai/conversations/messages", response=AiMessageResult, summary="关键词 mock 问答（一期无 LLM）")
def send_message(request, payload: AiMessageIn):
    question = payload.content.strip()
    entries = list(
        Entry.objects.filter(status__in=(EntryStatus.PUBLISHED, EntryStatus.FEATURED), deleted_at__isnull=True)
        .prefetch_related("tags")
    )
    tags = {tag.name for e in entries for tag in e.tags.all()}

    def hits(entry: Entry) -> bool:
        if entry.title and entry.title in question:
            return True
        entry_tags = {t.name for t in entry.tags.all()}
        if entry_tags & {t for t in tags if t and t in question}:
            return True
        return any(CJK_RE.match(ch) and ch in entry.title for ch in question)

    picked = [e for e in entries if hits(e)][:3]
    if not picked:
        picked = sorted(entries, key=lambda e: e.view_count, reverse=True)[:2]

    citations = [AiCitation(entryId=e.id, title=e.title, regionName=e.region_name) for e in picked]
    lines = [f'{i + 1}. 《{e.title}》——{e.summary}' for i, e in enumerate(picked)]
    answer = (
        f"关于“{question or '齐鲁乡土文化'}”，平台资料显示：\n"
        + "\n".join(lines)
        + "\n\n（当前为一期模拟回复，正式版将接入 AI 服务并标注条目出处。）"
    )
    message = AiMessage(
        id=0,  # 无持久化会话，前端只用于就地渲染；阶段 6 落库后回填真实 id
        role="assistant",
        content=answer,
        citations=citations,
        createdAt=timezone.now().isoformat(),
    )
    return {"message": message}
