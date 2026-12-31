"""AI 服务层：mock / LLM 双通道，OpenAI 兼容协议预留。

一期（无 LLM_API_KEY）走本地关键词 mock，引用条目全部来自真实条目库；
配置 LLM_BASE_URL + LLM_API_KEY 后，仅切环境变量即走 OpenAI 兼容 chat.completions
（DeepSeek / 通义千问 / GLM 等均兼容该协议），表结构与接口形状不变。

两条通道统一返回 AiReply（正文 + 引用条目），stream() 产出 SSE 文本分片；
引用条目由调用方经 retrieve_citations 统一检索后注入，mock/LLM 均不重复查库。
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from django.conf import settings

from apps.common.choices import VISIBLE_ENTRY_STATUSES
from apps.entries.models import Entry

CJK_RE = re.compile(r"[一-鿿]")
MOCK_FOOTER = "（当前为一期模拟回复，正式版接入 AI 服务后将生成更丰富的解读。）"
# mock 流式分片按句读切分，保留标点；无标点时退回定长切片
SENTENCE_RE = re.compile(r"[^。！？\n]+[。！？\n]*")
HISTORY_LIMIT = 10  # 带给模型的最近消息条数，控制 token 成本


@dataclass
class AiReply:
    """服务层统一应答：正文 + 引用条目（落 AiCitation）+ 通道标识。"""

    content: str
    entries: list[Entry] = field(default_factory=list)
    mode: str = "mock"


# 引用候选池上限：按浏览量取头部，避免条目规模增长后每问全表载入内存（二期接 Qdrant 向量检索）
CITATION_CANDIDATE_CAP = 200


def retrieve_citations(question: str, limit: int = 3) -> list[Entry]:
    """关键词检索：标题包含 → 标签命中 → 单字兜底；无命中回退热门条目。"""
    entries = list(
        Entry.objects.filter(
            status__in=VISIBLE_ENTRY_STATUSES, deleted_at__isnull=True
        )
        .prefetch_related("tags")
        .order_by("-view_count")[:CITATION_CANDIDATE_CAP]
    )
    all_tags = {tag.name for e in entries for tag in e.tags.all()}

    def hits(entry: Entry) -> bool:
        if entry.title and entry.title in question:
            return True
        entry_tags = {t.name for t in entry.tags.all()}
        if entry_tags & {t for t in all_tags if t and t in question}:
            return True
        return any(CJK_RE.match(ch) and ch in entry.title for ch in question)

    picked = [e for e in entries if hits(e)][:limit]
    if not picked:
        picked = sorted(entries, key=lambda e: e.view_count, reverse=True)[:2]
    return picked


def build_mock_answer(question: str, entries: list[Entry]) -> str:
    lines = [f"{i + 1}. 《{e.title}》——{e.summary}" for i, e in enumerate(entries)]
    return (
        f"关于“{question or '齐鲁乡土文化'}”，平台资料显示：\n"
        + "\n".join(lines)
        + f"\n\n{MOCK_FOOTER}"
    )


def chunk_answer(text: str) -> list[str]:
    """mock SSE 分片：按句读切，兜底定长，保证前端打字机节奏。"""
    parts = SENTENCE_RE.findall(text)
    if parts:
        return parts
    return [text[i : i + 24] for i in range(0, len(text), 24)] or [""]


class MockAiResponder:
    """本地关键词应答，零外部依赖，一期默认通道。"""

    mode = "mock"

    def reply(self, question: str, entries: list[Entry], history: list[dict[str, str]] | None = None) -> AiReply:
        return AiReply(content=build_mock_answer(question, entries), entries=entries, mode=self.mode)

    def stream(self, question: str, entries: list[Entry], history: list[dict[str, str]] | None = None):
        yield from chunk_answer(build_mock_answer(question, entries))


class OpenAiResponder:
    """OpenAI 兼容通道：openai SDK 懒加载，仅在配置 Key 后实例化（一期不发起真实调用）。"""

    mode = "llm"

    def __init__(self) -> None:
        from openai import OpenAI  # 懒导入：mock 通道零 SDK 开销

        self._client = OpenAI(base_url=settings.LLM_BASE_URL, api_key=settings.LLM_API_KEY)
        self._model = settings.LLM_MODEL

    def _messages(self, question: str, history: list[dict[str, str]], entries: list[Entry]) -> list[dict]:
        context = "\n".join(f"- 《{e.title}》：{e.summary}" for e in entries)
        system = (
            "你是“齐鲁拾遗”乡土文化研学助手，基于平台条目库回答师生提问，"
            "回答需引用给定资料并标注条目名称，语言通俗、适合中小学生。\n"
            f"可参考的平台条目：\n{context or '（无强相关条目，请基于通识谨慎回答并说明）'}"
        )
        return [
            {"role": "system", "content": system},
            *history[-HISTORY_LIMIT:],
            {"role": "user", "content": question},
        ]

    def reply(self, question: str, entries: list[Entry], history: list[dict[str, str]] | None = None) -> AiReply:
        history = history or []
        completion = self._client.chat.completions.create(
            model=self._model,
            messages=self._messages(question, history, entries),
            stream=False,
        )
        return AiReply(content=completion.choices[0].message.content, entries=entries, mode=self.mode)

    def stream(self, question: str, entries: list[Entry], history: list[dict[str, str]] | None = None):
        history = history or []
        stream = self._client.chat.completions.create(
            model=self._model,
            messages=self._messages(question, history, entries),
            stream=True,
        )
        for chunk in stream:
            delta = chunk.choices[0].delta.content if chunk.choices else None
            if delta:
                yield delta


_responder: MockAiResponder | OpenAiResponder | None = None


def get_responder() -> MockAiResponder | OpenAiResponder:
    """通道选择：同时配置 BASE_URL 与 API_KEY 才走 LLM，否则本地 mock。"""
    global _responder
    if _responder is not None:
        return _responder
    if settings.LLM_BASE_URL and settings.LLM_API_KEY:
        _responder = OpenAiResponder()
    else:
        _responder = MockAiResponder()
    return _responder


def reset_responder() -> None:
    """测试钩子：清理单例，迫使下次 get_responder 按当前 settings 重新选通道。"""
    global _responder
    _responder = None
