"""C5 装修树复位命令：draft/published 双树回到代码默认树，version 归零。

挂入 scripts/demo_prod.sh 的 reset 链（cleanup_smoke → seed_demo →
seed_entry_covers → seed_relations → reset_site_layout），保证 e2e/冒烟
对装修页的改动（卡片数、Tab、导航显隐等）在当轮结束后彻底复位，
前台匿名回归永远面对与代码硬编码同值的默认树。

用法：
    python manage.py reset_site_layout
"""

from __future__ import annotations

from django.core.management.base import BaseCommand

from apps.siteops import services
from apps.siteops.models import SiteLayout


class Command(BaseCommand):
    help = "把站点装修树（SiteLayout 单例）复位为代码默认树并清空修改人/时间"

    def handle(self, *args, **options) -> None:
        tree = services.default_tree()
        layout, created = SiteLayout.objects.update_or_create(
            id=services.SITE_LAYOUT_ID,
            defaults={
                "draft": tree,
                "published": tree,
                "version": 0,
                "draft_updated_by": None,
                "draft_updated_at": None,
                "published_by": None,
                "published_at": None,
            },
        )
        # 进程内缓存随发布口径一并失效；多 worker 场景其余进程最长 60s 自然过期
        services.invalidate_public_cache()
        action = "创建" if created else "复位"
        self.stdout.write(self.style.SUCCESS(
            f"站点装修树已{action}为默认树：id={layout.id} version=0"
        ))
