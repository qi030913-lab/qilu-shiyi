"""语法二：泰安传说.docx

两个容错点：
1. 编号断裂：第 2 条「天贶殿」无编号，识别规则为「短标题行 + 下一非空段是归属行」；
2. 末尾「25.归属：俗语与谚语」是俗语合集而非单条，按「俗语：解释」拆成多条
   齐鲁乡音条目，source_index 在文档内顺延，保证幂等键稳定。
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

IDIOM_RE = re.compile(r"^[「『]?(.{2,16}?)[」』]?[：:](.+)$")
SAYINGS_HEAD_RE = re.compile(r"^\s*\d+[\.．、]\s*归属[：:]\s*(.+?)\s*$")

# 常规条目靠显式映射表；无文档级默认，未命中即进待审清单
DEFAULT_CATEGORY = None


def parse(doc: Document, filename: str) -> list[ParsedEntry]:
    blocks = [(p.text.strip(), rids, p.style.name) for p, rids in iter_paragraphs(doc)]
    entries: list[ParsedEntry] = []
    current: ParsedEntry | None = None
    current_field = ""
    media_sort = 0
    sayings_mode = False
    sayings_category = ""
    sayings_location = ""
    sayings_course = ""

    def next_nonempty(idx: int) -> str:
        for j in range(idx + 1, len(blocks)):
            if blocks[j][0]:
                return blocks[j][0]
        return ""

    def new_entry(index: int, title: str, category: str = "", location: str = "") -> ParsedEntry:
        return ParsedEntry(
            source_doc=filename,
            source_index=index,
            title=title,
            original_category=category,
            location_text=location,
        )

    for idx, (text, rids, _style) in enumerate(blocks):
        if rids and current is not None:
            for rid in rids:
                current.media.append(
                    ParsedMedia(rid=rid, partname=rid_to_partname(doc, rid), sort_order=media_sort)
                )
                media_sort += 1
            continue
        if not text:
            continue

        sayings_head = SAYINGS_HEAD_RE.match(text)
        head = ENTRY_HEAD_RE.match(text)
        field = FIELD_RE.match(text)

        # —— 俗语合集入口 ——
        if sayings_head:
            if current is not None:
                entries.append(current)
                current = None
            sayings_mode = True
            sayings_category = sayings_head.group(1)
            continue

        if sayings_mode:
            if field and field.group(1) == "地点":
                sayings_location = field.group(2).strip()
                continue
            if field and field.group(1) == "核心":
                continue
            if field and field.group(1) == "来源课程":
                sayings_course = clean_course(field.group(2))
                continue
            idiom = IDIOM_RE.match(text)
            if idiom:
                title, explanation = idiom.group(1).strip(), idiom.group(2).strip()
                entries.append(
                    ParsedEntry(
                        source_doc=filename,
                        source_index=len(entries) + 1,
                        title=title,
                        original_category=sayings_category,
                        location_text=sayings_location,
                        content_paragraphs=[f"{title}：{explanation}"],
                        source_course=sayings_course,
                        parser_note="由俗语与谚语合集拆分",
                    )
                )
            continue

        # —— 常规条目边界：编号头，或无编号短标题（下一段为归属行）——
        is_head = bool(head and not field)
        is_unnumbered_head = (
            not head
            and not field
            and len(text) <= 30
            and next_nonempty(idx).startswith("归属")
        )
        if is_head or is_unnumbered_head:
            if current is not None:
                entries.append(current)
            title = clean_title(head.group(2)) if head else clean_title(text)
            current = new_entry(len(entries) + 1, title)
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
            elif label == "来源课程":
                current.source_course = clean_course(value)
                current_field = ""
            elif label == "核心":
                current_field = "核心"
                if value:
                    current.content_paragraphs.append(value)
            continue

        if current_field == "核心":
            current.content_paragraphs.append(text)

    if current is not None:
        entries.append(current)
    return entries
