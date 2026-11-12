# -*- coding: utf-8 -*-
"""阶段 4 前置勘察：打印四份素材 docx 的段落结构、字段标签、内嵌图片位置与媒体清单。

用法（项目根目录）：
    PYTHONIOENCODING=utf-8 python scripts/inspect_docx.py [文件名片段]
不带参数时输出全部四份文件的摘要。
"""
from __future__ import annotations

import os
import re
import sys
import zipfile
from collections import Counter

from docx import Document

SRC_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "齐鲁拾遗")

ENTRY_HEAD = re.compile(r"^\s*(\d{1,3})[\.\．、]\s*(.+?)\s*$")
FIELD_LABEL = re.compile(r"^(归属|地点|核心|关键词|学生|教师|学生资料来源|来源课程|来源|配图说明|内容模块|摘要|正文)(?:[:：])")


def iter_block_items(doc):
    """按文档顺序产出 (paragraph, [image rId...])，表格在本批素材中不存在，忽略。"""
    for p in doc.paragraphs:
        rids = []
        for run in p.runs:
            blips = run._element.xpath(".//a:blip")
            for blip in blips:
                rid = blip.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed")
                if rid:
                    rids.append(rid)
        yield p, rids


def inspect(path: str) -> None:
    doc = Document(path)
    z = zipfile.ZipFile(path)
    media = [n for n in z.namelist() if n.startswith("word/media/")]
    exts = Counter(os.path.splitext(n)[1].lower() or "<无扩展名>" for n in media)

    print("=" * 95)
    print(os.path.basename(path))
    print(f"段落 {len(doc.paragraphs)} | 媒体 {len(media)} | 扩展名分布 {dict(exts)}")
    print("样式分布:", dict(Counter(p.style.name for p in doc.paragraphs)))

    entry_count = 0
    field_counter: Counter[str] = Counter()
    img_paragraphs = 0
    heads: list[str] = []
    for p, rids in iter_block_items(doc):
        text = p.text.strip()
        if rids:
            img_paragraphs += 1
        m = ENTRY_HEAD.match(text)
        if m and not FIELD_LABEL.match(text):
            entry_count += 1
            heads.append(f"{m.group(1)}. {m.group(2)[:40]}")
        fm = FIELD_LABEL.match(text)
        if fm:
            field_counter[fm.group(1)] += 1

    print(f"疑似条目头（N. 标题）数量: {entry_count} | 含图段落: {img_paragraphs}")
    print("字段标签计数:", dict(field_counter))
    print("条目头清单（前 8 / 后 4）:")
    for h in heads[:8]:
        print("   ", h)
    if len(heads) > 12:
        print("    ...")
    for h in heads[-4:]:
        print("   ", h)

    # 完整段落流（前 45 个非空段），标注图片
    print("-" * 95)
    shown = 0
    for p, rids in iter_block_items(doc):
        text = p.text.strip()
        if not text and not rids:
            continue
        tag = f" <IMG x{len(rids)}>" if rids else ""
        if text:
            print(f"  [{p.style.name}]{tag} {text[:80]}")
        else:
            print(f"  [{p.style.name}]{tag} <纯图片段落>")
        shown += 1
        if shown >= 45:
            break
    print()


def main() -> None:
    keyword = sys.argv[1] if len(sys.argv) > 1 else None
    for fn in sorted(os.listdir(SRC_DIR)):
        if not fn.endswith(".docx"):
            continue
        if keyword and keyword not in fn:
            continue
        inspect(os.path.join(SRC_DIR, fn))


if __name__ == "__main__":
    main()
