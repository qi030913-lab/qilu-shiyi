"""播种 AI 运营内容：把 apps.ai.api 的两个模块常量原样落库。

AiContentSetting 上线后公开端点改为 DB 优先、常量兜底；本迁移保证首启即有
与历史行为完全一致的内容。Banner/Announcement 刻意零行播种——首页零视觉变化，
匿名 e2e 不会因为空表外的新数据而漂移。
"""

from django.db import migrations


def seed_ai_content(apps, schema_editor):
    AiContentSetting = apps.get_model("siteops", "AiContentSetting")
    # 常量是纯 list/dict 模块级字面量，直接 import 原样播种，不复制字面量以防双源漂移
    from apps.ai.api import CAPABILITIES, SUGGESTED_QUESTIONS

    AiContentSetting.objects.update_or_create(
        key="suggested_questions",
        defaults={"payload": SUGGESTED_QUESTIONS},
    )
    AiContentSetting.objects.update_or_create(
        key="capabilities",
        defaults={"payload": CAPABILITIES},
    )


def remove_ai_content(apps, schema_editor):
    AiContentSetting = apps.get_model("siteops", "AiContentSetting")
    AiContentSetting.objects.filter(key__in=["suggested_questions", "capabilities"]).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("siteops", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_ai_content, remove_ai_content),
    ]
