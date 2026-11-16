"""演示数据工厂：用合成数据撑起教学看板与前台互动氛围。

口径（与 docs 走查文档一致）：
- 可登录账号只有 1 管理员 + 2 教师 + 30 学生（is_synthetic=True，统一口令 demo123456）；
- ActivitySnapshot 的全校量级数字（活跃 1200→3600）是聚合演示口径，
  不对应真实账号，原型 3568 学生/1280 作品的规模感由快照曲线表达；
- 所有合成行均可按 is_synthetic / 标题前缀【演示】一键清退，重跑幂等；
- 真实条目的 like/favorite/comment 计数由本表工厂产生的互动行精确重算。

用法：
    python manage.py seed_demo            # 清退旧合成数据后重建
    python manage.py seed_demo --keep     # 不清除，追加（仅调试用）
"""

from __future__ import annotations

import random
from datetime import datetime, timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Class, ClassStudent, User
from apps.common.choices import (
    CommentStatus,
    CommentType,
    EntryStatus,
    ExhibitionStatus,
    ReviewTargetType,
    ReviewTaskStatus,
    UserRole,
    WatchLevel,
    WorkType,
)
from apps.curation.models import CurationReview
from apps.entries.models import Entry
from apps.interaction.models import Comment, Favorite, Like
from apps.reviews.models import ReviewLog, ReviewTask
from apps.stats.models import ActivitySnapshot, LearningEvent, StudentWatchlist
from apps.taxonomy.models import Category
from apps.works.models import Exhibition, ExhibitionItem, Work

SCHOOL = "齐鲁文化职业学院"
COURSE = "齐鲁历史与文化"
DEMO_PASSWORD = "demo123456"
EXHIBITION_PREFIX = "【演示】"
STUDENT_NUM = 30
WORK_NUM = 36
DAYS = 60
# 确定性精选条目数：撑起首页/条目页「精选」Tab，纯按 id 选择保证重跑收敛到同一集合
FEATURED_ENTRY_NUM = 12
# 取样口径对齐前台可见集合：精选条目仍公开可见，不能因 featured 状态被排除出互动/作品池。
# 池大小恒为 166 也保证 RNG 抽样位数不变，演示工厂的随机派生口径（如待审评论 5 条）逐跑可复现。
VISIBLE_ENTRY_STATUSES = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)
RNG = random.Random(20261112)

TEACHERS = [
    ("demo_teacher_1", "王明远", "文化传播系"),
    ("demo_teacher_2", "沈知微", "文化传播系"),
]
CLASS_NAMES = ["网络与新媒体（本）25-1", "网络与新媒体（本）25-2", "网络与新媒体（本）25-3"]
SURNAMES = list("赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜")
GIVEN_NAMES = ["文静", "子涵", "雨桐", "浩然", "欣怡", "俊杰", "思远", "梦琪", "嘉懿", "若曦",
               "志强", "雅婷", "博文", "晓燕", "建国", "晓彤", "宇航", "诗涵", "立群", "玉兰",
               "明哲", "佳琪", "天佑", "凤霞", "景行", "芷若", "崇安", "晚晴", "砚秋", "听澜"]

WORK_TITLES = ["主题手绘明信片", "非遗调研短视频", "方言语音档案", "数字水墨海报", "AI 续写故事",
               "互动 H5 长图", "田野访谈音频", "文化词条手账", "街巷摄影集", "民俗信息图"]
WORK_TYPES = [WorkType.IMAGE_TEXT, WorkType.VIDEO, WorkType.AUDIO, WorkType.INTERACTIVE, WorkType.AI]
COMMENT_TEXTS = [
    "老家村口的庙会就是这样，读完特别亲切。",
    "补充一条：奶奶说这道菜小年之后就不做了，怕误了春耕。",
    "配图要是能再补一张近景就更好了。",
    "我们方言里这个词的发音还要再浊一些。",
    "这条传说在我们镇也有版本，情节大同小异。",
    "查了县志，乾隆年间的记载和文中说法一致。",
    "已收藏，下周实践周准备去实地看看。",
    "作为续写：后来这门手艺传到了第五代，改成了线上接单。",
]
REVIEW_TEXTS = [
    "田野材料扎实，出处清晰，建议补充一张区位示意图。",
    "叙事完整，方言注音规范，可作为班级示范条目。",
    "观点新颖但论证稍弱，建议补一条文献佐证。",
    "图文配合到位，文化语境解释充分，评定优秀。",
]
WATCH_REASINS = [
    (WatchLevel.WARNING, "近 14 天无提问与投稿，使用曲线停滞"),
    (WatchLevel.DANGER, "连续 3 周仅浏览未完成任何实践任务"),
    (WatchLevel.INFO, "新加入课程，关注首次作品提交质量"),
    (WatchLevel.WARNING, "AI 助手提问频次异常偏高，疑似直接索求答案"),
]
QUESTION_TERMS = ["泰山", "会馆", "年画", "方言", "黄河", "运河", "庙会", "剪纸", "传说", "老字号",
                  "皮影", "陶瓷", "秧歌", "书院", "商号"]
DIFFICULT_TOPICS = ["方志检索方法", "口述史访谈提纲", "方言注音规范", "非遗传承谱系梳理", "GeoJSON 边界对齐"]


class Command(BaseCommand):
    help = "生成演示用合成数据（教师/学生/作品/互动/看板快照），重跑幂等"

    def add_arguments(self, parser) -> None:
        parser.add_argument("--keep", action="store_true", help="不清退旧合成数据，直接追加")

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        RNG.seed(20261112)  # 每次运行重置随机序列，保证同进程重跑结果一致
        if not options["keep"]:
            self._flush_synthetic()
            self.stdout.write(self.style.WARNING("已清退上一轮合成数据"))

        teachers = self._create_users_and_classes()
        students = list(User.objects.filter(role="student", is_synthetic=True).order_by("username"))
        works = self._create_works(teachers, students)
        self._create_exhibitions(teachers, works)
        touched_entries = self._create_interactions(teachers, students)
        self._recompute_entry_counters(touched_entries)
        self._create_watchlist(teachers, students)
        events = self._create_learning_events(students)
        self._create_snapshots(students, events)
        featured_count = self._feature_entries()

        self.stdout.write(self.style.SUCCESS(
            f"演示数据就绪：教师 {len(teachers)}、学生 {len(students)}、作品 {len(works)}、"
            f"行为事件 {events}、快照 {DAYS} 天、精选条目 {featured_count}"
        ))
        self.stdout.write(
            f"登录口令统一为：{DEMO_PASSWORD}（管理员 demo_admin，教师 demo_teacher_1/2，"
            "学生 demo_student_01..30）"
        )

    # ---------- 清退 ----------
    def _flush_synthetic(self) -> None:
        StudentWatchlist.objects.filter(teacher__is_synthetic=True).delete()
        ActivitySnapshot.objects.all().delete()
        LearningEvent.objects.filter(user__is_synthetic=True).delete()
        CurationReview.objects.filter(teacher__is_synthetic=True).delete()
        Comment.objects.filter(user__is_synthetic=True).delete()
        Favorite.objects.filter(user__is_synthetic=True).delete()
        Like.objects.filter(user__is_synthetic=True).delete()
        ExhibitionItem.objects.filter(exhibition__title__startswith=EXHIBITION_PREFIX).delete()
        Exhibition.objects.filter(title__startswith=EXHIBITION_PREFIX).delete()
        # 作品审核单随合成作品一并清退（ReviewLog 由外键级联删除）
        ReviewTask.objects.filter(submitted_by__is_synthetic=True).delete()
        Work.objects.filter(is_synthetic=True).delete()
        Class.objects.filter(is_synthetic=True).delete()  # 级联 ClassStudent
        User.objects.filter(is_synthetic=True).delete()

    # ---------- 精选条目（确定性，幂等收敛） ----------
    def _feature_entries(self) -> int:
        """把固定子集的真实条目置为精选，撑起首页/条目页「精选」口径。

        先把所有精选退回已发布（吸收 E2E 策展残留），再按 id 确定性选择：
        每个分类取 id 最小的一条保证七大分类都有代表，不足 FEATURED_ENTRY_NUM
        再按 id 全局补齐。纯 id 排序、不用随机数，重跑结果完全一致。
        """
        Entry.objects.filter(status=EntryStatus.FEATURED).update(status=EntryStatus.PUBLISHED)

        chosen_ids: list[int] = []
        # Category 主键是 key（字符串）而非自增 id，按模型自然排序遍历保证确定性
        for cat_key in Category.objects.order_by("sort_order", "key").values_list("key", flat=True):
            entry = (
                Entry.objects.filter(category_id=cat_key, status=EntryStatus.PUBLISHED)
                .order_by("id")
                .values_list("id", flat=True)
                .first()
            )
            if entry is not None:
                chosen_ids.append(entry)

        if len(chosen_ids) < FEATURED_ENTRY_NUM:
            fill = (
                Entry.objects.filter(status=EntryStatus.PUBLISHED)
                .exclude(id__in=chosen_ids)
                .order_by("id")
                .values_list("id", flat=True)[: FEATURED_ENTRY_NUM - len(chosen_ids)]
            )
            chosen_ids.extend(fill)

        Entry.objects.filter(id__in=chosen_ids).update(status=EntryStatus.FEATURED)
        return len(chosen_ids)

    # ---------- 账号与班级 ----------
    def _create_users_and_classes(self) -> list[User]:
        # 平台管理员：库内 role=admin 的唯一演示账号，撑起 /console 登录与角色矩阵
        admin_user = User(username="demo_admin", display_name="平台管理员", role=UserRole.ADMIN,
                          school=SCHOOL, is_synthetic=True)
        admin_user.set_password(DEMO_PASSWORD)
        admin_user.save()

        teachers: list[User] = []
        for idx, (username, display, _dept) in enumerate(TEACHERS, start=1):
            user = User(username=username, display_name=display, role="teacher",
                        school=SCHOOL, is_synthetic=True)
            user.set_password(DEMO_PASSWORD)
            user.save()
            teachers.append(user)

        classes: list[Class] = []
        for idx, name in enumerate(CLASS_NAMES):
            classes.append(Class.objects.create(
                name=name, school=SCHOOL, teacher=teachers[idx % len(teachers)], is_synthetic=True
            ))

        name_pool = [s + g for s in SURNAMES for g in GIVEN_NAMES]
        RNG.shuffle(name_pool)
        for i in range(STUDENT_NUM):
            clazz = classes[i % len(classes)]
            display = name_pool[i]
            user = User(username=f"demo_student_{i + 1:02d}", display_name=display, role="student",
                        school=SCHOOL, class_name=clazz.name, is_synthetic=True)
            user.set_password(DEMO_PASSWORD)
            user.save()
            ClassStudent.objects.create(clazz=clazz, student=user)
        return teachers

    # ---------- 作品 ----------
    def _create_works(self, teachers: list[User], students: list[User]) -> list[Work]:
        entries = list(
            Entry.objects.filter(status__in=VISIBLE_ENTRY_STATUSES).order_by("?")[:WORK_NUM]
        )
        works: list[Work] = []
        for i, entry in enumerate(entries):
            student = students[i % len(students)]
            status = RNG.choices(
                [EntryStatus.PUBLISHED, EntryStatus.FEATURED, EntryStatus.PENDING, EntryStatus.REJECTED],
                weights=[60, 15, 20, 5],
            )[0]
            work = Work.objects.create(
                title=f"《{entry.title}》{WORK_TITLES[i % len(WORK_TITLES)]}",
                work_type=WORK_TYPES[i % len(WORK_TYPES)],
                author=student,
                author_name=student.display_name,
                school=SCHOOL,
                class_name=student.class_name,
                summary=f"围绕「{entry.title}」完成的{WORK_TITLES[i % len(WORK_TITLES)]}实践作品。",
                content=f"本作品以条目「{entry.title}」为研究对象，结合课堂所学与田野访谈整理而成，"
                        f"归属课程《{COURSE}》实践周成果。",
                status=status,
                featured=status == EntryStatus.FEATURED,
                view_count=RNG.randint(40, 900),
                like_count=RNG.randint(0, 120),
                source_course=COURSE,
                is_synthetic=True,
            )
            works.append(work)
            # 待审/被驳回作品同步建审核单，让教师工作台队列开箱即有 work 类型任务
            if status == EntryStatus.PENDING:
                ReviewTask.objects.create(
                    target_type=ReviewTargetType.WORK,
                    target_id=work.id,
                    submitted_by=student,
                    reason=f"《{COURSE}》实践周作品投稿",
                )
            elif status == EntryStatus.REJECTED:
                teacher = teachers[i % len(teachers)]
                task = ReviewTask.objects.create(
                    target_type=ReviewTargetType.WORK,
                    target_id=work.id,
                    submitted_by=student,
                    assigned_to=teacher,
                    status=ReviewTaskStatus.REJECTED,
                    handled_at=timezone.now(),
                    reason=f"《{COURSE}》实践周作品投稿",
                )
                ReviewLog.objects.create(
                    task=task,
                    reviewer=teacher,
                    action="reject",
                    comment="演示数据：素材规范度不足，建议补充田野出处与授权说明后重新提交。",
                )
        return works

    # ---------- 展览 ----------
    def _create_exhibitions(self, teachers: list[User], works: list[Work]) -> None:
        plans = [
            ("齐鲁乡土记忆主题展", "以黄河沿线乡土文化为线索的学生成果策展。"),
            ("运河商号数字再造展", "聚焦会馆商会与老字号的数字化表达。"),
        ]
        today = timezone.localdate()
        for i, (title, desc) in enumerate(plans):
            exhibition = Exhibition.objects.create(
                title=f"{EXHIBITION_PREFIX}{title}",
                description=desc,
                curator=teachers[i % len(teachers)],
                status=ExhibitionStatus.PUBLISHED,
                started_at=today - timedelta(days=20 - i * 10),
                ended_at=today + timedelta(days=30),
            )
            pool = works[i::2]
            for sort_order, work in enumerate(pool[:8]):
                ExhibitionItem.objects.create(
                    exhibition=exhibition, work=work, sort_order=sort_order,
                    note=f"策展语：{work.title}呈现了年轻一代对乡土文化的转译。",
                )

    # ---------- 互动 ----------
    def _create_interactions(self, teachers: list[User], students: list[User]) -> set[int]:
        entries = list(Entry.objects.filter(status__in=VISIBLE_ENTRY_STATUSES))
        touched: set[int] = set()
        for student in students:
            for entry in RNG.sample(entries, k=RNG.randint(6, 14)):
                Like.objects.get_or_create(user=student, entry=entry)
                touched.add(entry.id)
            for entry in RNG.sample(entries, k=RNG.randint(3, 8)):
                Favorite.objects.get_or_create(user=student, entry=entry)
                touched.add(entry.id)

        for _ in range(48):
            student = RNG.choice(students)
            entry = RNG.choice(entries)
            is_continuation = RNG.random() < 0.3
            comment = Comment(
                entry=entry,
                user=student,
                author_name=student.display_name,
                type=CommentType.CONTINUATION if is_continuation else CommentType.COMMENT,
                content=RNG.choice(COMMENT_TEXTS),
                status=CommentStatus.PENDING if RNG.random() < 0.1 else CommentStatus.VISIBLE,
            )
            comment.save()
            touched.add(entry.id)

        for entry in RNG.sample(entries, k=8):
            teacher = RNG.choice(teachers)
            CurationReview.objects.create(
                entry=entry,
                teacher=teacher,
                teacher_name=teacher.display_name,
                content=RNG.choice(REVIEW_TEXTS),
                rating=RNG.choice([4, 4, 5, 5, 3]),
                is_published=True,
            )
        return touched

    def _recompute_entry_counters(self, touched: set[int]) -> None:
        for entry in Entry.objects.filter(id__in=touched):
            entry.like_count = entry.likes.count()
            entry.favorite_count = entry.favorites.count()
            entry.comment_count = entry.comments.filter(status=CommentStatus.VISIBLE).count()
            entry.view_count = max(entry.view_count, RNG.randint(50, 800))
            entry.save(update_fields=["like_count", "favorite_count", "comment_count", "view_count"])

    # ---------- 关注名单 ----------
    def _create_watchlist(self, teachers: list[User], students: list[User]) -> None:
        for i, student in enumerate(students[:4]):
            level, reason = WATCH_REASINS[i]
            StudentWatchlist.objects.create(
                teacher=teachers[i % len(teachers)], student=student, level=level, reason=reason
            )

    # ---------- 行为事件 ----------
    def _create_learning_events(self, students: list[User]) -> int:
        entries = list(Entry.objects.values_list("id", flat=True))
        total = 0
        today = timezone.localdate()
        # PyMySQL 下 bulk_create 不回填主键，按 id 窗口回填 created_at
        last_id = LearningEvent.objects.order_by("-id").values_list("id", flat=True).first() or 0
        event_weights = ["view"] * 60 + ["search"] * 15 + ["ask"] * 10 + ["favorite"] * 8 + ["submit"] * 5 + ["claim"] * 2
        for day_offset in range(DAYS - 1, -1, -1):
            day = today - timedelta(days=day_offset)
            batch: list[LearningEvent] = []
            for student in students:
                if RNG.random() < 0.25:  # 每天约 75% 学生活跃
                    continue
                for _ in range(RNG.randint(1, 4)):
                    event_type = RNG.choice(event_weights)
                    batch.append(LearningEvent(
                        user=student,
                        event_type=event_type,
                        target_type="entry",
                        target_id=str(RNG.choice(entries)),
                        payload={"synthetic": True, "term": RNG.choice(QUESTION_TERMS)}
                        if event_type in ("search", "ask") else {"synthetic": True},
                    ))
            if not batch:
                continue
            LearningEvent.objects.bulk_create(batch)
            new_events = LearningEvent.objects.filter(id__gt=last_id)
            ts = timezone.make_aware(datetime.combine(day, datetime.min.time()))
            new_events.update(created_at=ts)
            total += new_events.count()
            last_id = LearningEvent.objects.order_by("-id").values_list("id", flat=True).first() or last_id
        return total

    # ---------- 看板快照（7 图口径） ----------
    def _create_snapshots(self, students: list[User], event_total: int) -> None:
        today = timezone.localdate()
        classes = list(Class.objects.filter(is_synthetic=True))
        for day_offset in range(DAYS - 1, -1, -1):
            day = today - timedelta(days=day_offset)
            progress = 1 - day_offset / DAYS
            active = int(1200 + 2400 * progress + RNG.randint(-80, 80))
            metrics = {
                "active_users": active,
                "views": int(active * RNG.uniform(2.2, 3.6)),
                "searches": int(active * RNG.uniform(0.25, 0.5)),
                "asks": int(active * RNG.uniform(0.08, 0.2)),
                "submissions": int(18 + 26 * progress + RNG.randint(-4, 4)),
                "favorites": int(active * RNG.uniform(0.1, 0.22)),
                "submit_by_type": {
                    WorkType.IMAGE_TEXT.value: RNG.randint(8, 16),
                    WorkType.VIDEO.value: RNG.randint(5, 12),
                    WorkType.AUDIO.value: RNG.randint(2, 6),
                    WorkType.INTERACTIVE.value: RNG.randint(1, 4),
                    WorkType.AI.value: RNG.randint(2, 8),
                },
                "quality_distribution": {"excellent": RNG.randint(20, 32), "good": RNG.randint(35, 48),
                                         "pass": RNG.randint(18, 28), "needs_work": RNG.randint(4, 10)},
                "asks_top_terms": RNG.sample(QUESTION_TERMS, 8),
                # 难点热度每日小幅波动，端点取最近快照呈现 TOP5 柱图
                "top_difficult": [
                    {"topic": topic, "heat": RNG.randint(18, 56)} for topic in DIFFICULT_TOPICS
                ],
            }
            ActivitySnapshot.objects.update_or_create(
                scope="platform", ref_id=0, stat_date=day, defaults={"metrics": metrics}
            )
            for clazz in classes:
                ActivitySnapshot.objects.update_or_create(
                    scope="class", ref_id=clazz.id, stat_date=day,
                    defaults={"metrics": {
                        "active_users": RNG.randint(18, 34),
                        "views": RNG.randint(40, 120),
                        "submissions": RNG.randint(0, 4),
                        "asks": RNG.randint(2, 12),
                    }},
                )

        # 学习画像环图：抽样 12 名学生的 user 级画像
        for student in students[:12]:
            ActivitySnapshot.objects.update_or_create(
                scope="user", ref_id=student.id, stat_date=today,
                defaults={"metrics": {
                    "view_ratio": RNG.randint(30, 60),
                    "ask_ratio": RNG.randint(10, 25),
                    "submit_ratio": RNG.randint(15, 35),
                    "interact_ratio": RNG.randint(5, 20),
                    "total_events": RNG.randint(60, 320),
                }},
            )
