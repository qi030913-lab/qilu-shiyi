"""AI 助手 schema，与前端 AiMessage/AiCitation 等同构。"""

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


class AiMessageResult(Schema):
    message: AiMessage


class AiMessageIn(Schema):
    content: str
    conversationId: int | None = None
