"""AI 助手 schema，与前端 AiMessage/AiCitation/会话类型同构。"""

from __future__ import annotations

from ninja import Schema


class SuggestedQuestion(Schema):
    group: str
    questions: list[str]


class AiCapability(Schema):
    key: str
    title: str
    desc: str
    icon: str


class AiCitation(Schema):
    entryId: int
    title: str
    regionName: str


class AiMessage(Schema):
    id: int
    role: str
    content: str
    citations: list[AiCitation]
    createdAt: str
    feedback: str = ""


class AiMessageResult(Schema):
    message: AiMessage
    # 登录用户的持久化会话 id；匿名提问或未建会话时为 None
    conversationId: int | None = None
    # mock = 本地关键词应答；llm = OpenAI 兼容真实模型
    mode: str = "mock"


class AiMessageIn(Schema):
    content: str
    conversationId: int | None = None


class AiMessageFeedbackIn(Schema):
    feedback: str  # "" / up / down


class AiConversationCreateIn(Schema):
    title: str = ""


class AiConversationOut(Schema):
    id: int
    title: str
    messageCount: int
    createdAt: str
    updatedAt: str


class AiConversationDetailOut(AiConversationOut):
    messages: list[AiMessage]


class AiConversationDeletedOut(Schema):
    id: int
    deleted: bool
