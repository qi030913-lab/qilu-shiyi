# 齐鲁拾遗运维手册（本机原生运行，无 Docker）

适用范围：本机演示与校内离线部署。**不涉及公网发布、域名备案、地图 Key、卫星视图**（均为二期动作）。所有操作经过 Git Bash（Windows）实测。历史 Docker 双栈形态见 `walkthrough-phase7.md`（已归档，不再适用）。

## 一、架构总览

```
浏览器 ──5173──▶ Vite dev server（SPA + /api、/media 代理）
                      │ proxy http://127.0.0.1:8010
                      ▼
                 Django runserver（Django Ninja）──▶ 本机 MySQL 3306（qilu_shiyi）
                      │                                本机 Redis 6379
                      └── Celery broker/result ◀── celery worker --pool=solo（可选进程）
```

| 组件 | 形态 | 端口 |
|---|---|---|
| MySQL 8.0+ | 本机 Windows 服务（MySQL80），与其他项目共用实例，**只操作 qilu_shiyi 库** | 3306 |
| Redis | 本机 Windows 服务 | 6379 |
| Django | `backend/.venv`（Python 3.12）runserver | 8010 |
| Vite | 宿主 Node 22.18.0（nvm，命令内前置 PATH，不切全局） | 5173 |
| Celery | 同 venv，`--pool=solo`（Windows 无 prefork） | — |

## 二、环境前提与硬约束

1. Python 3.12（`py install 3.12`；宿主 3.14 不被 Django 5.2 支持）。Node 20+（验证 22.18.0）。
2. `backend/.env` 存在（由根 `.env.example` 复制，**永不入库**），填本机 MySQL 密码。`config/settings/base.py` 在任何配置求值前加载它；真实环境变量优先。
3. **MySQL 时区表必须灌好**（仅首次）：Django `USE_TZ` 的 `dates()/CONVERT_TZ` 依赖 `mysql.time_zone*`，空表会把日期聚合成 NULL。执行 `MYSQL_PWD=<密码> bash scripts/load_mysql_tz.sh`（Windows 版 mysql_tzinfo_to_sql 解析不了 tzdata slim 格式，脚本改用 Python 生成器），**灌完重启 MySQL80 服务**刷新内存缓存（需管理员权限）。验证：`SELECT CONVERT_TZ('2026-12-29 00:00:00','UTC','Asia/Shanghai')` 应返回 `08:00:00`。
4. **一期无真实 LLM Key、无真实 AI 调用**：`LLM_API_KEY` 留空即自动走 mock 回复（OpenAI 兼容形状 + SSE）。
5. 坐标统一 WGS-84（GCJ-02 转换二期）；文件存储为 Django FileSystemStorage（`backend/media/`，MinIO 二期公网部署再评估）。
6. Windows 三坑：管理命令输出含 Unicode 符号（↔ 等）需 `PYTHONIOENCODING=utf-8`，否则 GBK 编码崩溃；全局 Node 可能被 nvm 切到旧版，本项目命令内前置 `PATH="/c/Users/admin/AppData/Local/nvm/v22.18.0:$PATH"`；Celery 必须 `--pool=solo`。
7. 中文 URL 参数用 `curl -G --data-urlencode` 或 Python `urllib.parse.quote`，不要手拼百分号。
8. **质量门串行跑**：pytest 全量与 E2E 不要并行——重负载下前端非阻塞首载会在断言窗口内回落默认树，造成 C5 装修用例假失败。

## 三、日常启停

```bash
# 后端（backend 目录）
PYTHONIOENCODING=utf-8 .venv/Scripts/python.exe manage.py runserver 127.0.0.1:8010

# 前端（frontend 目录，另开终端）
export PATH="/c/Users/admin/AppData/Local/nvm/v22.18.0:$PATH"
npm run dev

# Celery（可选，backend 目录，另开终端）
PYTHONIOENCODING=utf-8 .venv/Scripts/celery.exe -A config.celery_app worker --pool=solo --loglevel=INFO

# 只读冒烟（仓库根目录，26 项；Vite 未起时静态/SPA 组自动 SKIP）
PYTHONIOENCODING=utf-8 backend/.venv/Scripts/python.exe scripts/smoke_stack.py
```

停止：各终端 Ctrl+C 即可；MySQL/Redis 是本机常驻服务，**不要随项目停掉**（其他项目在用）。

### 访问入口

| 用途 | 地址 |
|---|---|
| 前台 SPA | http://localhost:5173 |
| 管理控制台（C1-C5） | http://localhost:5173/console |
| Swagger 接口文档 | http://localhost:8010/api/v1/docs |
| Django Admin | http://localhost:8010/admin/ |
| 健康检查 | http://localhost:8010/api/v1/health |

演示账号（`seed_demo` 工厂，统一口令 `demo123456`，可幂等重跑）：

| 账号 | 角色 | 能进的区域 |
|---|---|---|
| `demo_admin` | admin | 前台 + 教师工作台 + **管理控制台 `/console`**（唯一入口） |
| `demo_teacher_1` / `demo_teacher_2` | teacher | 前台 + 教师工作台；访问 `/console` 落 403 |
| `demo_student_01..30` | student | 前台学习/投稿；工作台与控制台均 403 |
| 匿名 | — | 公开只读；受保护端点 401，装修预览 `?preview=1` 一律 403 |

`demo_admin` 是业务侧管理员（`role=admin`、`is_synthetic=True`），与 Django Admin 的超级用户是两套体系：后者口令不入库、不写入文档，由部署人执行下节命令自行设置。

## 四、数据初始化与演示基线

### 种子链（全新空库按序执行，幂等可重跑；backend 目录、venv 内）

```bash
PY=.venv/Scripts/python.exe
$PY manage.py migrate
$PY manage.py seed_regions        # 1 省 + 16 市 + 136 区县 + 别名（末尾自动初始化默认城市地标图标）
$PY manage.py seed_taxonomy       # 7 分类 + 3 专题
$PY manage.py import_docx         # 默认读 ../齐鲁拾遗/ 四个 docx，可 --dir 覆盖
$PY manage.py seed_entry_covers   # Seedream 条目封面（seed_data/entry_covers/）
$PY manage.py seed_relations      # 知识图谱规则边（枢纽/双向边）
$PY manage.py seed_demo           # 师生/作品/事件/60 天快照
```

- `import_docx` 零静默丢失：未映射分类/地区/异常文件全部进报告 JSON（`media/import_reports/`），不允许静默默认归类。
- `seed_entry_covers` 把随仓库提供的 Seedream 氛围图挂到显式编目的真实条目；零命中/多重命中直接 CommandError 终止，Media 走 sha256 去重、挂载走 get_or_create，重跑幂等；支持 `--dry-run` 与 `--dir`。
- `seed_relations` 按规则生成知识图谱边：可见条目七分类轮询取枢纽（类内按热度），同分类连 `similar`、共享标签或同地市连 `related`，权重按命中维度计 1..4，合格对按权重取前 25 对落双向 50 边；get_or_create 重跑收敛，`--flush` 全表重建、`--dry-run` 只打印计划。
- 演示基线（干净工厂态）：**可见条目 166、可见作品 23、待审核 12、待评评论 5、学生 30、班级 3**。
- E2E 与冒烟会产生落库数据（投稿/审核/收藏/认领），跑完用下链复位；docx 真实数据不受 cleanup 影响：

```bash
$PY manage.py cleanup_smoke && $PY manage.py seed_demo && $PY manage.py seed_entry_covers \
  && $PY manage.py seed_relations && $PY manage.py reset_site_layout
```

### 超级用户（仅首次）

```bash
DJANGO_SUPERUSER_PASSWORD='强口令' $PY manage.py createsuperuser --noinput --username admin --email admin@local
# 关键：createsuperuser 默认 role=student，会把工作台学生数顶成 31，必须改为 admin
$PY manage.py shell -c "from apps.accounts.models import User; u=User.objects.get(username='admin'); u.role='admin'; u.save()"
```

### 管理控制台与站点装修（C1-C5）

控制台分五期交付：C1 骨架、C2 用户与审计、C3 内容治理、C4 公告/AI 内容、C5 站点装修（原 Banner 轮播已下线，首页分类入口运营由 /console/home-cats 承载）。**首页背景运营**（`/console/home-background`）为单例配置（siteops.HomeBackground#1）：内置「青绿山海/云海仙山/青岚孤帆/素宣留白」四套水墨预设与自定义上传底图，PATCH 即时生效且仅作用于首页（`:root` CSS 变量驱动 `body::before`），公开端点 `GET /api/v1/home-background` 匿名可读，写操作落 `AuditLog`。**地图组件运营**（`/console/map-landmarks`）为 C5 后的运营扩展：城市代表图标（地图点景插画）的默认 12 条由 `seed_regions` 末尾自动调用 `seed_landmarks` 写入（仅对尚无配置的城市生效，不覆盖后台自定义）；公开端点 `GET /api/v1/regions/landmarks` 仅输出启用项，每个城市同一端（桌面/移动）启用态仅允许一个图标。全部写操作落 `AuditLog`，前端路由守卫与 Ninja `AdminAuth` 双层拦截（匿名 401、学生/教师 403）。

站点装修（C5）采用 `SiteLayout` 单例的 **draft/published 双 JSON 树**：

- 控制台编辑只改草稿；「新窗口预览」以 `/?preview=1` 直读服务端草稿（仅 admin，其他身份 403）；「发布」把草稿复制到已发布树、`version` 加 1、带 `expectedVersion` 乐观锁（冲突 409，前端提示重载）。
- 公开 `GET /site/layout` 只读已发布树，前台所有页面（导航、首页分区/卡片数/网格列数、页脚、移动底栏）均由该树驱动。
- 已发布树有 60 秒 TTL 的进程内缓存；runserver 单进程下发布即时生效，无多 worker 滞后。
- 装修树工厂复位（version 一并归零）：`$PY manage.py reset_site_layout`（已挂入复位链尾；E2E 用例自身的双树回灌只还原树内容、version 会递增，需要干净工厂态时跑此命令）。

## 五、备份与恢复

### MySQL 逻辑备份（推荐，跨版本可移植）

```bash
MYSQL="C:/Program Files/MySQL/MySQL Server 8.0/bin"
"$MYSQL/mysqldump.exe" -uroot -p --single-transaction --routines --triggers qilu_shiyi > backup_qilu_$(date +%Y%m%d).sql
"$MYSQL/mysql.exe" -uroot -p qilu_shiyi < backup_qilu_20261229.sql
```

### 媒体目录备份（用户上传 + 导入报告 + 缩略图）

```bash
tar czf media_$(date +%Y%m%d).tar.gz -C backend media
tar xzf media_20261229.tar.gz -C backend
```

> `backend/staticfiles/` 无需备份，`collectstatic` 可随时重建。本机 MySQL 实例上还有其他项目的库，dump/恢复**务必指定 qilu_shiyi**，不要用 --all-databases。

## 六、巡检与质量门

| 检查 | 命令 | 通过标准 |
|---|---|---|
| 只读冒烟（26 项） | `python scripts/smoke_stack.py` | 退出码 0，全 PASS（Vite 未起时静态组 SKIP） |
| 索引核查 | `backend: python manage.py explain_indexes` | 结尾「全部硬断言通过」，退出码 0 |
| 后端单测 | `backend: python -m pytest apps/ -q` | 全绿（真实 MySQL，自动建 test_qilu_shiyi） |
| 前端单测/类型 | `frontend: npm run test && npm run build` | 148 passed（18 文件），vue-tsc 零错误 |
| 端到端 | `frontend: npm run e2e`（需 Vite+Django 已起） | 9 条链路桌面/移动双视口全绿（1 处移动端刻意 skip） |
| 性能采样 | `frontend: npm run lighthouse [base_url]` | 报告落 `lighthouse-report/`（采样非门禁，默认打 5173） |
| Celery 联通 | 见下节 | ping → pong 回流 |

### Celery 任务验证

```bash
# 先起 worker（--pool=solo），另开终端：
$PY manage.py shell -c "
from config.celery_app import app
from apps.common.tasks import celery_ping, run_smoke_cleanup
print(celery_ping.delay().get(timeout=10))          # 期望 pong
print(run_smoke_cleanup.delay().get(timeout=60))    # 期望 cleanup_smoke done
"
```

注意：客户端必须先 `from config.celery_app import app` 再 import 任务；裸 import 任务模块不会初始化 Celery app，会退回 pyamqp 默认 transport 报连接拒绝。

## 七、故障排查（实测踩坑，改动时勿回退）

1. **worker 启动报 `ModuleNotFoundError: packaging`**：requirements 必须写 `celery[redis]`，kombu 的 redis 传输层依赖 packaging。
2. **管理命令输出 UnicodeEncodeError（gbk）**：Windows 控制台默认 GBK，命令输出含 ↔ 等符号即崩。统一 `PYTHONIOENCODING=utf-8`。
3. **vitest 报 `Unexpected token '??='`**：全局 Node 被 nvm 切到 14。命令内前置 22.18.0 PATH，不要全局切换（其他项目可能依赖旧版）。
4. **`.env` 不生效 / Access denied**：dotenv 必须在 `base.py` 配置求值前加载（已修）；若仍拒绝，核对 `backend/.env` 的 MYSQL_ROOT_PASSWORD 与本机 MySQL 实际口令。
5. **工作台学生数变 31**：新建超级用户后忘记改 role（默认 student）。按第四节末尾修正。
6. **MySQL 空间查询报 ERROR 3618/1582**：`ST_MakeEnvelope` 不支持地理 SRS（4326），信封改用 `ST_GeomFromText('POLYGON(...)', 4326, 'axis-order=long-lat')`；且所有 POINT 字面量必须显式 `axis-order=long-lat`，否则报 3732。
7. **`ST_Distance_Sphere` 谓词不走 SPATIAL 索引**：优化器将其作为后置过滤。nearby 已改为 MBRContains 信封粗筛（索引进入 possible_keys，FORCE INDEX 实证 range）+ 球面距离精筛，两阶段结果集与纯圆域逐行一致。
8. **ngram parser 核查误报**：`SHOW CREATE TABLE` 回显为 `/*!50100 WITH PARSER \`ngram\` */`（版本注释+反引号），核查前必须归一化字符串。
9. **Celery 在 Windows 起不来 / 任务不执行**：prefork 池不支持 Windows，必须 `--pool=solo`。

### 常见症状速查

| 症状 | 优先排查 |
|---|---|
| `dates()` 返回 [None] / 日期聚合全 NULL | MySQL 时区表空或缓存未刷新：跑 `scripts/load_mysql_tz.sh` 后重启 MySQL80 |
| 5173 无响应 | Vite 终端是否存活；Node 版本是否 ≥20 |
| API 全 502/拒绝 | Django runserver 是否在 8010；`backend/.env` 数据库口令 |
| 登录全失败 | Redis 服务是否运行（JWT 是 stdlib HS256 不依赖 Redis，但 Celery/限流依赖） |
| 媒体图 404 | `backend/media/` 是否存在；Vite `/media` 代理是否指向 8010 |
| 地图边界加载慢 | `frontend/public/geo/` 是否齐全；geoLoader 懒加载 chunk 是否 200 |
| 端口 8010 冲突 | runserver 换端口时同步改 `frontend/vite.config.ts` 两处代理 target |

## 八、二期衔接清单（本期明确不做）

真实 LLM 接入（仅切 env，接口已 OpenAI 兼容）、公网部署与 ICP 备案（届时重新评估进程管理/反代/容器化）、高德/腾讯 GL JS 卫星视图、GCJ-02 坐标转换、以图搜图（Chinese-CLIP）、Qdrant 向量库（entry_embeddings 表已预留）、MinIO/S3 对象存储、小程序端、数字人导览。