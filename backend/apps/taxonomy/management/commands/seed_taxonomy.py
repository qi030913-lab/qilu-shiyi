"""幂等种子化七大文化分类与三大横向专题，口径与前端 categories.ts 完全对齐。"""

from __future__ import annotations

from django.core.management.base import BaseCommand

from apps.taxonomy.models import Category, Topic

CATEGORIES: list[dict] = [
    {"key": "festival", "label": "岁时礼俗", "subtitle": "庙会·年俗·人生礼仪"},
    {"key": "food", "label": "老家味道", "subtitle": "小吃·食俗·老字号"},
    {"key": "street", "label": "街头巷尾", "subtitle": "老街·古村·地名溯源"},
    {"key": "dialect", "label": "齐鲁乡音", "subtitle": "方言·童谣·号子"},
    {"key": "legend", "label": "信仰传说", "subtitle": "民间信仰·神话·传说"},
    {"key": "memory", "label": "故园记忆", "subtitle": "红色印记·村落变迁·老辈故事"},
    {"key": "innovation", "label": "文化两创", "subtitle": "AI影像·故事新编·创意策划"},
]

TOPICS: list[dict] = [
    {"key": "yellow_river", "label": "黄河文化"},
    {"key": "grand_canal", "label": "运河文化"},
    {"key": "red", "label": "红色文化"},
]


class Command(BaseCommand):
    help = "种子化七大分类与三大专题（幂等可重跑）"

    def handle(self, *_args, **_options) -> None:
        cat_created = cat_updated = 0
        for index, item in enumerate(CATEGORIES, start=1):
            _, created = Category.objects.update_or_create(
                key=item["key"],
                defaults={
                    "label": item["label"],
                    "subtitle": item["subtitle"],
                    "sort_order": index,
                    "is_active": True,
                },
            )
            cat_created += int(created)
            cat_updated += int(not created)

        topic_created = topic_updated = 0
        for index, item in enumerate(TOPICS, start=1):
            _, created = Topic.objects.update_or_create(
                key=item["key"], defaults={"label": item["label"], "sort_order": index, "is_active": True}
            )
            topic_created += int(created)
            topic_updated += int(not created)

        self.stdout.write(
            self.style.SUCCESS(
                f"分类：新增 {cat_created} / 更新 {cat_updated}；"
                f"专题：新增 {topic_created} / 更新 {topic_updated}"
            )
        )
