#!/usr/bin/env bash
# 齐鲁拾遗生产栈一键演示（Git Bash / WSL / macOS 通用）
#
# 用法：
#   ./scripts/demo_prod.sh          # 默认 = up：构建起栈 → 等健康 → 只读冒烟 → 打印访问信息
#   ./scripts/demo_prod.sh up       # 同默认
#   ./scripts/demo_prod.sh smoke    # 不起栈，只跑只读冒烟（要求 8080 已在服务）
#   ./scripts/demo_prod.sh reset    # 清退冒烟残留并重建演示工厂（恢复 166/23/12/5/30/3 基线 + 6 封面 + 50 图谱边）
#   ./scripts/demo_prod.sh down     # 停栈（保留命名卷，数据不丢）
#   ./scripts/demo_prod.sh logs     # 跟踪五服务日志
#
# 硬约束：本脚本只操作 qilu-shiyi-prod 项目（容器名 qilu-prod-*），
# 与 dev 栈（qilu-*，宿主 3307/6380/8010）完全隔离，互不影响。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT/deploy/docker-compose.prod.yml"
COMPOSE="docker compose -f $COMPOSE_FILE"
HEALTH_URL="http://localhost:8080/api/v1/health"

# 可选 Python 解释器：优先 python，其次 python3
PYTHON_BIN="$(command -v python || command -v python3)"

wait_healthy() {
  echo "⏳ 等待 Nginx 入口健康（最多 120 秒）..."
  for _ in $(seq 1 60); do
    if curl -sf "$HEALTH_URL" >/dev/null 2>&1; then
      echo "✅ 入口已就绪：$HEALTH_URL"
      return 0
    fi
    sleep 2
  done
  echo "❌ 等待超时，查看日志：$COMPOSE logs --tail=80" >&2
  exit 1
}

print_access() {
  cat <<'EOF'

┌──────────────────────── 齐鲁拾遗 · 演示入口 ────────────────────────┐
│  前台 SPA       http://localhost:8080                              │
│  管理控制台     http://localhost:8080/console                     │
│  接口文档 Swagger http://localhost:8080/api/v1/docs                │
│  Django Admin   http://localhost:8080/admin/                      │
│  健康检查       http://localhost:8080/api/v1/health               │
├────────────────────────────────────────────────────────────────────┤
│  管理员 demo_admin（仅该角色可进 /console）                         │
│  教师   demo_teacher_1 / demo_teacher_2                            │
│  学生   demo_student_01 .. demo_student_30                         │
│  口令统一 demo123456    （Django Admin 超管账号见运维手册）         │
├────────────────────────────────────────────────────────────────────┤
│  只读冒烟：python scripts/smoke_prod.py                            │
│  E2E 回归：cd frontend && npm run e2e:prod                         │
│  指标采样：cd frontend && npm run lighthouse                       │
└────────────────────────────────────────────────────────────────────┘
EOF
}

cmd="${1:-up}"
case "$cmd" in
  up)
    echo "🚀 构建并启动生产五服务栈（mysql/redis/backend/worker/frontend）..."
    $COMPOSE up -d --build
    wait_healthy
    echo "🔍 运行只读冒烟..."
    "$PYTHON_BIN" "$ROOT/scripts/smoke_prod.py"
    print_access
    ;;
  smoke)
    "$PYTHON_BIN" "$ROOT/scripts/smoke_prod.py"
    ;;
  reset)
    echo "🧹 清退冒烟残留并重建演示工厂..."
    MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py cleanup_smoke
    MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_demo
    # 封面种子幂等：媒体卷被清空或镜像更新素材后，reset 一并自愈 6 张条目封面
    MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_entry_covers
    # 知识图谱规则边幂等：cleanup 级联清掉的关系边在此重建（20 枢纽 / 50 双向边）
    MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_relations
    # C5 装修树幂等复位：e2e/冒烟对装修页的草稿/发布改动回到代码默认树（version 归零）
    MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py reset_site_layout
    echo "✅ 基线已复位：可见条目 166 / 作品 23 / 待审 12 / 待评 5 / 学生 30 / 班级 3 / Seedream 封面 6 / 图谱边 50 / 装修树默认"
    "$PYTHON_BIN" "$ROOT/scripts/smoke_prod.py"
    ;;
  down)
    $COMPOSE down
    echo "✅ 栈已停止；命名卷 prod_mysql_data/prod_media/prod_static 保留，数据不丢"
    ;;
  logs)
    $COMPOSE logs -f --tail=100
    ;;
  *)
    echo "未知命令：$cmd（可选 up|smoke|reset|down|logs）" >&2
    exit 2
    ;;
esac
