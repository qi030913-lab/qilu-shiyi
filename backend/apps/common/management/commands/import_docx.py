"""docx 素材导入命令。

用法：
    python manage.py import_docx --dry-run                # 全量预检，不写库不写文件
    python manage.py import_docx                          # 正式导入
    python manage.py import_docx --only 泰安              # 按文件名片段筛选
    python manage.py import_docx --dir /srv/source_docs   # 指定素材目录

幂等键 (source_doc, source_index)，可反复重跑；报告写入
IMPORT_REPORT_DIR，未映射分类/未匹配地区/坏图/无图条目全部显式列出。
"""

from __future__ import annotations

from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from apps.common.importers.region_match import RegionMatcher
from apps.common.importers.runner import run_import, write_report


class Command(BaseCommand):
    help = "导入齐鲁拾遗四份素材 docx（四套语法自动识别，幂等可重跑）"

    def add_arguments(self, parser) -> None:
        parser.add_argument("--dir", default=settings.SOURCE_DOC_DIR, help="素材 docx 目录")
        parser.add_argument("--only", default="", help="只导入文件名包含该片段的文档")
        parser.add_argument("--dry-run", action="store_true", help="只解析校验并出报告，不写库")

    def handle(self, *_args, **options) -> None:
        source_dir = Path(options["dir"])
        if not source_dir.exists():
            raise FileNotFoundError(f"素材目录不存在：{source_dir}")

        paths = sorted(
            p
            for p in source_dir.glob("*.docx")
            if not p.name.startswith("~$") and (not options["only"] or options["only"] in p.name)
        )
        if not paths:
            self.stdout.write(self.style.WARNING(f"目录 {source_dir} 下没有匹配的 docx"))
            return

        matcher = RegionMatcher()
        reports = []
        for path in paths:
            self.stdout.write(f"→ 解析 {path.name}")
            report = run_import(path, dry_run=options["dry_run"], matcher=matcher)
            reports.append(report)
            self._print_file_report(report)

        report_path = write_report(reports, dry_run=options["dry_run"])
        self.stdout.write("=" * 72)
        self.stdout.write(f"报告已写入：{report_path}")
        self._print_final_warning(reports)

    def _print_file_report(self, report) -> None:
        style = self.style
        self.stdout.write(
            f"  parser={report.parser} | 条目 见{report.entries_seen} "
            f"新{report.entries_created} 更{report.entries_updated} | "
            f"媒体 包内{report.media_parts_total} 引用{report.media_seen} "
            f"新{report.media_created} 复用{report.media_reused}"
        )
        if report.media_unreferenced:
            self.stdout.write(
                style.WARNING(
                    f"  未被条目引用的媒体部件 {len(report.media_unreferenced)} 个："
                    f"{', '.join(report.media_unreferenced)}"
                )
            )
        if report.category_default_applied:
            self.stdout.write(
                style.WARNING(
                    f"  应用文档级默认分类 {len(report.category_default_applied)} 条"
                    f"（原值留痕 original_category）"
                )
            )
        if report.entries_without_media:
            self.stdout.write(style.WARNING(f"  无图条目 {len(report.entries_without_media)} 条（前端用分类占位封面）"))
        low_only = [t for t in report.entries_without_cover if t not in report.entries_without_media]
        if low_only:
            self.stdout.write(
                style.WARNING(f"  仅含低清图、无可用封面 {len(low_only)} 条：{', '.join(low_only)}")
            )
        if report.low_quality:
            self.stdout.write(style.WARNING(f"  低清图 {len(report.low_quality)} 张（禁作封面）：{', '.join(report.low_quality[:5])}"))
        if report.extension_fixed:
            self.stdout.write(style.WARNING(f"  无扩展名嗅探补齐 {len(report.extension_fixed)} 张：{', '.join(report.extension_fixed)}"))
        if report.media_errors:
            self.stdout.write(style.ERROR(f"  媒体异常 {len(report.media_errors)} 条：{'; '.join(report.media_errors)}"))
        if report.unmapped_categories:
            self.stdout.write(style.ERROR(f"  未映射分类 {len(report.unmapped_categories)} 条（置 draft 待审）"))
            for item in report.unmapped_categories:
                self.stdout.write(style.ERROR(f"    - {item['title']}：{item['original_category']}"))
        if report.region_issues:
            self.stdout.write(style.ERROR(f"  地区问题 {len(report.region_issues)} 条（省级兜底）"))
            for item in report.region_issues:
                self.stdout.write(style.ERROR(f"    - {item['title']}：{item['note']}"))
        if report.empty_content:
            self.stdout.write(style.ERROR(f"  空正文 {len(report.empty_content)} 条：{', '.join(report.empty_content)}"))

    def _print_final_warning(self, reports) -> None:
        loss = [r.file for r in reports if r.has_loss()]
        if loss:
            self.stdout.write(
                self.style.WARNING(f"存在需人工复核的文档：{', '.join(loss)}（详见报告 JSON，零静默丢失）")
            )
        else:
            self.stdout.write(self.style.SUCCESS("全部条目分类与地区解析通过，无待审项"))
