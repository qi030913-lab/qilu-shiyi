"""AI 消息 ngram 全文索引：支撑提问词云与高频难点分析。"""

from django.db import migrations

FULLTEXT_DDL = "CREATE FULLTEXT INDEX ft_aimsg_ngram ON ai_messages (content) WITH PARSER ngram"
FULLTEXT_REVERSE = "DROP INDEX ft_aimsg_ngram ON ai_messages"


class Migration(migrations.Migration):
    dependencies = [
        ("ai", "0001_initial"),
    ]

    operations = [
        migrations.RunSQL(sql=FULLTEXT_DDL, reverse_sql=FULLTEXT_REVERSE),
    ]
