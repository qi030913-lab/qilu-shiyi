"""导入器共享数据结构与 python-docx 遍历工具。"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from docx.document import Document

A_BLIP_RID = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed"

# 条目头：1.标题 / 1、标题 / 1．标题（编号与点号间允许空格，兼容「10 .姊妹松」）
ENTRY_HEAD_RE = re.compile(r"^\s*(\d{1,3})\s*[\.．、]\s*(.+?)\s*$")
# 字段行：归属：/地点：/核心：/来源课程：/学生：/配图：
FIELD_RE = re.compile(r"^(归属|地点|核心|关键词|学生|教师|来源课程|来源|配图|摘要)(?:[:：])\s*(.*)$")
# 章句行：一、… / （一）…
SECTION_RE = re.compile(r"^(?:[一二三四五六七八九十]+、|（[一二三四五六七八九十]+）)")

SENTENCE_PUNCT = "。；！？"
# 源文档个别条目头编号重复（如「10. 10 .姊妹松」），剥标题内残留编号
TITLE_RESIDUE_RE = re.compile(r"^(?:\d+\s*[.．、]\s*)+")


def clean_title(text: str) -> str:
    return TITLE_RESIDUE_RE.sub("", text.strip()).strip()


def clean_course(text: str) -> str:
    """课程名归一：先去「实践周」后缀，再剥书名号（顺序反了会残留尾括号）。"""
    return text.strip().removesuffix("实践周").strip().strip("《》").strip()


@dataclass
class ParsedMedia:
    """文档内图片引用：rid 用于回查 doc.part.related_parts 取字节流。"""

    rid: str
    partname: str
    sort_order: int
    caption: str = ""


@dataclass
class ParsedEntry:
    source_doc: str
    source_index: int
    title: str
    original_category: str
    location_text: str
    content_paragraphs: list[str] = field(default_factory=list)
    media: list[ParsedMedia] = field(default_factory=list)
    author_name: str = ""
    school: str = ""
    class_name: str = ""
    source_course: str = ""
    parser_note: str = ""

    @property
    def content(self) -> str:
        return "\n".join(p for p in self.content_paragraphs if p.strip())

    @property
    def summary(self) -> str:
        """取首段前 120 字，优先在句号处收束。"""
        text = self.content.replace("\n", " ").strip()
        if len(text) <= 120:
            return text
        window = text[:120]
        last_stop = max(window.rfind("。"), window.rfind("；"), window.rfind("！"))
        return window[: last_stop + 1] if last_stop >= 40 else window.rstrip("，、；：") + "…"


def iter_paragraphs(doc: Document):
    """按文档顺序产出 (Paragraph, [rid...])，保留图片在段落流中的位置。"""
    for paragraph in doc.paragraphs:
        rids: list[str] = []
        for run in paragraph.runs:
            for blip in run._element.xpath(".//a:blip"):
                rid = blip.get(A_BLIP_RID)
                if rid:
                    rids.append(rid)
        yield paragraph, rids


def rid_to_partname(doc: Document, rid: str) -> str:
    related = doc.part.related_parts.get(rid)
    return str(related.partname) if related is not None else ""


def is_caption_line(text: str) -> bool:
    """短行且无句末标点，视作图片说明（碑记名/图题等）。"""
    text = text.strip()
    if not text or len(text) > 30:
        return False
    return not any(mark in text for mark in SENTENCE_PUNCT)


def attach_caption(entry: ParsedEntry, caption: str) -> None:
    """图注挂到最近一张图；图尚未出现时挂到下一张（由 parser 兜底清空）。"""
    caption = caption.strip("（）() ")
    if not caption:
        return
    if entry.media:
        entry.media[-1].caption = caption
