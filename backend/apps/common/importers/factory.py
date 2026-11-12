"""按文档签名自动选择 parser。

四份素材文件名稳定，优先按文件名判定（泰安文档混有 2 个 Heading 3，
纯样式签名会误判），文件名未命中时再回退样式签名。
"""

from __future__ import annotations

from docx.document import Document

from . import parser_huiguan, parser_kaoshu, parser_taian, parser_xiaxi

PARSERS = {
    "huiguan": parser_huiguan,
    "taian": parser_taian,
    "xiaxi": parser_xiaxi,
    "kaoshu": parser_kaoshu,
}

FILENAME_SIGNATURES = [
    ("会馆", "huiguan"),
    ("泰安", "taian"),
    ("罅隙", "xiaxi"),
    ("考述", "kaoshu"),
]


def select_parser(doc: Document, filename: str) -> str:
    for fragment, key in FILENAME_SIGNATURES:
        if fragment in filename:
            return key
    styles = {p.style.name for p in doc.paragraphs}
    if "Heading1" in styles:
        return "kaoshu"
    if "Heading 3" in styles:
        return "xiaxi"
    if "Normal (Web)" in styles:
        return "taian"
    return "huiguan"


def parse_document(doc: Document, filename: str):
    key = select_parser(doc, filename)
    return key, PARSERS[key].parse(doc, filename)
