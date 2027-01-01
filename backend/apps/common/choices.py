"""全项目共享的枚举约定。

枚举值与前端 frontend/src/types/index.ts 保持同构，
Ninja schema 阶段直接取 .value 出参，不在接口层做二次翻译。
"""

from django.db import models


class UserRole(models.TextChoices):
    STUDENT = "student", "学生"
    TEACHER = "teacher", "教师"
    ADMIN = "admin", "管理员"


class RegionLevel(models.TextChoices):
    PROVINCE = "province", "省级"
    CITY = "city", "市级"
    DISTRICT = "district", "区县级"


class EntryStatus(models.TextChoices):
    DRAFT = "draft", "草稿"
    PENDING = "pending", "待审核"
    # 学生投稿条目审核通过后的中间态：仅同步展示在学生成果页（经 Work），
    # 不进条目库公开列表；教师手动"收录为条目"后才转 PUBLISHED
    APPROVED = "approved", "审核通过·待收录"
    PUBLISHED = "published", "已发布"
    FEATURED = "featured", "精选"
    REJECTED = "rejected", "已驳回"


# 前台可见状态口径（全站单一来源）：已发布 + 精选；草稿/待审/驳回不进公开列表
VISIBLE_ENTRY_STATUSES = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)
VISIBLE_WORK_STATUSES = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)


class GeoPrecision(models.TextChoices):
    """坐标精度：决定条目能否进入 nearby 推荐（town 不进）。"""

    POINT = "point", "精确点位"
    TOWN = "town", "乡镇村（吸附区县质心）"
    DISTRICT = "district", "区县质心"
    CITY = "city", "市域质心"


class MediaType(models.TextChoices):
    IMAGE = "image", "图片"
    VIDEO = "video", "视频"
    AUDIO = "audio", "音频"


class WorkType(models.TextChoices):
    IMAGE_TEXT = "image_text", "图文"
    VIDEO = "video", "视频"
    AUDIO = "audio", "音频"
    INTERACTIVE = "interactive", "交互"
    AI = "ai", "AI 创作"


class CommentType(models.TextChoices):
    COMMENT = "comment", "评论"
    CONTINUATION = "continuation", "续写"


class CommentStatus(models.TextChoices):
    VISIBLE = "visible", "可见"
    PENDING = "pending", "待审核"
    HIDDEN = "hidden", "已隐藏"


class ClaimStatus(models.TextChoices):
    PENDING = "pending", "待处理"
    APPROVED = "approved", "已通过"
    REJECTED = "rejected", "已驳回"
    CLOSED = "closed", "已关闭"


class ReviewTaskStatus(models.TextChoices):
    PENDING = "pending", "待审核"
    APPROVED = "approved", "通过"
    REJECTED = "rejected", "驳回"
    CHANGES_REQUESTED = "changes_requested", "需修改"


class ReviewTargetType(models.TextChoices):
    ENTRY = "entry", "文化条目"
    WORK = "work", "学生作品"


class WatchLevel(models.TextChoices):
    INFO = "info", "关注"
    WARNING = "warning", "预警"
    DANGER = "danger", "重点关注"


class ExhibitionStatus(models.TextChoices):
    DRAFT = "draft", "草稿"
    PUBLISHED = "published", "展出中"
    ARCHIVED = "archived", "已归档"


class AnnouncementStatus(models.TextChoices):
    DRAFT = "draft", "草稿"
    PUBLISHED = "published", "已发布"


class AiContentKey(models.TextChoices):
    """AI 运营内容单例 key，与 apps.ai.api 两个模块常量一一对应。"""

    SUGGESTED_QUESTIONS = "suggested_questions", "推荐提问"
    CAPABILITIES = "capabilities", "能力卡片"


class HomeBackgroundPreset(models.TextChoices):
    """首页背景预设：内置水墨长卷由前端打包，custom 走 media.Media 上传。"""

    BLUE_SEA = "blue_sea", "青绿山海"
    DEEP_JADE = "deep_jade", "深蓝青碧"
    INDIGO_GONGBI = "indigo_gongbi", "靛青工笔"
    BLUE_DAWN = "blue_dawn", "蓝金晨曦"
    MIST_PEAKS = "mist_peaks", "云海仙山"
    INK_RIVER = "ink_river", "青岚孤帆"
    PLAIN_PAPER = "plain_paper", "素宣留白"
    CUSTOM = "custom", "自定义上传"
