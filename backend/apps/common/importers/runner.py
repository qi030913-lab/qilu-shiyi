"""导入编排：解析 → 分类/地区解析 → 媒体校验 → 幂等落库 → 零静默丢失报告。

每个文档一个事务；dry-run 只解析与校验，不写库、不写媒体文件。
"""

from __future__ import annotations

import hashlib
import io
import json
from dataclasses import asdict, dataclass, field
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.db import transaction
from docx import Document
from PIL import Image

from apps.common.choices import EntryStatus, GeoPrecision, MediaType
from apps.entries.models import Entry, EntryTopic
from apps.geo.models import Region
from apps.media.models import EntryMedia, Media
from apps.taxonomy.models import Category, Course, Tag, Topic

from .base import clean_course
from .factory import PARSERS, parse_document
from .mapping import map_category
from .region_match import RegionMatcher

PIL_FORMAT_EXT = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp", "GIF": "gif"}
LOW_QUALITY_WIDTH = 400


@dataclass
class FileReport:
    file: str
    parser: str = ""
    entries_seen: int = 0
    entries_created: int = 0
    entries_updated: int = 0
    media_parts_total: int = 0
    media_seen: int = 0
    media_created: int = 0
    media_reused: int = 0
    media_unreferenced: list[str] = field(default_factory=list)
    low_quality: list[str] = field(default_factory=list)
    extension_fixed: list[str] = field(default_factory=list)
    media_errors: list[str] = field(default_factory=list)
    entries_without_media: list[str] = field(default_factory=list)
    entries_without_cover: list[str] = field(default_factory=list)
    unmapped_categories: list[dict] = field(default_factory=list)
    category_default_applied: list[dict] = field(default_factory=list)
    region_issues: list[dict] = field(default_factory=list)
    empty_content: list[str] = field(default_factory=list)

    def has_loss(self) -> bool:
        return bool(
            self.unmapped_categories
            or self.region_issues
            or self.media_errors
            or self.empty_content
            or self.media_unreferenced
        )


def _load_docx(path: Path) -> Document:
    return Document(str(path))


def _embedded_media_parts(doc: Document) -> list[str]:
    """docx 包内 word/media 下的全部部件名（含未被任何条目引用的）。"""
    return sorted(str(p.partname) for p in doc.part.package.iter_parts() if "/media/" in str(p.partname))


def _validate_image(blob: bytes, original_name: str) -> dict:
    """Pillow 校验，返回媒体元数据；无扩展名文件按 PIL 格式嗅探补齐。"""
    had_no_ext = "." not in Path(original_name).name
    suffix = Path(original_name).suffix.lower().lstrip(".")
    with Image.open(io.BytesIO(blob)) as image:
        image.load()
        width, height = image.size
        pil_format = (image.format or "").upper()
    if not suffix:
        suffix = PIL_FORMAT_EXT.get(pil_format, "bin")
    return {
        "width": width,
        "height": height,
        "ext": suffix,
        "had_no_ext": had_no_ext,
        "is_low_quality": width < LOW_QUALITY_WIDTH,
        "mime": Image.MIME.get(pil_format, "application/octet-stream"),
    }


def _inspect_media(doc: Document, rid: str, original_name: str, report: FileReport, dry_sha: set[str] | None):
    """校验并统计一个媒体引用。

    正式运行：sha256 命中即复用，否则建 Media 行并落文件。
    dry-run：只做 Pillow 校验与进程内 sha 去重统计，绝不写盘写库。
    """
    related = doc.part.related_parts.get(rid)
    if related is None:
        report.media_errors.append(f"{original_name}: rId {rid} 无法解析")
        return None
    blob = related.blob
    sha = hashlib.sha256(blob).hexdigest()

    if dry_sha is not None:
        if sha in dry_sha:
            report.media_reused += 1
            return None
        dry_sha.add(sha)
        try:
            meta = _validate_image(blob, original_name)
        except Exception as exc:  # noqa: BLE001 - Pillow 异常类型不可枚举，入报告不静默
            report.media_errors.append(f"{original_name}: 图片校验失败 {exc}")
            return None
        if meta["had_no_ext"]:
            report.extension_fixed.append(original_name)
        if meta["is_low_quality"]:
            report.low_quality.append(f"{original_name}({meta['width']}x{meta['height']})")
        report.media_created += 1
        return None

    existing = Media.objects.filter(sha256=sha).first()
    if existing:
        report.media_reused += 1
        return existing

    try:
        meta = _validate_image(blob, original_name)
    except Exception as exc:  # noqa: BLE001 - Pillow 异常类型不可枚举，入报告不静默
        report.media_errors.append(f"{original_name}: 图片校验失败 {exc}")
        return None

    if meta["had_no_ext"]:
        report.extension_fixed.append(original_name)
    if meta["is_low_quality"]:
        report.low_quality.append(f"{original_name}({meta['width']}x{meta['height']})")

    media = Media(
        sha256=sha,
        media_type=MediaType.IMAGE,
        original_name=original_name,
        mime=meta["mime"],
        size_bytes=len(blob),
        width=meta["width"],
        height=meta["height"],
        is_low_quality=meta["is_low_quality"],
        had_no_extension=meta["had_no_ext"],
    )
    media.file.save(f"{sha}.{meta['ext']}", ContentFile(blob), save=False)
    media.save()
    report.media_created += 1
    return media


def _resolve_category_key(parser_key: str, original: str) -> tuple[str | None, bool]:
    """先查显式映射表；未命中再用 parser 声明的文档级默认（留痕，不静默）。"""
    if original:
        mapped = map_category(original)
        if mapped:
            return mapped, False
    default_key = getattr(PARSERS[parser_key], "DEFAULT_CATEGORY", None)
    if default_key:
        return default_key, True
    return None, False


def _entry_tags(entry, region: Region, category: Category) -> list[Tag]:
    names = [category.label, region.short_name]
    if entry.original_category and entry.original_category != category.label:
        names.append(entry.original_category)
    tags = []
    for name in names[:3]:
        tag, _ = Tag.objects.get_or_create(name=name)
        tags.append(tag)
    return tags


def run_import(path: Path, *, dry_run: bool, matcher: RegionMatcher) -> FileReport:
    doc = _load_docx(path)
    parser_key, parsed = parse_document(doc, path.name)
    report = FileReport(file=path.name, parser=parser_key, entries_seen=len(parsed))

    embedded = _embedded_media_parts(doc)
    report.media_parts_total = len(embedded)
    referenced_parts = {item.partname for e in parsed for item in e.media}
    report.media_unreferenced = sorted(set(embedded) - referenced_parts)

    dry_sha: set[str] | None = set() if dry_run else None

    # dry-run 也做完整解析与媒体嗅探，保证报告与正式运行一致
    with transaction.atomic():
        for parsed_entry in parsed:
            category_key, default_applied = _resolve_category_key(
                parser_key, parsed_entry.original_category
            )
            if category_key is None:
                report.unmapped_categories.append(
                    {"title": parsed_entry.title, "original_category": parsed_entry.original_category}
                )
                category = Category.objects.get(key="street")  # 占位，不静默：状态置 draft
                status = EntryStatus.DRAFT
            else:
                category = Category.objects.get(key=category_key)
                status = EntryStatus.PUBLISHED
                if default_applied:
                    report.category_default_applied.append(
                        {
                            "title": parsed_entry.title,
                            "original_category": parsed_entry.original_category,
                            "category_key": category_key,
                        }
                    )

            if not parsed_entry.content:
                report.empty_content.append(parsed_entry.title)

            match = matcher.match(parsed_entry.location_text)
            if match.issue:
                report.region_issues.append(
                    {"title": parsed_entry.title, "issue": match.issue, "note": match.note}
                )
            lng, lat = matcher.coordinates(match)

            defaults = {
                "title": parsed_entry.title[:200],
                "category": category,
                "region": match.region,
                "region_name": parsed_entry.location_text or match.region.name,
                "location_lng": lng,
                "location_lat": lat,
                "geo_precision": match.precision or GeoPrecision.CITY,
                "summary": parsed_entry.summary[:500],
                "content": parsed_entry.content,
                "status": status,
                "author_name": parsed_entry.author_name,
                "school": parsed_entry.school,
                "class_name": parsed_entry.class_name,
                "source_doc": parsed_entry.source_doc,
                "source_course": parsed_entry.source_course,
                "original_category": parsed_entry.original_category,
                "parser_note": parsed_entry.parser_note,
            }
            entry, created = Entry.objects.update_or_create(
                source_doc=parsed_entry.source_doc,
                source_index=parsed_entry.source_index,
                defaults=defaults,
            )
            if created:
                report.entries_created += 1
            else:
                report.entries_updated += 1

            if not dry_run:
                entry.tags.clear()
                entry.tags.add(*_entry_tags(parsed_entry, match.region, category))

                entry.entry_topics.all().delete()
                if category_key == "memory":
                    topic = Topic.objects.filter(key="red").first()
                    if topic:
                        EntryTopic.objects.create(entry=entry, topic=topic)

            if parsed_entry.source_course:
                parsed_entry.source_course = clean_course(parsed_entry.source_course)
                defaults["source_course"] = parsed_entry.source_course
                Course.objects.get_or_create(name=parsed_entry.source_course)

            # 媒体：条目内按 rid 去重，低清图不做封面
            if not dry_run:
                entry.media_list.all().delete()
            seen_rids: set[str] = set()
            cover_assigned = False
            for item in parsed_entry.media:
                if item.rid in seen_rids:
                    continue
                seen_rids.add(item.rid)
                report.media_seen += 1
                original_name = item.partname.split("/")[-1] or f"rid-{item.rid}"
                media = _inspect_media(doc, item.rid, original_name, report, dry_sha)
                if media is None:
                    continue
                is_cover = not cover_assigned and not media.is_low_quality
                cover_assigned = cover_assigned or is_cover
                EntryMedia.objects.create(
                    entry=entry,
                    media=media,
                    caption=item.caption[:255],
                    sort_order=item.sort_order,
                    is_cover=is_cover,
                )
            if not parsed_entry.media:
                report.entries_without_media.append(parsed_entry.title)
            if not cover_assigned:
                # 无图或全部为低清图：前端用分类占位封面，显式列清单
                report.entries_without_cover.append(parsed_entry.title)

        if dry_run:
            transaction.set_rollback(True)

    return report


def write_report(reports: list[FileReport], dry_run: bool) -> Path:
    report_dir = Path(settings.IMPORT_REPORT_DIR)
    report_dir.mkdir(parents=True, exist_ok=True)
    from django.utils import timezone

    stamp = timezone.now().strftime("%Y%m%d-%H%M%S")
    suffix = "-dryrun" if dry_run else ""
    path = report_dir / f"import-{stamp}{suffix}.json"
    payload = {
        "generated_at": timezone.now().isoformat(),
        "dry_run": dry_run,
        "totals": _summarize(reports),
        "files": [asdict(r) for r in reports],
    }
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return path


def _summarize(reports: list[FileReport]) -> dict:
    keys = [
        "entries_seen",
        "entries_created",
        "entries_updated",
        "media_parts_total",
        "media_seen",
        "media_created",
        "media_reused",
    ]
    totals = {key: sum(getattr(r, key) for r in reports) for key in keys}
    totals["media_unreferenced"] = sum(len(r.media_unreferenced) for r in reports)
    totals["files_with_issues"] = sum(1 for r in reports if r.has_loss())
    return totals
