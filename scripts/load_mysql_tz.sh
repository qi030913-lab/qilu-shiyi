#!/usr/bin/env bash
# 给本机 MySQL 灌时区表（Django USE_TZ 的 dates()/CONVERT_TZ 依赖它）。
# Windows 版 mysql_tzinfo_to_sql 解析不了 tzdata 的 TZif2 slim 格式，改用 Python 生成器。
# 用法（仓库根目录）：MYSQL_PWD=<密码> bash scripts/load_mysql_tz.sh [mysql_bin目录]
set -e
MYSQL_BIN="${1:-C:/Program Files/MySQL/MySQL Server 8.0/bin}"
MYSQL_USER="${MYSQL_USER:-root}"
PY=backend/.venv/Scripts/python.exe

"$PY" scripts/gen_mysql_tz.py | "$MYSQL_BIN/mysql.exe" -u"$MYSQL_USER" mysql
"$MYSQL_BIN/mysql.exe" -u"$MYSQL_USER" -e \
  "SELECT COUNT(*) AS tz_rows FROM mysql.time_zone; SELECT CONVERT_TZ('2026-12-29 00:00:00','UTC','Asia/Shanghai') AS conv;" mysql