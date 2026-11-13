# 齐鲁拾遗 · 齐鲁乡土活态文化数字中枢

"人工智能 + 在地化 + 共建式"的齐鲁文化条目共建平台。当前处于 **阶段 2 启动前：阶段 0/1 已验收**（设计系统、布局壳、mock 数据通道就绪）。

- 原型：`步履中国参考页面/`（PC 6 屏 + 移动 7 屏）
- 内容素材：`齐鲁拾遗/*.docx`（约 160 个结构化条目、121 个媒体文件）
- 实施计划：`C:\Users\admin\.claude\plans\effervescent-baking-flask.md`

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | Vue 3.5 + TypeScript + Vite + Pinia + Vue Router + ECharts 6 + Element Plus（仅教师工作台） |
| 后端 | Django 5.2 LTS + Django Ninja + Celery（容器内 Python 3.12） |
| 数据 | MySQL 8.4（utf8mb4 + ngram 全文 + POINT 空间字段）+ Redis 7 |
| 存储 | MVP 用 Django 本地文件存储；MinIO/S3 推迟到公网部署期（网络受限无法拉取镜像） |
| 地图 | 阿里云 DataV GeoJSON + ECharts 五层水墨风格 |
| 部署 | Docker Compose 单机 |

## 目录结构

```
.
├── deploy/            # docker-compose.dev.yml、my.cnf（阶段 7 补 prod）
├── geo/               # DataV GeoJSON 边界与质心种子
├── scripts/           # fetch_geo.py 等一次性工具
├── backend/           # Django 项目（config/ 配置，apps/ 业务应用）
├── frontend/          # Vite + Vue3 工程
├── docs/              # 走查清单、运维手册（后续补充）
├── 步履中国参考页面/    # 原型图
└── 齐鲁拾遗/           # docx 素材与策划方案
```

## 环境准备

1. **Node.js 20+**（已验证 Node 22.18 / npm 10.9）
2. **Docker Desktop（已安装）**：WSL 2 后端，`docker compose version` 可用；三容器均配置 `restart: unless-stopped`
   - 宿主 Python 为 3.14，不直接跑后端；Django 统一在容器内的 Python 3.12 运行。
3. 复制环境变量：`cp .env.example .env`（开发默认值可直接用；`.env` 不入库）

## 启动步骤

```bash
# 1. 基础设施 + 后端（MySQL / Redis / Django runserver）
cd deploy
docker compose -f docker-compose.dev.yml up -d --build

# 2. 健康检查
curl http://localhost:8010/api/v1/health     # => {"status":"ok",...}
#    接口文档：http://localhost:8010/api/v1/docs

# 3. 前端（另开终端，宿主 Node）
cd ../frontend
npm install
npm run dev                                  # http://localhost:5173（被占用时 Vite 自动顺延，实测为 5174）
```

前端验收页：`/styleguide`（设计 token、全部 Ink 组件、mock 数据通道检测）；首页已接通 mock 条目数据。

### 端口映射（本机 3306/6379/8000 已被占用，容器整体偏移）

| 服务 | 宿主端口 | 容器端口 | 用途 |
|---|---|---|---|
| backend (Django) | **8010** | 8000 | API / Admin / docs |
| MySQL 8.4 | **3307** | 3306 | 宿主工具连库（root/root，库 qilu_shiyi） |
| Redis 7 | **6380** | 6379 | 宿主调试 |

容器之间仍用服务名 + 容器端口互连（如 `mysql:3306`），不受偏移影响。

## 地图边界数据

省级边界已随仓库提供（`geo/370000_full.json`，含 16 市）。补齐地市/区县明细：

```bash
python scripts/fetch_geo.py                # 16 地市 full 边界 + centroids.json 质心种子
python scripts/fetch_geo.py --districts    # 再加区县级（体积较大，按需）
```

前端通过 Vite `public/geo/` 目录消费同名文件，ECharts `registerMap` 按需加载。

## 开发约定

- 前端 mock 开关：`frontend/.env.development` 中 `VITE_USE_MOCK=true`；阶段 5 联调时切 `false`
- 后端设置分环境：`config.settings.dev` / `config.settings.prod`
- MySQL ngram 分词参数（token_size=2）写在 compose 的 mysql `command:` 中；Windows 挂载 my.cnf 会因 777 权限被 mysqld 忽略，`deploy/my.cnf` 仅作参考留档；全文索引由阶段 4 的 RunSQL migration 创建
- 前端分层：`src/api`（axios + mock/real 统一 client）→ `src/mocks`（路由式 mock 处理器 + 演示数据集）→ `src/stores`（Pinia：auth/entry/map/ai/common）→ 视图；切真实接口只需改 `VITE_USE_MOCK`
- AI 一期为 mock；`.env` 中填入 OpenAI 兼容网关的 `LLM_BASE_URL / LLM_API_KEY` 后切真实模型，业务代码不变
- 坐标统一 WGS-84 入库，二期接 GCJ-02 真实地图时在前端 `utils/coord.ts` 转换

## 阶段进度

- [x] 阶段 0 脚手架与容器联调验收（MySQL/Redis/backend 三容器健康，API 200，迁移成功）
- [x] 阶段 1 国风设计系统（token/12 Ink 组件/布局壳/5 store/mock 双适配器，`npm run build` strict 全绿）
- [x] 阶段 2 水墨地图 InkMap 攻坚（16 市 GeoJSON、五级视觉、省→市→区三级下钻、Vitest 22 例全绿；走查清单见 `docs/walkthrough-phase2-map.md`，待人工视觉验收）
- [x] 阶段 3 前台高保真 Demo（M1：13 屏双视口无死链，走查见 `docs/walkthrough-phase3-m1.md`）
- [x] 阶段 4 数据层、Admin 与 docx 导入（36 表、ngram FULLTEXT/SPATIAL 索引、166 真实条目零静默丢失；`docs/walkthrough-phase4.md`）
- [x] 阶段 5 Ninja API 与前后端联调（JWT 角色矩阵、ngram 检索、空间 nearby；`docs/walkthrough-phase5.md`）
- [x] 阶段 6 工作台/投稿/AI 后端（审核闭环、教学看板 7 图、AI mock 服务化；`docs/walkthrough-phase6.md`）
- [x] 阶段 7 测试、容器化部署与 M2 验收（后端 80 pytest / 前端 78 vitest / E2E 39+1 双视口；prod 五服务栈仅露 8080；EXPLAIN 索引硬断言 + Lighthouse 六组采样；运维手册 `docs/ops-runbook.md`、验收走查 `docs/walkthrough-phase7.md`、一键演示 `scripts/demo_prod.sh`）
