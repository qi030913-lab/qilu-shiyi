#!/bin/sh
# 生产容器入口：web 进程先迁移/收静态再起 gunicorn；worker 进程直接起 Celery
set -e

ROLE="${1:-web}"

if [ "$ROLE" = "celery-worker" ]; then
  echo "[entrypoint] starting celery worker..."
  exec celery -A config.celery_app worker \
    --loglevel=INFO \
    --concurrency="${CELERY_CONCURRENCY:-2}"
fi

if [ "$ROLE" = "web" ]; then
  # migrate 兼作数据库就绪探针：吸收 MySQL 首启初始化窗口，不依赖容器重启自愈
  echo "[entrypoint] applying migrations (with DB wait loop)..."
  i=0
  until python manage.py migrate --noinput; do
    i=$((i + 1))
    if [ "$i" -ge 30 ]; then
      echo "[entrypoint] database unreachable after 30 attempts" >&2
      exit 1
    fi
    echo "[entrypoint] migrate attempt ${i} failed, retry in 2s..." >&2
    sleep 2
  done

  echo "[entrypoint] collecting static files..."
  python manage.py collectstatic --noinput

  echo "[entrypoint] starting gunicorn..."
  exec gunicorn config.wsgi:application \
    --bind 0.0.0.0:8000 \
    --workers "${GUNICORN_WORKERS:-3}" \
    --timeout 60 \
    --access-logfile - \
    --error-logfile -
fi

echo "[entrypoint] unknown role: $ROLE" >&2
exit 1
