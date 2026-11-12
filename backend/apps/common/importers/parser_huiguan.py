"""语法一：山东会馆商会（1).docx

- 全文 Normal 样式，章节行「一、…」「（一）…」不具条目语义；
- 条目头 N.标题，商会章节编号从 1 重新开始，故 source_index 按解析顺序分配；
- 字段：归属（商帮类型，留痕 original_category）/地点/核心/来源课程；
- 图片可带前置图题（短行）或后置括注，统一吸附到最近媒体。
"""

from __future__ import annotations

from docx.document import Document

from .base import (
    ENTRY_HEAD_RE,
    FIELD_RE,
    SECTION_RE,
    ParsedEntry,
    ParsedMedia,
    attach_caption,
    clean_title,
    is_caption_line,
    iter_paragraphs,
    rid_to_partname,
)

# 文档级默认分类：归属字段是商帮类型而非平台分类，整体归入街头巷尾
DEFAULT_CATEGORY = "street"


def parse(doc: Document, filename: str) -> list[ParsedEntry]:
    entries: list[ParsedEntry] = []
    current: ParsedEntry | None = None
    current_field = ""
    pending_caption = ""
    media_sort = 0

    def flush() -> None:
        nonlocal current, current_field, pending_caption, media_sort
        if current is not None:
            entries.append(current)
        current = None
        current_field = ""
        pending_caption = ""
        media_sort = 0

    for paragraph, rids in iter_paragraphs(doc):
        text = paragraph.text.strip()

        # 图片优先处理：文档顺序中图片段落不属于任何字段
        if rids and current is not None:
            for rid in rids:
                current.media.append(
                    ParsedMedia(
                        rid=rid,
                        partname=rid_to_partname(doc, rid),
                        sort_order=media_sort,
                        caption=pending_caption,
                    )
                )
                media_sort += 1
            pending_caption = ""
            continue

        if not text:
            continue
        if SECTION_RE.match(text):
            continue

        head = ENTRY_HEAD_RE.match(text)
        field = FIELD_RE.match(text)

        if head and not field:
            flush()
            current = ParsedEntry(
                source_doc=filename,
                source_index=len(entries) + 1,
                title=clean_title(head.group(2)),
                original_category="",
                location_text="",
            )
            continue

        if current is None:
            continue  # 导语/标题等前导内容

        if field:
            label, value = field.group(1), field.group(2).strip()
            if label == "归属":
                current.original_category = value
            elif label == "地点":
                current.location_text = value
            elif label == "来源课程":
                current.source_course = value.strip("《》")
                current_field = ""
            elif label == "核心":
                current_field = "核心"
                if value:
                    current.content_paragraphs.append(value)
            else:
                current_field = ""
            continue

        # 无字段标签的普通段落
        if current_field == "核心":
            if is_caption_line(text):
                # 图题可能先于图片出现，暂存等待下一媒体
                pending_caption = text
                attach_caption(current, text)
            else:
                current.content_paragraphs.append(text)
        elif is_caption_line(text):
            pending_caption = text
            attach_caption(current, text)

    flush()
    return entries
