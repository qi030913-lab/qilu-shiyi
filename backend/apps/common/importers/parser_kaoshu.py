"""语法四：齐鲁文化民间故事神话传说考述.docx

- Title/Heading1/Body/Note/Appendix 自定义样式；
- Heading1 形如「1. 舜耕历山与舜井　｜　济南市历下区　｜　传说」，
  三段以全角竖线分隔，类型后缀「（有视频）」剥入备注；
- Note 样式为最近一张图片的图注；Appendix 之后停止解析。
"""

from __future__ import annotations

import re

from docx.document import Document

from .base import (
    ParsedEntry,
    ParsedMedia,
    clean_title,
    iter_paragraphs,
    rid_to_partname,
)

HEAD_RE = re.compile(r"^\s*\d+[\.．、]\s*(.+)$")
VIDEO_SUFFIX_RE = re.compile(r"[（(]有视频[）)]")

# 类型字段（传说/神话/民间故事/典籍溯源）均在显式映射表内，默认值仅兜底
DEFAULT_CATEGORY = "legend"


def split_head(text: str) -> tuple[str, str, str, str]:
    parts = [p.strip() for p in re.split(r"[｜|]", text)]
    if len(parts) < 3:
        return parts[0].strip(), "", "", ""
    title, region, type_text = parts[0], parts[1], parts[2]
    note = ""
    if VIDEO_SUFFIX_RE.search(type_text):
        type_text = VIDEO_SUFFIX_RE.sub("", type_text).strip()
        note = "原文标注含视频素材（docx 内未嵌视频）"
    return title, region, type_text, note


def parse(doc: Document, filename: str) -> list[ParsedEntry]:
    entries: list[ParsedEntry] = []
    current: ParsedEntry | None = None
    media_sort = 0
    stop = False

    for paragraph, rids in iter_paragraphs(doc):
        style = paragraph.style.name
        text = paragraph.text.strip()
        if style == "Appendix":
            stop = True
        if stop:
            break

        if rids and current is not None:
            for rid in rids:
                current.media.append(
                    ParsedMedia(rid=rid, partname=rid_to_partname(doc, rid), sort_order=media_sort)
                )
                media_sort += 1
            continue
        if not text:
            continue

        if style == "Heading1":
            head = HEAD_RE.match(text)
            if current is not None:
                entries.append(current)
            raw_title = head.group(1) if head else text
            title, region, type_text, note = split_head(raw_title)
            title = clean_title(title)
            current = ParsedEntry(
                source_doc=filename,
                source_index=len(entries) + 1,
                title=title,
                original_category=type_text,
                location_text=region,
                parser_note=note,
            )
            media_sort = 0
            continue

        if current is None:
            continue

        if style == "Note":
            if current.media:
                current.media[-1].caption = text
            continue

        if style == "Body":
            current.content_paragraphs.append(text)

    if current is not None:
        entries.append(current)
    return entries
