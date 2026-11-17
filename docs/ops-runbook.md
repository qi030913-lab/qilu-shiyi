# 齐鲁拾遗运维手册（单机 Docker Compose）

适用范围：本机演示与校内离线部署的一期形态。**不涉及公网发布、域名备案、地图 Key、卫星视图**（均为二期动作）。所有操作经过 Git Bash（Windows）实测，WSL/macOS 同样适用。

## 一、架构总览：双栈隔离

一台机器上可并行运行两套互不干扰的 Compose 栈：

| 维度 | dev 栈（开发） | prod 栈（演示/验收） |
|---|---|---|
| Compose 文件 | `deploy/docker-compose.dev.yml` | `deploy/docker-compose.prod.yml` |
| project 名 | 默认目录名 | `qilu-shiyi-prod` |
| 容器前缀 | `qilu-*`（mysql/redis/backend） | `qilu-prod-*`（mysql/redis/backend/worker/frontend） |
| 数据库名 | `qilu_shiyi` | `qilu_shiyi_prod` |
| 宿主端口 | MySQL **3307** / Redis **6380** / Django **8010** / Vite 5173 | **仅 8080**（Nginx），MySQL/Redis 不发布宿主端口 |
| 后端运行态 | runserver autoreload，源码 bind mount | gunicorn 3 worker（镜像内代码） |
| 异步 | 无独立 worker（共用 backend 容器代码） | 独立 Celery worker 容器（concurrency=2） |
| 命名卷 | dev 命名卷 | `prod_mysql_data` / `prod_media` / `prod_static` |

**铁律：任何运维操作先确认容器名前缀。** 操作 `qilu-prod-*` 不会影响 dev，反之亦然。

### 五服务职责（prod 栈）

```
浏览器 ──8080──▶ frontend(Nginx: SPA 静态 + /api 反代 + /media /static /admin)
                      │ proxy http://backend:8000
                      ▼
                 backend(gunicorn + Django Ninja) ──▶ mysql:3306（内网）
                      │                                redis:6379（内网）
                      └── Celery broker/result ◀── worker(celery -A config.celery_app)
```

## 二、环境前提与硬约束

1. Docker Desktop（WSL2 后端），`docker compose version` 可用；宿主 Python 3.14 不直接跑后端，后端统一在容器内 Python 3.12。
2. 仓库根目录存在 `.env`（由 `.env.example` 复制，**`.env` 永不入库**）。prod 栈在 compose 的 environment 段强制覆盖 DB/Redis 主机为容器服务名，宿主口径的 3307/6380 配置对 prod 无影响。
3. 受限网络镜像源：compose 已内置 `docker.1ms.run/library/*` 构建参数、npm 走 npmmirror、pip 走清华源；换网络环境时可通过 `.env` 的 `NODE_IMAGE/NGINX_IMAGE/NPM_REGISTRY` 覆盖。
4. **一期无真实 LLM Key、无真实 AI 调用**：`LLM_API_KEY` 留空即自动走 mock 回复（OpenAI 兼容形状 + SSE 占位）。
5. 坐标统一 WGS-84（GCJ-02 转换二期）；文件存储为 Django FileSystemStorage（MinIO 已移除，二期公网部署再评估）。
6. Git Bash 下对容器传绝对路径必须前缀 `MSYS_NO_PATHCONV=1`；中文 URL 参数用 `curl -G --data-urlencode` 或 Python `urllib.parse.quote`，不要手拼百分号。

## 三、生产栈生命周期（推荐走一键脚本）

```bash
# 仓库根目录执行
./scripts/demo_prod.sh up       # 构建起栈 → 等健康 → 26 项只读冒烟 → 打印访问信息
./scripts/demo_prod.sh smoke    # 不起栈，仅冒烟（巡检用）
./scripts/demo_prod.sh reset    # cleanup_smoke + seed_demo + seed_entry_covers + seed_relations + reset_site_layout，恢复演示基线
./scripts/demo_prod.sh logs     # 跟踪五服务日志
./scripts/demo_prod.sh down     # 停栈，保留全部命名卷（数据不丢）
```

等价原生命令（脚本不可用时的退路）：

```bash
docker compose -f deploy/docker-compose.prod.yml up -d --build
docker compose -f deploy/docker-compose.prod.yml ps
docker compose -f deploy/docker-compose.prod.yml logs -f backend
docker compose -f deploy/docker-compose.prod.yml down          # 保留卷
docker compose -f deploy/docker-compose.prod.yml down -v       # 连卷一起销毁（清空全部数据，慎用）
```

启动后 backend 入口脚本（`entrypoint.prod.sh`）自动执行：迁移重试循环（吸收 MySQL 首启竞争，最多 30×2s）→ collectstatic → gunicorn。**无需手工 migrate。**

### 访问入口

| 用途 | 地址 |
|---|---|
| 前台 SPA | http://localhost:8080 |
| 管理控制台（C1-C5 重量档 CMS） | http://localhost:8080/console |
| Swagger 接口文档 | http://localhost:8080/api/v1/docs |
| Django Admin | http://localhost:8080/admin/ |
| 健康检查 | http://localhost:8080/api/v1/health |

演示账号（`seed_demo` 工厂，统一口令 `demo123456`，可幂等重跑）：

| 账号 | 角色 | 能进的区域 |
|---|---|---|
| `demo_admin` | admin | 前台 + 教师工作台 + **管理控制台 `/console`**（唯一入口） |
| `demo_teacher_1` / `demo_teacher_2` | teacher | 前台 + 教师工作台；访问 `/console` 落 403 |
| `demo_student_01..30` | student | 前台学习/投稿；工作台与控制台均 403 |
| 匿名 | — | 公开只读；受保护端点 401，装修预览 `?preview=1` 一律 403 |

`demo_admin` 是业务侧管理员（`role=admin`、`is_synthetic=True`），与 Django Admin 的超级用户是两套体系：后者口令不入库、不写入文档，由部署人执行下节命令自行设置。

## 四、数据初始化与演示基线

### 种子链（全新空库按序执行，幂等可重跑）

```bash
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_regions    # 1 省 + 16 市 + 136 区县 + 别名
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_taxonomy   # 7 分类 + 3 专题
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py import_docx --dir /srv/source_docs
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_entry_covers  # 6 张 Seedream 条目封面
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_relations  # 知识图谱规则边（20 枢纽/50 双向边）
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_demo       # 师生/作品/事件/60 天快照
```

- `import_docx` 零静默丢失：未映射分类/地区/异常文件全部进报告 JSON（`media/import_reports/`），不允许静默默认归类。
- `seed_entry_covers` 把随镜像打包的 6 张 Seedream 氛围图（`backend/seed_data/entry_covers/`，容器内 `ENTRY_COVER_DIR`）挂到显式编目的真实条目；零命中 / 多重命中直接 CommandError 终止，Media 走 sha256 去重、挂载走 get_or_create，重跑幂等；支持 `--dry-run` 与 `--dir` 覆盖。
- `seed_relations` 按规则生成知识图谱边：可见条目七分类轮询取 20 个枢纽（类内按热度），同分类连 `similar`、共享标签或同地市连 `related`，权重按命中维度计 1..4，合格对按权重取前 25 对落双向 50 边（策划 20 节点/50 关系上限）；get_or_create 重跑收敛，`--flush` 全表重建、`--dry-run` 只打印计划。枢纽外条目的详情页相关推荐仍走同分类热门兜底，二者在 `_related_ids` 内自动衔接。
- 演示基线（干净工厂态）：**可见条目 166、可见作品 23、待审核 12、待评评论 5、学生 30、班级 3**。
- E2E 与阶段 6 冒烟会产生落库数据（投稿/审核/收藏/认领），跑完用 `./scripts/demo_prod.sh reset` 复位；docx 真实数据不受 cleanup 影响。

### 超级用户（仅首次）

```bash
MSYS_NO_PATHCONV=1 docker exec -e DJANGO_SUPERUSER_PASSWORD='强口令' qilu-prod-backend \
  python manage.py createsuperuser --noinput --username admin --email admin@local
# 关键：createsuperuser 默认 role=student，会把工作台学生数顶成 31，必须改为 admin
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py shell -c \
  "from apps.accounts.models import User; u=User.objects.get(username='admin'); u.role='admin'; u.save()"
```

### 管理控制台与站点装修（C1-C5）

控制台分五期交付：C1 骨架、C2 用户与审计、C3 内容治理、C4 公告/Banner/AI 内容、C5 站点装修。全部写操作落 `AuditLog`，前端路由守卫与 Ninja `AdminAuth` 双层拦截（匿名 401、学生/教师 403）。

站点装修（C5）采用 `SiteLayout` 单例的 **draft/published 双 JSON 树**：

- 控制台编辑只改草稿；「新窗口预览」以 `/?preview=1` 直读服务端草稿（仅 admin，其他身份 403）；「发布」把草稿复制到已发布树、`version` 加 1、带 `expectedVersion` 乐观锁（冲突 409，前端提示重载）。
- 公开 `GET /site/layout` 只读已发布树，前台所有页面（导航、首页分区/卡片数/网格列数、页脚、移动底栏）均由该树驱动。
- **多 worker 缓存滞后（重要）**：已发布树在每个 gunicorn 进程内有 60 秒 TTL 的进程内缓存。发布只即时失效「处理该请求的那一个 worker」的缓存，其余 worker 最多保留旧树 60 秒。因此 prod 三 worker 下，发布后 1 分钟内硬刷新可能仍命中旧装修，属预期行为，等一个 TTL 即全量一致；dev 栈 runserver 单进程，发布即时生效，无滞后。
- 装修树工厂复位（version 一并归零）：

```bash
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py reset_site_layout
```

  该命令已挂入 `demo_prod.sh reset` 链尾；E2E 用例自身的双树回灌只还原树内容、version 会递增，需要干净工厂态时跑此命令。

## 五、备份与恢复

### MySQL 逻辑备份（推荐，跨版本可移植）

```bash
# 备份（prod mysql 无宿主端口，必须经容器内执行）
MSYS_NO_PATHCONV=1 docker exec qilu-prod-mysql mysqldump -uroot -proot \
  --single-transaction --routines --triggers qilu_shiyi_prod > backup_qilu_$(date +%Y%m%d).sql

# 恢复
MSYS_NO_PATHCONV=1 docker exec -i qilu-prod-mysql mysql -uroot -proot qilu_shiyi_prod < backup_qilu_20261113.sql
```

### 媒体卷备份（用户上传 + 导入报告 + 缩略图）

```bash
docker run --rm -v qilu-shiyi-prod_prod_media:/data -v "$PWD":/backup alpine \
  tar czf /backup/prod_media_$(date +%Y%m%d).tar.gz -C /data .
docker run --rm -v qilu-shiyi-prod_prod_media:/data -v "$PWD":/backup alpine \
  tar xzf /backup/prod_media_20261113.tar.gz -C /data
```

> 卷全名带 project 前缀，用 `docker volume ls | grep prod_` 核对实际名称。静态资源卷 `prod_static` 无需备份，`collectstatic` 可随时重建。

## 六、巡检与质量门

| 检查 | 命令 | 通过标准 |
|---|---|---|
| 只读冒烟（26 项） | `python scripts/smoke_prod.py` | 退出码 0，全 PASS |
| 索引核查 | `docker exec qilu-prod-backend python manage.py explain_indexes` | 结尾「全部硬断言通过」，退出码 0 |
| 后端单测 | `docker exec qilu-backend python -m pytest apps/ -q`（dev 镜像含 pytest） | 155 passed |
| 前端单测/类型 | `cd frontend && npm run test && npm run build` | 148 passed（18 个测试文件），vue-tsc 零错误 |
| 端到端 | `cd frontend && npm run e2e:prod` | 55 passed + 1 intentional skip（01-09 共 9 条链路，桌面/移动双视口） |
| 性能采样 | `cd frontend && npm run lighthouse` | 报告落 `lighthouse-report/`，六组性能 ≥80（采样非门禁） |
| Celery 联通 | 见下节 | ping → pong 回流 |

### Celery 任务验证

```bash
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py shell -c "
from config.celery_app import app
from apps.common.tasks import celery_ping, run_smoke_cleanup
print(celery_ping.delay().get(timeout=10))          # 期望 pong
print(run_smoke_cleanup.delay().get(timeout=60))    # 期望 cleanup_smoke done
"
```

注意：客户端必须先 `from config.celery_app import app` 再 import 任务；裸 import 任务模块不会初始化 Celery app，会退回 pyamqp 默认 transport 报连接拒绝。

## 七、故障排查（实测踩坑，改动时勿回退）

1. **worker 启动报 `ModuleNotFoundError: packaging`**：requirements 必须写 `celery[redis]`，kombu 的 redis 传输层依赖 packaging。
2. **frontend 健康检查 unhealthy 但页面正常**：busybox wget 先解析 `localhost` 为 `::1`，而 Nginx 只听 IPv4。探针必须用 `http://127.0.0.1/`。
3. **多阶段 Dockerfile 报 InvalidDefaultArgInFrom**：第二个 FROM 用到的 ARG（NODE_IMAGE/NGINX_IMAGE）必须在首个 FROM 之前全局声明。
4. **首启 backend unhealthy 后自愈**：MySQL 首次初始化比 migrate 慢。entrypoint 已内置 migrate 重试循环（30×2s），若仍失败用 `docker logs qilu-prod-backend` 看是否超出重试上限。
5. **`/admin/` 返回 SPA 页面而非 Django Admin**：Nginx 必须同时配 `location = /admin { 301 /admin/; }` 与 `location /admin/ { proxy_pass ... }`，缺一则被 SPA try_files 兜底。
6. **工作台学生数变 31**：新建超级用户后忘记改 role（默认 student）。按第四节末尾修正。
7. **Git Bash 命令神秘变形**：容器内绝对路径被 MSYS 改写（`/app` → `C:/...`），统一加 `MSYS_NO_PATHCONV=1`；双引号内的 `/api/...` URL 在循环里也可能被转换，复杂脚本优先用 Python urllib。
8. **MySQL 空间查询报 ERROR 3618/1582**：`ST_MakeEnvelope` 不支持地理 SRS（4326），信封改用 `ST_GeomFromText('POLYGON(...)', 4326, 'axis-order=long-lat')`；且所有 POINT 字面量必须显式 `axis-order=long-lat`，否则报 3732。
9. **`ST_Distance_Sphere` 谓词不走 SPATIAL 索引**：MySQL 8.4 优化器将其作为后置过滤。生产 nearby 已改为 MBRContains 信封粗筛（索引进入 possible_keys，FORCE INDEX 实证 range）+ 球面距离精筛，两阶段结果集与纯圆域逐行一致。
10. **ngram parser 核查误报**：`SHOW CREATE TABLE` 回显为 `/*!50100 WITH PARSER \`ngram\` */`（版本注释+反引号），核查前必须归一化字符串。

### 常见症状速查

| 症状 | 优先排查 |
|---|---|
| 8080 无响应 | `docker compose -f deploy/docker-compose.prod.yml ps`；frontend 健康状态；`logs frontend` |
| API 502 | backend 是否 healthy；`logs backend` 看 gunicorn；MySQL/Redis 是否 Up |
| 登录全失败 | Redis 抖动（JWT 是 stdlib HS256 不依赖 Redis，但 Celery/限流依赖）；看 `logs worker` |
| 媒体图 404 | `prod_media` 卷是否挂载；Nginx `/media/` alias 与 backend 写入路径是否同一卷 |
| 地图边界加载慢 | `/geo` 只读挂载是否存在；geoLoader 懒加载 chunk 是否 200 |
| 端口 8080 冲突 | 改 compose `ports` 宿主侧（如 `18080:80`），容器侧 80 不动 |

## 八、dev 栈对照速查

```bash
docker compose -f deploy/docker-compose.dev.yml up -d --build     # 三服务，不含 worker/nginx
curl http://localhost:8010/api/v1/health                          # Django 直连
cd frontend && npm run dev                                        # Vite 5173，/api 与 /media 代理到 8010
docker exec qilu-backend python -m pytest apps/ -q                # 后端测试在 dev 镜像跑
```

## 九、二期衔接清单（本期明确不做）

真实 LLM 接入（仅切 env，接口已 OpenAI 兼容）、公网部署与 ICP 备案、高德/腾讯 GL JS 卫星视图、GCJ-02 坐标转换、以图搜图（Chinese-CLIP）、Qdrant 向量库（entry_embeddings 表已预留）、MinIO/S3 对象存储、小程序端、数字人导览。
