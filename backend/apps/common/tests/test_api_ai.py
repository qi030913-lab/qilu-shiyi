"""AI 助手：mock 应答、会话持久化、归属隔离、SSE 占位与通道选择。"""

import pytest
from django.test import override_settings

from apps.accounts.models import User
from apps.ai.models import AiCitation, AiConversation, AiMessage
from apps.ai.services import MockAiResponder, OpenAiResponder, get_responder, reset_responder
from apps.stats.models import LearningEvent

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def login(client, username: str) -> str:
    resp = client.post("/auth/login", json={"username": username, "password": "demo123456"})
    assert resp.status_code == 200
    return resp.json()["token"]


QUESTION = "潍坊风筝有哪些讲究？"


def test_anonymous_message_is_ephemeral(client):
    before = AiConversation.objects.count()
    resp = client.post("/ai/conversations/messages", json={"content": QUESTION})
    assert resp.status_code == 200
    body = resp.json()
    assert body["conversationId"] is None
    assert body["mode"] == "mock"
    assert body["message"]["id"] == 0  # 匿名消息不落库，占位 id
    assert len(body["message"]["citations"]) > 0
    assert AiConversation.objects.count() == before
    assert "模拟回复" in body["message"]["content"]


def test_empty_question_rejected(client, student_token):
    resp = client.post(
        "/ai/conversations/messages", json={"content": "  "}, headers=auth(student_token)
    )
    assert resp.status_code == 422
    assert resp.json()["code"] == "ai_question_required"


def test_first_message_creates_conversation_and_persists(client, student_token):
    user = User.objects.get(username="demo_student_01")
    resp = client.post(
        "/ai/conversations/messages", json={"content": QUESTION}, headers=auth(student_token)
    )
    assert resp.status_code == 200
    body = resp.json()
    conv_id = body["conversationId"]
    assert conv_id and body["message"]["id"] > 0

    conv = AiConversation.objects.get(id=conv_id, user=user)
    assert conv.message_count == 2
    assert conv.title == QUESTION[:24]
    roles = list(conv.messages.order_by("created_at", "id").values_list("role", flat=True))
    assert roles == ["user", "assistant"]
    assistant = conv.messages.get(role="assistant")
    assert AiCitation.objects.filter(message=assistant).count() == len(
        body["message"]["citations"]
    )
    # 提问进入学习行为流，供教学看板词云聚合
    assert LearningEvent.objects.filter(
        user=user, event_type="ask", payload__term=QUESTION[:50]
    ).exists()


def test_followup_message_appends_same_conversation(client, student_token):
    first = client.post(
        "/ai/conversations/messages", json={"content": QUESTION}, headers=auth(student_token)
    ).json()
    conv_id = first["conversationId"]
    second = client.post(
        "/ai/conversations/messages",
        json={"content": "那杨家埠年画呢？", "conversationId": conv_id},
        headers=auth(student_token),
    )
    assert second.status_code == 200
    assert second.json()["conversationId"] == conv_id
    conv = AiConversation.objects.get(id=conv_id)
    assert conv.message_count == 4
    assert conv.messages.count() == 4


def test_unknown_conversation_returns_404(client, student_token):
    resp = client.post(
        "/ai/conversations/messages",
        json={"content": QUESTION, "conversationId": 999999},
        headers=auth(student_token),
    )
    assert resp.status_code == 404
    assert resp.json()["code"] == "ai_conversation_not_found"


def test_conversation_ownership_isolation(client, student_token):
    owner_resp = client.post(
        "/ai/conversations/messages", json={"content": QUESTION}, headers=auth(student_token)
    ).json()
    conv_id = owner_resp["conversationId"]

    other_token = login(client, "demo_student_02")
    assert client.get(
        f"/ai/conversations/{conv_id}", headers=auth(other_token)
    ).status_code == 404
    assert client.delete(
        f"/ai/conversations/{conv_id}", headers=auth(other_token)
    ).status_code == 404

    listing = client.get("/ai/conversations", headers=auth(other_token)).json()
    assert all(item["id"] != conv_id for item in listing)

    # 属主可见详情，消息按时间正序
    detail = client.get(f"/ai/conversations/{conv_id}", headers=auth(student_token)).json()
    assert detail["messageCount"] == 2
    assert [m["role"] for m in detail["messages"]] == ["user", "assistant"]


def test_conversation_requires_login(client):
    assert client.get("/ai/conversations").status_code == 401
    assert client.post("/ai/conversations", json={"title": "x"}).status_code == 401


def test_create_and_delete_conversation(client, student_token):
    created = client.post(
        "/ai/conversations", json={"title": "研学专题"}, headers=auth(student_token)
    ).json()
    assert created["title"] == "研学专题" and created["messageCount"] == 0

    deleted = client.delete(
        f"/ai/conversations/{created['id']}", headers=auth(student_token)
    ).json()
    assert deleted == {"id": created["id"], "deleted": True}
    assert client.get(
        f"/ai/conversations/{created['id']}", headers=auth(student_token)
    ).status_code == 404


def test_sse_stream_events_and_persistence(client, student_token):
    # Ninja TestClient 只把 headers= 字典译进 request.META（HTTP_ACCEPT 裸 kwarg 不会）
    resp = client.post(
        "/ai/conversations/messages",
        json={"content": QUESTION},
        headers={**auth(student_token), "Accept": "text/event-stream"},
    )
    assert resp.status_code == 200
    assert resp["Content-Type"].startswith("text/event-stream")

    # NinjaResponse 构造时已把流式分块 drain 进 resp.content，streaming_content 已耗尽
    raw = resp.content.decode()
    assert "event: citations" in raw
    assert "event: delta" in raw
    assert "event: done" in raw

    # 流结束后整轮问答已落库，done 事件携带真实消息/会话 id
    conv = AiConversation.objects.filter(user__username="demo_student_01").order_by("-id").first()
    assert conv is not None and conv.message_count == 2
    assert f'"conversationId": {conv.id}' in raw
    assert AiMessage.objects.filter(conversation=conv, role="assistant").exists()
    assert AiCitation.objects.filter(message__conversation=conv).exists()


def test_sse_also_enabled_by_stream_query_param(client, student_token):
    # 无 Accept 头时，?stream=true 同样切 SSE（为无法自定义请求头的流式客户端预留）
    resp = client.post(
        "/ai/conversations/messages?stream=true",
        json={"content": QUESTION},
        headers=auth(student_token),
    )
    assert resp["Content-Type"].startswith("text/event-stream")
    raw = resp.content.decode()
    assert "event: done" in raw


def test_responder_switches_by_env_settings():
    reset_responder()
    assert isinstance(get_responder(), MockAiResponder)  # 一期默认无 Key

    with override_settings(
        LLM_BASE_URL="https://llm.example.invalid/v1", LLM_API_KEY="sk-test-placeholder"
    ):
        reset_responder()
        # 仅构造客户端，不发起任何网络请求（一期无真实 Key/调用）
        assert isinstance(get_responder(), OpenAiResponder)

    reset_responder()
    assert isinstance(get_responder(), MockAiResponder)


def test_mock_citations_reference_visible_entries(client):
    resp = client.post("/ai/conversations/messages", json={"content": "泰山"}).json()
    citations = resp["message"]["citations"]
    assert citations and all(item["entryId"] > 0 and item["title"] for item in citations)


def test_message_feedback_owner_only_and_validated(client, student_token, teacher_token):
    sent = client.post(
        "/ai/conversations/messages", json={"content": QUESTION}, headers=auth(student_token)
    ).json()
    msg_id = sent["message"]["id"]
    assert msg_id > 0

    ok = client.patch(
        f"/ai/messages/{msg_id}/feedback", json={"feedback": "up"}, headers=auth(student_token)
    )
    assert ok.status_code == 200 and ok.json()["feedback"] == "up"
    assert AiMessage.objects.get(id=msg_id).feedback == "up"

    # 取消反馈
    clear = client.patch(
        f"/ai/messages/{msg_id}/feedback", json={"feedback": ""}, headers=auth(student_token)
    )
    assert clear.status_code == 200 and clear.json()["feedback"] == ""

    # 非法取值 422
    bad = client.patch(
        f"/ai/messages/{msg_id}/feedback", json={"feedback": "maybe"}, headers=auth(student_token)
    )
    assert bad.status_code == 422 and bad.json()["code"] == "invalid_feedback"

    # 他人消息 403
    other = client.patch(
        f"/ai/messages/{msg_id}/feedback", json={"feedback": "up"}, headers=auth(teacher_token)
    )
    assert other.status_code == 403

    # 匿名占位消息（id 0）不存在 404
    missing = client.patch(
        "/ai/messages/0/feedback", json={"feedback": "up"}, headers=auth(student_token)
    )
    assert missing.status_code == 404
