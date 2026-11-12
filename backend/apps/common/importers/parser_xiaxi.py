"""语法三：走进历史的罅隙（条目版）.docx

- 条目头为 Heading 3「N. 标题」，编号连续 1-31；
- 字段：归属（素材原始分类）/地点/学生/核心/来源课程，配图以「配图：」引出；
- 学生行「网络与新媒体（本）25-1　林文静」拆为班级 + 姓名快照。
"""

from __future__ import annotations

import re

from docx.document import Document

from .base import (
    ENTRY_HEAD_RE,
    FIELD_RE,
    ParsedEntry,
    ParsedMedia,
    clean_course,
    clean_title,
    iter_paragraphs,
    rid_to_partname,
)

AUTHOR_RE = re.compile(r"^(?P<class>.+?)[\s　]+(?P<name>[一-龥]{2,4})$")

DEFAULT_CATEGORY = None


def parse_author(raw: str) -> tuple[str, str]:
    match = AUTHOR_RE.match(raw.strip())
    if not match:
        return "", raw.strip()
    return match.group("class").strip(), match.group("name").strip()


def parse(doc: Document, filename: str) -> list[ParsedEntry]:
    entries: list[ParsedEntry] = []
    current: ParsedEntry | None = None
    current_field = ""
    media_sort = 0

    for paragraph, rids in iter_paragraphs(doc):
        text = paragraph.text.strip()
        style = paragraph.style.name

        if rids and current is not None:
            for rid in rids:
                current.media.append(
                    ParsedMedia(rid=rid, partname=rid_to_partname(doc, rid), sort_order=media_sort)
                )
                media_sort += 1
            continue
        if not text:
            continue

        head = ENTRY_HEAD_RE.match(text)
        field = FIELD_RE.match(text)

        if style == "Heading 3" and head:
            if current is not None:
                entries.append(current)
            current = ParsedEntry(
                source_doc=filename,
                source_index=len(entries) + 1,
                title=clean_title(head.group(2)),
                original_category="",
                location_text="",
            )
            current_field = ""
            media_sort = 0
            continue

        if current is None:
            continue

        if field:
            label, value = field.group(1), field.group(2).strip()
            if label == "归属":
                current.original_category = value
            elif label == "地点":
                current.location_text = value
            elif label == "学生":
                current.class_name, current.author_name = parse_author(value)
            elif label == "来源课程":
                current.source_course = clean_course(value)
                current_field = ""
            elif label == "核心":
                current_field = "核心"
                if value:
                    current.content_paragraphs.append(value)
            elif label == "配图":
                current_field = "配图"
            continue

        if current_field == "核心":
            current.content_paragraphs.append(text)

    if current is not None:
        entries.append(current)
    return entries
