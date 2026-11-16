"""演示工厂回归：合成规模、标记分桶、重跑幂等、真实数据不受污染。"""

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.accounts.models import Class, ClassStudent, User
from apps.entries.models import Entry
from apps.interaction.models import Comment
from apps.stats.models import ActivitySnapshot, LearningEvent, StudentWatchlist
from apps.taxonomy.models import Category
from apps.works.models import Exhibition, Work

pytestmark = pytest.mark.django_db


@pytest.fixture()
def ready(tmp_path):
    from django.core.management import call_command as cc

    cc("seed_regions", verbosity=0)
    cc("seed_taxonomy", verbosity=0)
    with override_settings(MEDIA_ROOT=str(tmp_path), IMPORT_REPORT_DIR=str(tmp_path / "reports")):
        cc("import_docx", verbosity=0)
        yield


def test_demo_factory_scale_and_markers(ready):
    call_command("seed_demo", verbosity=0)

    assert User.objects.filter(is_synthetic=True).count() == 33
    assert User.objects.filter(is_synthetic=False).count() == 0
    assert Class.objects.filter(is_synthetic=True).count() == 3
    assert ClassStudent.objects.count() == 30
    assert Work.objects.filter(is_synthetic=True).count() == 36
    # 作品状态覆盖审核闭环所需的四种状态
    statuses = set(Work.objects.values_list("status", flat=True))
    assert {"published", "featured", "pending", "rejected"} <= statuses
    assert Exhibition.objects.filter(title__startswith="【演示】").count() == 2
    assert LearningEvent.objects.count() == 3412
    assert LearningEvent.objects.dates("created_at", "day").count() == 60
    assert ActivitySnapshot.objects.filter(scope="platform").count() == 60
    assert StudentWatchlist.objects.count() == 4
    # 待审评论 5 条是 RNG 固定种子的派生口径：可见集合恒为 166（published+featured）
    # 才能保证抽样位数不变，精选 12 条后该数字也不得漂移
    assert Comment.objects.filter(status="pending").count() == 5

    # 演示账号口令可用
    teacher = User.objects.get(username="demo_teacher_1")
    assert teacher.check_password("demo123456")
    assert teacher.role == "teacher"


def test_demo_factory_rerun_is_idempotent(ready):
    call_command("seed_demo", verbosity=0)
    call_command("seed_demo", verbosity=0)

    assert User.objects.filter(is_synthetic=True).count() == 33
    assert Work.objects.filter(is_synthetic=True).count() == 36
    assert LearningEvent.objects.count() == 3412
    assert ActivitySnapshot.objects.count() == 60 * 4 + 12  # platform + 3 classes + 12 用户画像
    # 真实导入数据不受影响
    assert Entry.objects.count() == 166
    assert not Work.objects.filter(is_synthetic=False).exists()


def test_demo_factory_features_deterministic_entries(ready):
    call_command("seed_demo", verbosity=0)

    featured = Entry.objects.filter(status="featured")
    assert featured.count() == 12
    # 七大分类在精选集中都有代表
    assert featured.values("category").distinct().count() == Category.objects.count()
    # 精选仍属可见集合，可见总数维持 166 基线
    assert Entry.objects.filter(status__in=["published", "featured"]).count() == 166

    first = set(featured.values_list("id", flat=True))
    # 模拟外部（如 E2E 策展）改动精选集后重跑，应收敛回同一确定性集合
    Entry.objects.filter(id__in=list(first)[:3]).update(status="published")
    call_command("seed_demo", verbosity=0)
    second = set(Entry.objects.filter(status="featured").values_list("id", flat=True))
    assert first == second


def test_synthetic_users_leave_no_unmarked_rows(ready):
    call_command("seed_demo", verbosity=0)
    # 所有作品/班级/账号均可按标记或前缀清退
    assert Work.objects.exclude(is_synthetic=True).count() == 0
    assert Class.objects.exclude(is_synthetic=True).count() == 0
    assert Exhibition.objects.exclude(title__startswith="【演示】").count() == 0


def test_demo_admin_is_unique_loginable_and_idempotent(ready):
    """demo_admin 是 /console 的唯一演示管理员：reset 后恰有一个、口令可用、角色正确。"""
    call_command("seed_demo", verbosity=0)

    admins = User.objects.filter(username="demo_admin", role="admin", is_synthetic=True)
    assert admins.count() == 1
    admin = admins.get()
    assert admin.check_password("demo123456")

    # 重跑（先清退后重建）仍然收敛到唯一账号
    call_command("seed_demo", verbosity=0)
    assert User.objects.filter(username="demo_admin", role="admin", is_synthetic=True).count() == 1
