# 阶段 7 测试、容器化部署与 M2 验收走查清单

验收口径：**一条 `docker compose` 命令在隔离项目内起齐五服务生产栈（MySQL/Redis/gunicorn/Celery/Nginx），仅暴露宿主 8080，与 dev 栈零干扰；8 条 E2E 主链路 × 双视口全绿；专用索引（ngram FULLTEXT ×2、SPATIAL ×2）有 EXPLAIN 实证；Lighthouse 六组采样留档且全部性能 ≥80；演示数据可一键复位、冒烟零残留**。全程无真实 LLM Key、无真实 AI 调用、无公网发布。

## 〇、环境与硬约束（沿用全期）

| 栈 | 容器 | 宿主端口 | 用途 |
|---|---|---|---|
| dev | qilu-mysql / qilu-redis / qilu-backend | 3307 / 6380 / 8010（Vite 5173） | 日常开发，源码 bind mount |
| **prod** | **qilu-prod-mysql / redis / backend / worker / frontend** | **仅 8080** | 演示与 M2 验收，独立 project/卷/库 |

- prod 库名 `qilu_shiyi_prod`，卷 `prod_mysql_data/prod_media/prod_static`；MySQL/Redis 不发布宿主端口，compose 内网互连。
- Git Bash 容器绝对路径前缀 `MSYS_NO_PATHCONV=1`；中文 query 用 `--data-urlencode` / `urllib.parse.quote`。
- `.env` 不入库；AI 保持 mock（OpenAI 兼容形状 + SSE 占位）；坐标 WGS-84；无地图 Key、无卫星视图、无公网/备案。
- 演示账号：教师 `demo_teacher_1/2`，学生 `demo_student_01..30`，口令 `demo123456`。

## 一、交付物地图（任务 #31–#34）

| 子任务 | 交付 |
|---|---|
| #31 Playwright 双视口 E2E | 8 条主链路 40 个用例（desktop 1440×900 / mobile 390×844，workers:1 retries:0），dev/prod 两套 config，`e2e:prod` 直打 8080 无 webServer |
| #32 prod 五服务栈 | `docker-compose.prod.yml` + `Dockerfile.prod` + 前端多阶段 Dockerfile + Nginx 反代配置；entrypoint 迁移重试/gunicorn/Celery 双角色；全栈一键 `up` |
| #33 索引核查与 Lighthouse | `explain_indexes` 管理命令（物理盘点 + ngram 声明 + EXPLAIN 硬断言）；nearby 两阶段空间查询改造；Lighthouse 双视口采样脚本与六组报告 |
| #34 运维与验收文档 | `docs/ops-runbook.md`、`scripts/demo_prod.sh` 一键演示、`scripts/smoke_prod.py` 只读冒烟、本文档 |

## 二、自动化质量门（2026-11-13 实测）

### 后端（dev 容器，真实 MySQL 8.4，禁 SQLite 替身）

```text
# python -m pytest apps/ -q
apps/common/tests/test_api_ai.py ............              [ 15%]
apps/common/tests/test_api_auth.py .......                 [ 23%]
apps/common/tests/test_api_profile.py ......              [ 31%]
apps/common/tests/test_api_public.py ...........          [ 44%]
apps/common/tests/test_api_teaching.py .........          [ 56%]
apps/common/tests/test_api_workspace.py ..........        [ 68%]
apps/common/tests/test_docx_import.py .....               [ 75%]
apps/common/tests/test_seed_demo.py ...                   [ 78%]
apps/geo/tests/test_region_matcher.py .......             [ 87%]
apps/common/tests/test_importer_units.py ........         [ 97%]
apps/common/tests/test_spatial_envelope.py ..             [100%]
======================== 80 passed in 90.56s ========================
```

本阶段新增 `test_spatial_envelope.py`（2 项）：纯函数锁定 MBR 信封恒为半径圆域超集的几何常量，并覆盖高纬/大半径的经纬度夹取。原 `test_nearby_uses_spatial_index` 契约（1..20 条、无 town 吸附点）改造后保持绿色。

### 前端（宿主 Node 22.18）

```text
npm run test     # Test Files 10 passed (10)，Tests 78 passed (78)，26.04s
npm run build    # vue-tsc -b 零错误 + Vite(rolldown) 构建成功，robots.txt 随 public/ 入 dist
```

### 端到端（prod 栈，双视口）

```text
npm run e2e:prod
# 39 passed (44.2s)，1 skipped（移动端专有分支的刻意跳过）
# 8 条链路：匿名浏览 → 地图三级下钻 → 详情 → 全文搜索 → 登录 → 投稿 →
#          教师批量审核 → 精选策展 → AI 引用卡 → 收藏/认领
```

## 三、prod 五服务栈认证

### 隔离性与一键起栈

```bash
docker compose -f deploy/docker-compose.prod.yml up -d --build
# 五容器 qilu-prod-{mysql,redis,backend,worker,frontend} 全部 healthy/running
# dev 三容器（qilu-*）全程不动，8010 健康检查持续 200
```

- 唯一宿主入口 8080；MySQL/Redis 仅 compose 内网可达，宿主 3307/6380 上的 dev 实例不受影响。
- backend 入口 `entrypoint.prod.sh`：migrate 重试循环（30×2s，吸收 MySQL 首启竞争）→ collectstatic → gunicorn（3 worker，60s 超时）；worker 角色同镜像切 `celery -A config.celery_app worker --concurrency=2`。
- 非 root 用户 `qilu(uid1000)` 运行；前端构建产物带内容 hash，Nginx `/assets/` 30 天 immutable，`/media/`、`/static/` 走共享卷只读直供。

### 种子链与基线（容器内按序，幂等可重跑）

```text
seed_regions   → 1 省 + 16 市 + 136 区县 + 别名 2
seed_taxonomy  → 7 分类 + 3 专题
import_docx    → 零静默丢失，报告 JSON 落 media/import_reports/
seed_entry_covers → 6 张 Seedream 条目级氛围封面（显式人工编目，标题+区划码双定位，sha256 去重，幂等可重跑）
seed_relations → 知识图谱 EntryRelation 规则边（七分类轮询 20 枢纽 / 25 对双向 50 边，同分类 similar、共享标签或同地市 related，get_or_create 幂等）
seed_demo      → 教师 2 / 学生 30 / 作品 36（可见 23）/ 事件 3412 / 快照 60 天
```

干净工厂态基线（`smoke_prod.py` 逐项断言）：**可见条目 166、可见作品 23、待审核 12、待评评论 5、学生 30、班级 3**。

### 持久化与 Celery

- `down` 后再 `up`（卷保留）数据完整；`down -v` 才清空，已实测两种路径。
- Celery 经 prod Redis 回流验证：`celery_ping.delay().get() → pong`，`run_smoke_cleanup.delay().get() → cleanup_smoke done`。
- Admin 走 Nginx `/admin/` 代理（含 `/admin` → `/admin/` 301），CSRF/sessionid Cookie 全链路通过；超级用户建后必须 `role='admin'`，否则学生计数变 31。
- SPA 深链 `/entries/1`、`/workspace/dashboard`、未知路由均 200（try_files 回退 index.html）；媒体卷真实 PNG 200，admin 静态 base.css 200。

## 四、索引 EXPLAIN 取证（`python manage.py explain_indexes`）

三阶段核查，结尾打印「全部硬断言通过（FULLTEXT ×2 / SPATIAL ×2 命中，索引盘点齐全）」，退出码 0。

1. **物理盘点**：information_schema 全量索引清单，8 张表预期索引缺失即硬失败，FULLTEXT/SPATIAL/BTREE 分类标注。
2. **ngram parser 声明**：`SHOW CREATE TABLE` 回显为 `/*!50100 WITH PARSER \`ngram\` */`（版本注释+反引号），归一化后断言；两表均 PASS。
3. **EXPLAIN 探针**：
   - FULLTEXT ×2：真实 ORM 路径出现 `Full-text index search on entries using ft_entry_ngram` / `on ai_messages using ft_aimsg_ngram`。
   - SPATIAL ×2：两段取证——生产谓词下索引进入 `possible_keys`（小表优化器合法选全扫/BTREE），`FORCE INDEX` 实证 `type=range` 命中 `idx_entry_location_point` / `idx_region_center_point`。
   - 8 项复合 BTREE 软核查留档优化器真实选择（小表全扫只记录不判失败）。

### 关键发现与 nearby 两阶段改造

MySQL 8.4 中 `ST_Distance_Sphere(col, pt) < r` 谓词**无法使用 SPATIAL 索引**，只作后置过滤（旧计划走 idx_entry_cat_status 或全表扫）；且 `ST_MakeEnvelope` 不支持地理 SRS（ERROR 3618）。改造方案（`apps/entries/api.py`）：

```text
MBRContains(ST_GeomFromText('POLYGON(外接矩形)',4326,'axis-order=long-lat'), location_point)  -- 粗筛，空间索引入候选
AND ST_Distance_Sphere(location_point, 查询点) < radius                                          -- 精筛，圆域精确
```

- 外接矩形由 `_envelope_wkt` 按保守弧长常量（×1.002 余量）生成，**恒为圆域超集**，粗筛只多不漏；几何安全性有单测锁定。
- 等价性实证：6 组坐标/半径（含空结果与截断 limit）逐行比对 + 4 组无 limit 全量集合比对，`missing=[] extra=[]`，排序与 distance 完全一致。
- 前端契约（`test_nearby_uses_spatial_index`：1..20 条、无 town）与 39 项 E2E 全部保持绿色。

## 五、Lighthouse 双视口采样（`npm run lighthouse`）

三页面（首页/文化地图/条目详情）× 两视口（1440×900 / 390×844），复用 Playwright 安装的 Chromium，报告落 `frontend/lighthouse-report/`（summary.md + 6 份完整 JSON，目录已 gitignore）。

首轮采样暴露三个真实缺陷，均已修复并复测：

| 缺陷 | 根因 | 修复 |
|---|---|---|
| robots-txt 全页面 0 分 | 无 robots.txt，请求被 SPA 回退成 HTML | 新增 `public/robots.txt`，Nginx 直供 text/plain |
| 详情页控制台 404 | 无评语条目也无条件请求 `/review`（设计上 404） | 详情 schema 增 `hasReview` 布尔位，前端仅 true 时请求；404 端点契约与既有测试不变 |
| 详情页 CLS 0.635/0.555 | LoadingBlock 仅约 230px，数据到达后页脚大幅位移 | LoadingBlock 增 `minHeight` 占位，详情页用 72vh 骨架 |

修复后复测（2026-11-13 14:17 UTC）：

| 页面 | 视口 | Performance | A11y | Best Practices | SEO | CLS |
|---|---|---|---|---|---|---|
| 首页 | desktop | 91 | 88 | 100 | 100 | 0.177 |
| 首页 | mobile | 81 | 87 | 100 | 100 | 0 |
| 文化地图 | desktop | 96 | 91 | 100 | 100 | 0.1 |
| 文化地图 | mobile | 84 | 91 | 100 | 100 | 0.035 |
| 条目详情 | desktop | **76 → 95** | 95 | **96 → 100** | **91 → 100** | **0.635 → 0.117** |
| 条目详情 | mobile | **62 → 83** | 94 | **96 → 100** | **91 → 100** | **0.555 → 0** |

六组性能全部 ≥81，BP/SEO 全 100，`errors-in-console` 清零。采样定位为证据而非硬门禁，本机模拟节流（4× CPU、慢网）下移动侧 LCP 3.5–4.0s 属预期，留待二期公网部署配合 CDN/图片管线优化。

### 已知遗留（记录不阻断验收）

- 水墨配色的浅色文字对比度、标题层级顺序、移动端触控目标尺寸（a11y 87–95 区间的扣分项）：涉及设计系统全局视觉，与「神似 90%+」验收联动，列入二期专项，不在临验收期改动。
- `unused-javascript`：ECharts/Element Plus 按需后仍有框架基线成本，二期按路由级预算细化拆分。
- bf-cache 报告 `Not actionable`（Lighthouse 自身标记不可行动）。

## 六、一键演示与只读冒烟

```bash
./scripts/demo_prod.sh up      # 构建起栈 → 健康等待 → 20 项只读冒烟 → 打印入口/账号
./scripts/demo_prod.sh smoke   # 巡检：健康/基线/ngram/nearby/robots/SPA 深链/JWT 角色矩阵/工作台基线
./scripts/demo_prod.sh reset   # E2E 或冒烟产生落库数据后，一键恢复 166/23/12/5/30/3
```

`smoke_prod.py` 全程只读 + 登录，不写库，可任意重复执行；退出码非零即巡检失败。E2E 残留（投稿经审核链路发布后会抬高可见条目数）由 `reset` 的 cleanup_smoke + seed_demo 清退，docx 真实数据不受影响。

## 七、M2 验收对照与二期边界

| M2 验收标准（策划口径） | 结论 |
|---|---|
| 一条命令起全栈 | ✅ `demo_prod.sh up` / compose up，五服务 healthy |
| E2E 主链路全绿 | ✅ 39 passed + 1 skip，双视口各跑一遍 |
| 测试体系 | ✅ 后端 80 pytest（真实 MySQL）+ 前端 78 vitest + vue-tsc 零错误 |
| 数据可重建可复位 | ✅ 种子链幂等，reset 恢复基线，卷持久化实测 |
| 性能与索引有据 | ✅ EXPLAIN 硬断言全过 + Lighthouse 六组 ≥80 留档 |
| 运维可交接 | ✅ ops-runbook 含备份恢复、10 条踩坑、症状速查 |

二期明确不做（本期零实现、仅预留）：真实 LLM 接入（切 env 即可）、公网部署/ICP 备案、卫星视图、GCJ-02 转换、以图搜图、Qdrant 向量库、MinIO/S3、小程序、数字人。

## 附录：从零复现命令

```bash
# 1. 起栈（仓库根目录）
docker compose -f deploy/docker-compose.prod.yml up -d --build

# 2. 全新库种子链（已初始化过的库跳过；幂等可重跑）
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_regions
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_taxonomy
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py import_docx --dir /srv/source_docs
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_entry_covers
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_relations
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py seed_demo

# 3. 三道质量门
MSYS_NO_PATHCONV=1 docker exec qilu-prod-backend python manage.py explain_indexes
python scripts/smoke_prod.py
cd frontend && npm run e2e:prod && npm run lighthouse

# 4. 复位与停栈
./scripts/demo_prod.sh reset
./scripts/demo_prod.sh down
```
