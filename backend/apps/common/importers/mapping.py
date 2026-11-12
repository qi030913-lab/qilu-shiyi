"""素材原始分类 → 平台七大分类的**显式**映射表。

规则：
- 未命中的原始分类绝不静默归默认，返回 None，由导入命令置 draft 并写入待审报告；
- 会馆/商会类文档整体归属 street，在 parser 层给定，不进本表；
- 映射原值同时保存在 Entry.original_category 留痕。
"""

from __future__ import annotations

CATEGORY_MAPPING: dict[str, str] = {
    # 走进历史的罅隙（学生实践条目）
    "乡野食味": "food",
    "岁时礼俗": "festival",
    "街头巷尾": "street",
    "齐鲁乡音": "dialect",
    "信仰传说": "legend",
    "故园记忆": "memory",
    "文化原创（数字作品）": "innovation",
    # 泰安传说末尾的俗语与谚语合集
    "俗语与谚语": "dialect",
    # 考述文档的类型字段
    "传说": "legend",
    "神话": "legend",
    "民间故事": "legend",
    "典籍溯源": "legend",
}

def map_category(original: str) -> str | None:
    """返回平台分类 key；未登记的原始值返回 None（调用方进待审清单）。"""
    return CATEGORY_MAPPING.get(original.strip())
