#!/usr/bin/env python
"""Django 管理入口。"""
import os
import sys


def main() -> None:
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportCheckError from exc
    execute_from_command_line(sys.argv)


class ImportCheckError(ImportError):
    def __init__(self) -> None:
        super().__init__(
            "无法导入 Django，请确认已激活虚拟环境或在后端容器内执行。"
        )


if __name__ == "__main__":
    main()
