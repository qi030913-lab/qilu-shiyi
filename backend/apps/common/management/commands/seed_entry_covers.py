"""条目封面种子：把 Seedream 生成的 6 张条目级氛围图挂到指定真实条目。

素材来源与创作意图见
「步履中国参考页面/步履中国参考页面/seedream-素材/README.md」。
映射为显式人工编目（文件名 → 条目精确标题 + 行政区码 + 图注），
零命中或多重命中一律 CommandError，绝不静默乱挂。

幂等口径：
- Media 按 sha256 内容去重（apps.media.services），重跑复用同一行；
- EntryMedia 按 (entry, media) get_or_create，重跑不产生重复挂载；
- 已存在的其他封面链接不抢占、不改动（同序等权时 entry_media 排序
  以 id 小者优先，规范数据集里这 6 条本无 docx 封面）。

用法：
    python manage.py seed_entry_covers             # 读 settings.ENTRY_COVER_DIR
    python manage.py seed_entry_covers --dir <path>
    python manage.py seed_entry_covers --dry-run   # 只校验素材与映射，不写库
"""

from __future__ import annotations

from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.entries.models import Entry
from apps.media.models import EntryMedia
from apps.media.services import get_or_create_image_media

# 显式编目：图片意图（README）与最接近的真实条目人工配对，
# 标题/区划码双重定位，防止同名或跨区误挂。
COVER_SEED = [
    {
        "file": "09-entry-jinan-fair.jpeg",
        "title": "济南商业公所与济南商务总会",
        "adcode": 370100,
        "caption": "济南老城灯会夜色 · Seedream 氛围配图",
    },
    {
        "file": "10-entry-linyi-satang.jpeg",
        "title": "巷口糯米糕：一种南方人眼中的北方味道",
        "adcode": 370902,
        "caption": "山东早餐铺烟火气 · Seedream 氛围配图",
    },
    {
        "file": "11-entry-qingdao-street.jpeg",
        "title": "青岛商务总会",
        "adcode": 370200,
        "caption": "青岛老街里院建筑 · Seedream 氛围配图",
    },
    {
        "file": "12-entry-fishermen.jpeg",
        "title": "胶东商人与商会的人员构成",
        "adcode": 370200,
        "caption": "胶东渔港渔民生计 · Seedream 氛围配图",
    },
    {
        "file": "13-entry-taishan-goddess.jpeg",
        "title": "碧霞元君与“泰山奶奶”",
        "adcode": 370902,
        "caption": "泰山碧霞元君工笔意象 · Seedream 氛围配图",
    },
    {
        "file": "14-entry-yimeng-village.jpeg",
        "title": "莒南山西会馆",
        "adcode": 371327,
        "caption": "沂蒙山区石屋古村 · Seedream 氛围配图",
    },
]


class Command(BaseCommand):
    help = "挂载 6 张 Seedream 条目级氛围封面（幂等，可重跑）"

    def add_arguments(self, parser):
        parser.add_argument(
            "--dir",
            default=settings.ENTRY_COVER_DIR,
            help="封面素材目录（默认 settings.ENTRY_COVER_DIR）",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="只校验素材文件与条目映射，不写库不落盘",
        )

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        seed_dir = Path(options["dir"])
        dry_run = options["dry_run"]
        media_created = media_reused = links_created = links_kept = 0

        for item in COVER_SEED:
            image_path = seed_dir / item["file"]
            if not image_path.is_file():
                raise CommandError(f"封面素材缺失：{image_path}")

            qs = Entry.objects.filter(
                title=item["title"], region_id=item["adcode"], deleted_at__isnull=True
            )
            if qs.count() != 1:
                raise CommandError(
                    f"映射「{item['file']} → {item['title']}({item['adcode']})」"
                    f"命中 {qs.count()} 条，期望恰好 1 条，终止以防误挂"
                )
            entry = qs.get()

            if dry_run:
                self.stdout.write(f"[dry-run] {item['file']} → #{entry.id} {entry.title}")
                continue

            blob = image_path.read_bytes()
            media, created = get_or_create_image_media(blob, item["file"])
            media_created += 1 if created else 0
            media_reused += 0 if created else 1

            link, link_created = EntryMedia.objects.get_or_create(
                entry=entry,
                media=media,
                defaults={
                    "is_cover": True,
                    "caption": item["caption"],
                    "sort_order": 0,
                },
            )
            if link_created:
                links_created += 1
            else:
                # 重跑收敛：保证人工编目的封面标记与图注不被外部改动带偏
                updated = []
                if not link.is_cover:
                    link.is_cover = True
                    updated.append("is_cover")
                if link.caption != item["caption"]:
                    link.caption = item["caption"]
                    updated.append("caption")
                if updated:
                    link.save(update_fields=updated)
                links_kept += 1

        if dry_run:
            self.stdout.write(self.style.SUCCESS(
                f"dry-run 通过：{len(COVER_SEED)} 张素材与条目映射全部可解析，未写库"
            ))
            return

        self.stdout.write(self.style.SUCCESS(
            f"封面种子完成：新建 Media {media_created}、复用 Media {media_reused}；"
            f"新建挂载 {links_created}、既有挂载 {links_kept}"
        ))
