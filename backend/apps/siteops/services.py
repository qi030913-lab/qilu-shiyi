"""站点运营服务层：公开可见集过滤、60s 进程缓存、AI 内容 DB 优先读取、C5 装修树。

缓存刻意只做进程内单例字典，不引入 Redis：一期无强一致需求，
多 worker 部署下各进程缓存独立，写操作只失效本进程缓存，
发布后的最长跨 worker 滞后窗口为 60s（runbook 已写明此口径）。
预览态（?preview=1）不读不写缓存，避免管理员视图污染公开缓存。
"""

from __future__ import annotations

import time
from copy import deepcopy

from django.db import DatabaseError, transaction
from django.db.models import Q
from django.utils import timezone

from apps.common.api_errors import conflict, validation
from apps.common.choices import AiContentKey, AnnouncementStatus, BannerPosition
from apps.siteops.models import AiContentSetting, Announcement, Banner, SiteLayout

PUBLIC_CACHE_TTL_SECONDS = 60.0

# cache_key -> (过期 monotonic 时间戳, 模型实例列表)
_cache: dict[str, tuple[float, list]] = {}


def invalidate_public_cache() -> None:
    """所有控制台写操作后调用：公告/Banner 公开缓存整体失效。"""
    _cache.clear()


def _cache_get(key: str) -> list | None:
    hit = _cache.get(key)
    if hit is not None and hit[0] > time.monotonic():
        return hit[1]
    return None


def _cache_set(key: str, rows: list) -> None:
    _cache[key] = (time.monotonic() + PUBLIC_CACHE_TTL_SECONDS, rows)


# ---------- 公告 ----------
def _public_announcement_qs(preview: bool):
    qs = Announcement.objects.select_related("author")
    if not preview:
        now = timezone.now()
        qs = qs.filter(status=AnnouncementStatus.PUBLISHED).filter(
            Q(publish_at__isnull=True) | Q(publish_at__lte=now)
        ).filter(
            Q(expire_at__isnull=True) | Q(expire_at__gte=now)
        )
    return qs.order_by("-is_pinned", "-created_at", "-id")


def get_public_announcements(preview: bool = False) -> list[Announcement]:
    """公开可见公告；preview=True 时并入草稿/未生效/已过期行（管理员预览）。"""
    if preview:
        return list(_public_announcement_qs(True))
    cached = _cache_get("announcements")
    if cached is not None:
        return cached
    rows = list(_public_announcement_qs(False))
    _cache_set("announcements", rows)
    return rows


# ---------- Banner ----------
def _public_banner_qs(preview: bool):
    qs = Banner.objects.select_related("image")
    if not preview:
        qs = qs.filter(is_active=True, position=BannerPosition.HOME_HERO)
    return qs.order_by("sort_order", "id")


def get_public_banners(preview: bool = False) -> list[Banner]:
    if preview:
        return list(_public_banner_qs(True))
    cached = _cache_get("banners")
    if cached is not None:
        return cached
    rows = list(_public_banner_qs(False))
    _cache_set("banners", rows)
    return rows


# ---------- AI 运营内容 ----------
def _ai_fallback(key: str) -> list:
    # 惰性 import 规避 apps.ai.api ↔ 本模块的循环导入；常量是纯字面量，调用时模块必然已加载
    from apps.ai.api import CAPABILITIES, SUGGESTED_QUESTIONS

    return {
        AiContentKey.SUGGESTED_QUESTIONS: SUGGESTED_QUESTIONS,
        AiContentKey.CAPABILITIES: CAPABILITIES,
    }[key]


def get_ai_payload(key: str) -> list:
    """DB 优先；无行或查询失败（如表尚未迁移）时回落 apps.ai.api 模块常量。"""
    try:
        setting = AiContentSetting.objects.filter(key=key).first()
    except DatabaseError:
        # 表尚未迁移等数据库层异常：模块常量兜底，公开端点永不为空
        return _ai_fallback(key)
    if setting is None:
        return _ai_fallback(key)
    return setting.payload


def validate_ai_payload(key: str, payload: list) -> None:
    """结构校验：与 apps.ai.api 两个常量逐字段同构，非法一律 422 ai_payload_invalid。"""
    if not isinstance(payload, list) or not payload:
        raise validation("AI 内容载荷必须是非空数组", "ai_payload_invalid")
    if key == AiContentKey.SUGGESTED_QUESTIONS:
        for item in payload:
            questions = item.get("questions") if isinstance(item, dict) else None
            if (
                not isinstance(item, dict)
                or not isinstance(item.get("group"), str)
                or not item["group"].strip()
                or not isinstance(questions, list)
                or not questions
                or not all(isinstance(q, str) and q.strip() for q in questions)
            ):
                raise validation(
                    "推荐提问须为 {group: string, questions: string[]} 结构且不能为空",
                    "ai_payload_invalid",
                )
    elif key == AiContentKey.CAPABILITIES:
        required = ("key", "title", "desc", "icon")
        for item in payload:
            if not isinstance(item, dict) or not all(
                isinstance(item.get(field), str) and item[field].strip() for field in required
            ):
                raise validation(
                    "能力卡须为 {key, title, desc, icon} 全字符串结构且不能为空",
                    "ai_payload_invalid",
                )


# ==========================================================================
# C5 站点装修树：SiteLayout 单例的默认树、白名单校验、草稿/发布/复位
# ==========================================================================
# 装修树各 key 是前后端硬契约：前端 switchTab 分支、MobileTabBar 图标表、
# CSS 选择器均按键分支，只允许改 label/visible/sort，禁止发明新 key。
SITE_LAYOUT_ID = 1
_SITE_LAYOUT_CACHE_KEY = "site_layout_published"

NAV_MAIN_KEYS = ("home", "map", "entries", "ai", "works", "workspace", "about")
NAV_MOBILE_KEYS = ("home", "map", "entries", "ai", "account")
SECTION_KEYS = ("hero", "cats", "board", "strip", "aiBanner")
STRIP_TAB_KEYS = ("featured", "latest", "works", "teacher", "hot")
STATUS_CHIP_KEYS = ("all", "published", "featured", "continuation")
TOPIC_CHIP_KEYS = ("yellow_river", "grand_canal", "red")
SOURCE_CHIP_KEYS = ("course", "academy", "society")
PAGE_SIZE_MIN, PAGE_SIZE_MAX = 1, 24
GRID_COL_MIN, GRID_COL_MAX = 1, 12


def _nav_item(key: str, label: str, path: str, sort: int) -> dict:
    return {"key": key, "label": label, "path": path, "visible": True, "sort": sort}


def _tab_item(key: str, label: str, sort: int) -> dict:
    return {"key": key, "label": label, "visible": True, "sort": sort}


def _chip_item(key: str, label: str) -> dict:
    return {"key": key, "label": label}


def _section_item(key: str, sort: int) -> dict:
    return {"key": key, "visible": True, "sort": sort}


def _default_tree() -> dict:
    """默认装修树：字面值逐项等于 C5 上线前前端的硬编码，保证切换零视觉变化。"""
    return {
        "branding": {
            "siteName": "齐鲁拾遗",
            "brandSub": "齐鲁乡土活态文化数字中枢",
            "hero": {
                "poem": ["从山到海", "从历史到生活", "这里是齐鲁", "也是我们的家乡"],
                "title": "齐鲁拾遗",
                "sealText": "拾遗",
                "slogan": "让民间的声音，被看见 · 让齐鲁的故事，被续写",
                "sub": "—— 人工智能 + 在地化 + 共建式 · 齐鲁乡土活态文化数字中枢 ——",
                "imageUrl": None,
            },
            "globalAnnouncement": "",
            "footer": {
                "name": "齐鲁拾遗",
                "slogan": "拾齐鲁乡野遗珍，续乡土文化薪火",
                "desc": "面向中小学乡土文化教育的活态文化数字中枢，支持师生共创条目、地图探索与 AI 研学问答。",
                "copyright": "© 2026 齐鲁拾遗 · 教学演示项目",
                "icpText": "本项目为本地演示环境，公网部署与备案信息二期补充",
                "icpNumber": "",
            },
        },
        "nav": {
            "main": [
                _nav_item("home", "首页", "/", 0),
                _nav_item("map", "文化地图", "/map", 1),
                _nav_item("entries", "文化条目", "/entries", 2),
                _nav_item("ai", "AI助手", "/ai", 3),
                _nav_item("works", "学生成果", "/works", 4),
                _nav_item("workspace", "教师策展", "/workspace", 5),
                _nav_item("about", "关于我们", "/about", 6),
            ],
            "mobile": [
                _nav_item("home", "首页", "/", 0),
                _nav_item("map", "地图", "/map", 1),
                _nav_item("entries", "条目", "/entries", 2),
                _nav_item("ai", "AI助手", "/ai", 3),
                _nav_item("account", "我的", "/account", 4),
            ],
            # 替代 AppFooter 写死的 mainNav.slice(1, 6)
            "footerQuick": {"source": "main", "sliceStart": 1, "sliceEnd": 6},
            "footerGroups": [
                {
                    "title": "内容分类",
                    "links": [
                        {"label": "老家味道", "path": "/entries?categoryKey=food"},
                        {"label": "街头巷尾", "path": "/entries?categoryKey=street"},
                        {"label": "齐鲁乡音", "path": "/entries?categoryKey=dialect"},
                        {"label": "信仰传说", "path": "/entries?categoryKey=legend"},
                    ],
                },
                {
                    "title": "参与共建",
                    "links": [
                        {"label": "条目投稿", "path": "/submit"},
                        {"label": "素材认领", "path": "/claims"},
                        {"label": "学生成果展", "path": "/works"},
                        {"label": "教师策展", "path": "/workspace"},
                    ],
                },
                {
                    "title": "关于平台",
                    "links": [
                        {"label": "关于我们", "path": "/about"},
                        {"label": "使用帮助", "path": "/about#help"},
                        {"label": "内容规范", "path": "/about#rules"},
                        {"label": "联系我们", "path": "/about#contact"},
                    ],
                },
            ],
        },
        "home": {
            "sections": [
                _section_item("hero", 0),
                _section_item("cats", 1),
                _section_item("board", 2),
                _section_item("strip", 3),
                _section_item("aiBanner", 4),
            ],
            "cats": {"grid": {"base": 7, "lg": 4}},
            "board": {"blocks": {"filter": True, "map": True, "rail": True}},
            "strip": {
                "pageSize": 6,
                "tabs": [
                    _tab_item("featured", "精选条目", 0),
                    _tab_item("latest", "最新发布", 1),
                    _tab_item("works", "学生佳作", 2),
                    _tab_item("teacher", "教师策展", 3),
                    _tab_item("hot", "热门推荐", 4),
                ],
                "grid": {"base": 6, "xl": 3, "lg": 3, "md": 2, "sm": 1},
            },
            "filterPanel": {
                "statusChips": [
                    _chip_item("all", "全部"),
                    _chip_item("published", "发布"),
                    _chip_item("featured", "精选"),
                    _chip_item("continuation", "续写"),
                ],
                # key 对齐 taxonomy.Topic 表（seed_taxonomy 三专题），前端改传 topicKey
                "topicChips": [
                    _chip_item("yellow_river", "黄河文化"),
                    _chip_item("grand_canal", "运河文化"),
                    _chip_item("red", "红色文化"),
                ],
                # 一期展示型：后端 list_entries 不接收 source 过滤，key 仅承载选中态
                "sourceChips": [
                    _chip_item("course", "课程"),
                    _chip_item("academy", "书院"),
                    _chip_item("society", "社会"),
                ],
            },
            "rail": {"statsTitle": "平台数据", "statsSub": "共建 · 共享 · 共成长", "newsTitle": "最新动态"},
            "aiBanner": {
                "visible": True,
                "title": "AI 让家乡故事会说话",
                "desc": "对话齐鲁文化，开启你的探索之旅",
                "buttonText": "立即体验",
                "link": "/ai",
            },
        },
    }


def default_tree() -> dict:
    """默认装修树唯一常量源：迁移播种、reset 命令、缺键深合并共用同一份字面量。"""
    return deepcopy(_default_tree())


def _deep_merge(base: dict, override: dict) -> dict:
    """dict 递归合并、数组整体替换；旧树缺键由默认树兜底，未知键留给 validate 拒绝。"""
    result = deepcopy(base)
    for key, value in override.items():
        if key in result and isinstance(result[key], dict) and isinstance(value, dict):
            result[key] = _deep_merge(result[key], value)
        else:
            result[key] = deepcopy(value)
    return result


def _is_nonempty_str(value) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _reject(message: str) -> None:
    raise validation(message, "layout_validation_failed")


def _reject_unknown_keys(node: dict, allowed: tuple[str, ...], path: str) -> None:
    unknown = set(node) - set(allowed)
    if unknown:
        _reject(f"装修树 {path} 含未知键：{sorted(unknown)}")


def _check_grid(grid, path: str, allowed_breakpoints: tuple[str, ...]) -> None:
    if not isinstance(grid, dict):
        _reject(f"{path} 必须是对象")
    _reject_unknown_keys(grid, allowed_breakpoints, path)
    for breakpoint, columns in grid.items():
        if isinstance(columns, bool) or not isinstance(columns, int) or not (
            GRID_COL_MIN <= columns <= GRID_COL_MAX
        ):
            _reject(f"{path}.{breakpoint} 列数必须是 {GRID_COL_MIN}-{GRID_COL_MAX} 的整数")


def _check_keyed_items(items, allowed_keys: tuple[str, ...], path: str,
                       *, with_sort: bool, with_label: bool) -> None:
    if not isinstance(items, list) or not items:
        _reject(f"{path} 必须是非空数组")
    seen: set[str] = set()
    for item in items:
        if not isinstance(item, dict):
            _reject(f"{path} 每一项必须是对象")
        key = item.get("key")
        if key not in allowed_keys:
            _reject(f"{path} 含非法或缺失 key：{key!r}，白名单 {list(allowed_keys)}")
        if key in seen:
            _reject(f"{path} key 重复：{key}")
        seen.add(key)
        if with_label and not _is_nonempty_str(item.get("label")):
            _reject(f"{path}.{key} 的 label 不能为空")
        if with_sort:
            sort = item.get("sort")
            if isinstance(sort, bool) or not isinstance(sort, int) or sort < 0:
                _reject(f"{path}.{key} 的 sort 必须是非负整数")
            visible = item.get("visible")
            if not isinstance(visible, bool):
                _reject(f"{path}.{key} 的 visible 必须是布尔值")
    missing = set(allowed_keys) - seen
    if missing:
        _reject(f"{path} 缺少必需 key：{sorted(missing)}")


def _validate_branding(branding: dict, defaults: dict) -> None:
    _reject_unknown_keys(branding, ("siteName", "brandSub", "hero", "globalAnnouncement", "footer"), "branding")
    for field in ("siteName", "brandSub"):
        if not _is_nonempty_str(branding.get(field)):
            _reject(f"branding.{field} 不能为空字符串")
    if not isinstance(branding.get("globalAnnouncement"), str):
        _reject("branding.globalAnnouncement 必须是字符串（空串表示不渲染公告条）")

    hero = branding.get("hero")
    hero_default_keys = tuple(defaults["hero"])
    if not isinstance(hero, dict):
        _reject("branding.hero 必须是对象")
    _reject_unknown_keys(hero, hero_default_keys, "branding.hero")
    poem = hero.get("poem")
    if not isinstance(poem, list) or len(poem) != 4 or not all(_is_nonempty_str(line) for line in poem):
        _reject("branding.hero.poem 必须是恰好 4 个非空字符串的数组")
    for field in ("title", "sealText", "slogan", "sub"):
        if not _is_nonempty_str(hero.get(field)):
            _reject(f"branding.hero.{field} 不能为空字符串")
    image_url = hero.get("imageUrl")
    if image_url is not None and not isinstance(image_url, str):
        _reject("branding.hero.imageUrl 必须是字符串或 null")

    footer = branding.get("footer")
    if not isinstance(footer, dict):
        _reject("branding.footer 必须是对象")
    _reject_unknown_keys(footer, tuple(defaults["footer"]), "branding.footer")
    for field in ("name", "slogan", "desc", "copyright", "icpText", "icpNumber"):
        if not isinstance(footer.get(field), str):
            _reject(f"branding.footer.{field} 必须是字符串")


def _validate_nav(nav: dict, defaults: dict) -> None:
    _reject_unknown_keys(nav, ("main", "mobile", "footerQuick", "footerGroups"), "nav")

    # 两组导航各有自己的固定 path 契约（mobile 的 account 不在 main 中），分别建图
    path_maps = {
        "main": {item["key"]: item["path"] for item in defaults["main"]},
        "mobile": {item["key"]: item["path"] for item in defaults["mobile"]},
    }
    for field, allowed in (("main", NAV_MAIN_KEYS), ("mobile", NAV_MOBILE_KEYS)):
        items = nav.get(field)
        _check_keyed_items(items, allowed, f"nav.{field}", with_sort=True, with_label=True)
        allowed_fields = {"key", "label", "path", "visible", "sort"}
        for item in items:
            _reject_unknown_keys(item, tuple(allowed_fields), f"nav.{field}[]")
            if item["path"] != path_maps[field][item["key"]]:
                _reject(f"nav.{field}.{item['key']} 的 path 不可变更（前端路由为固定契约）")

    quick = nav.get("footerQuick")
    if not isinstance(quick, dict):
        _reject("nav.footerQuick 必须是对象")
    _reject_unknown_keys(quick, ("source", "sliceStart", "sliceEnd"), "nav.footerQuick")
    if quick.get("source") != "main":
        _reject("nav.footerQuick.source 一期仅支持 'main'")
    start, end = quick.get("sliceStart"), quick.get("sliceEnd")
    main_len = len(defaults["main"])
    if isinstance(start, bool) or isinstance(end, bool) or not all(isinstance(v, int) for v in (start, end)):
        _reject("nav.footerQuick.sliceStart/sliceEnd 必须是整数")
    if not (0 <= start < end <= main_len):
        _reject(f"nav.footerQuick 切片须满足 0 <= sliceStart < sliceEnd <= {main_len}")

    groups = nav.get("footerGroups")
    if not isinstance(groups, list) or not groups:
        _reject("nav.footerGroups 必须是非空数组")
    for group in groups:
        if not isinstance(group, dict) or not _is_nonempty_str(group.get("title")):
            _reject("nav.footerGroups 每项须含非空 title")
        links = group.get("links")
        if not isinstance(links, list) or not links:
            _reject(f"nav.footerGroups.{group.get('title')!r} 的 links 必须是非空数组")
        for link in links:
            if not isinstance(link, dict) or not all(_is_nonempty_str(link.get(f)) for f in ("label", "path")):
                _reject("nav.footerGroups 链接须为 {label, path} 非空字符串结构")


def _validate_home(home: dict, defaults: dict) -> None:
    _reject_unknown_keys(
        home, ("sections", "cats", "board", "strip", "filterPanel", "rail", "aiBanner"), "home"
    )

    sections = home.get("sections")
    _check_keyed_items(sections, SECTION_KEYS, "home.sections", with_sort=True, with_label=False)
    for item in sections:
        _reject_unknown_keys(item, ("key", "visible", "sort"), "home.sections[]")

    cats = home.get("cats")
    if not isinstance(cats, dict):
        _reject("home.cats 必须是对象")
    _reject_unknown_keys(cats, ("grid",), "home.cats")
    _check_grid(cats.get("grid"), "home.cats.grid", ("base", "lg"))

    board = home.get("board")
    if not isinstance(board, dict):
        _reject("home.board 必须是对象")
    _reject_unknown_keys(board, ("blocks",), "home.board")
    blocks = board.get("blocks")
    if not isinstance(blocks, dict):
        _reject("home.board.blocks 必须是对象")
    _reject_unknown_keys(blocks, ("filter", "map", "rail"), "home.board.blocks")
    if not all(isinstance(blocks.get(k), bool) for k in ("filter", "map", "rail")):
        _reject("home.board.blocks 的 filter/map/rail 必须是布尔值")

    strip = home.get("strip")
    if not isinstance(strip, dict):
        _reject("home.strip 必须是对象")
    _reject_unknown_keys(strip, ("pageSize", "tabs", "grid"), "home.strip")
    page_size = strip.get("pageSize")
    if isinstance(page_size, bool) or not isinstance(page_size, int) or not (
        PAGE_SIZE_MIN <= page_size <= PAGE_SIZE_MAX
    ):
        _reject(f"home.strip.pageSize 必须是 {PAGE_SIZE_MIN}-{PAGE_SIZE_MAX} 的整数")
    _check_keyed_items(strip.get("tabs"), STRIP_TAB_KEYS, "home.strip.tabs",
                       with_sort=True, with_label=True)
    for item in strip["tabs"]:
        _reject_unknown_keys(item, ("key", "label", "visible", "sort"), "home.strip.tabs[]")
    _check_grid(strip.get("grid"), "home.strip.grid", ("base", "xl", "lg", "md", "sm"))

    panel = home.get("filterPanel")
    if not isinstance(panel, dict):
        _reject("home.filterPanel 必须是对象")
    _reject_unknown_keys(panel, ("statusChips", "topicChips", "sourceChips"), "home.filterPanel")
    _check_keyed_items(panel.get("statusChips"), STATUS_CHIP_KEYS,
                       "home.filterPanel.statusChips", with_sort=False, with_label=True)
    _check_keyed_items(panel.get("topicChips"), TOPIC_CHIP_KEYS,
                       "home.filterPanel.topicChips", with_sort=False, with_label=True)
    _check_keyed_items(panel.get("sourceChips"), SOURCE_CHIP_KEYS,
                       "home.filterPanel.sourceChips", with_sort=False, with_label=True)
    for chip_group in ("statusChips", "topicChips", "sourceChips"):
        for item in panel[chip_group]:
            _reject_unknown_keys(item, ("key", "label"), f"home.filterPanel.{chip_group}[]")

    rail = home.get("rail")
    if not isinstance(rail, dict):
        _reject("home.rail 必须是对象")
    _reject_unknown_keys(rail, ("statsTitle", "statsSub", "newsTitle"), "home.rail")
    for field in ("statsTitle", "statsSub", "newsTitle"):
        if not _is_nonempty_str(rail.get(field)):
            _reject(f"home.rail.{field} 不能为空字符串")

    banner = home.get("aiBanner")
    if not isinstance(banner, dict):
        _reject("home.aiBanner 必须是对象")
    _reject_unknown_keys(banner, ("visible", "title", "desc", "buttonText", "link"), "home.aiBanner")
    if not isinstance(banner.get("visible"), bool):
        _reject("home.aiBanner.visible 必须是布尔值")
    for field in ("title", "desc", "buttonText", "link"):
        if not _is_nonempty_str(banner.get(field)):
            _reject(f"home.aiBanner.{field} 不能为空字符串")


def validate_tree(incoming: dict) -> dict:
    """校验整树并返回与默认树深合并后的完整树（旧树缺键自动兜底）。

    任何白名单外 key、越界数值、类型不符都抛 422 layout_validation_failed，
    脏数据在落库前被整体拒绝，不产生半写入状态。
    """
    if not isinstance(incoming, dict):
        _reject("装修树必须是 JSON 对象")
    defaults = _default_tree()
    tree = _deep_merge(defaults, incoming)
    _reject_unknown_keys(tree, ("branding", "nav", "home"), "$")
    _validate_branding(tree["branding"], defaults["branding"])
    _validate_nav(tree["nav"], defaults["nav"])
    _validate_home(tree["home"], defaults["home"])
    return tree


def _diff_paths(old: object, new: object, prefix: str = "") -> list[dict]:
    """递归收集变更键路径（数组按叶子整体比对），供草稿审计 detail 使用。"""
    changes: list[dict] = []
    if isinstance(old, dict) and isinstance(new, dict):
        for key in sorted(set(old) | set(new)):
            path = f"{prefix}.{key}" if prefix else key
            if key not in old or key not in new or old[key] != new[key]:
                changes.extend(_diff_paths(old.get(key), new.get(key), path))
    elif old != new:
        changes.append({"path": prefix, "before": old, "after": new})
    return changes


def _get_layout() -> SiteLayout:
    """取装修树单例；迁移漏跑等异常场景下防御性按默认树补建，公开端点永不为空。"""
    layout = SiteLayout.objects.filter(id=SITE_LAYOUT_ID).first()
    if layout is None:
        tree = default_tree()
        layout = SiteLayout.objects.create(id=SITE_LAYOUT_ID, draft=tree, published=tree)
    return layout


def get_console_layout() -> SiteLayout:
    return _get_layout()


def save_draft(user, incoming_tree: dict) -> tuple[SiteLayout, list[dict]]:
    """整树回写草稿：先校验/深合并再落库，返回 (单例, 变更路径摘要)。"""
    merged = validate_tree(incoming_tree)
    layout = _get_layout()
    changes = _diff_paths(layout.draft, merged)
    layout.draft = merged
    layout.draft_updated_by = user
    layout.draft_updated_at = timezone.now()
    layout.save()
    return layout, changes


def publish_layout(user, expected_version: int) -> tuple[SiteLayout, dict]:
    """单事务发布：draft → published、version+1、失效公开缓存；版本不符 409。"""
    with transaction.atomic():
        # 行锁串行化并发发布：版本检查与写入同事务，杜绝乐观锁竞态
        layout = SiteLayout.objects.select_for_update().filter(id=SITE_LAYOUT_ID).first()
        if layout is None:
            layout = _get_layout()
        if expected_version != layout.version:
            raise conflict(
                f"装修树版本已过期（当前 v{layout.version}，提交基于 v{expected_version}），请刷新后重试",
                "layout_version_conflict",
            )
        old_published = deepcopy(layout.published)
        layout.published = deepcopy(layout.draft)
        layout.version += 1
        layout.published_by = user
        layout.published_at = timezone.now()
        layout.save()
        invalidate_public_cache()
    return layout, old_published


def reset_draft(user) -> SiteLayout:
    """弃稿：用已发布树回灌草稿，不改变 version 与 published。"""
    layout = _get_layout()
    layout.draft = deepcopy(layout.published)
    layout.draft_updated_by = user
    layout.draft_updated_at = timezone.now()
    layout.save()
    return layout


def get_public_layout(preview: bool = False) -> dict:
    """公开读：默认读 published（60s 进程缓存）；预览态绕过缓存直读 draft。"""
    if preview:
        return deepcopy(_get_layout().draft)
    cached = _cache_get(_SITE_LAYOUT_CACHE_KEY)
    if cached is not None:
        return cached
    tree = deepcopy(_get_layout().published)
    _cache_set(_SITE_LAYOUT_CACHE_KEY, tree)
    return tree
