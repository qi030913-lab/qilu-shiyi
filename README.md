# 齐鲁拾遗 · 齐鲁乡土活态文化数字中枢

"人工智能 + 在地化 + 共建式"的齐鲁文化条目共建平台。当前处于 **阶段 0：工程初始化**。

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
2. **Docker Desktop**（本机尚未安装，需手动）：
   - Windows 11 下载安装 Docker Desktop，安装时勾选 **WSL 2** 后端；
   - 启动后在终端执行 `docker compose version` 确认可用。
   - 宿主 Python 为 3.14，不直接跑后端；Django 统一在容器内的 Python 3.12 运行。
3. 复制环境变量：`cp .env.example .env`（开发默认值可直接用）

## 启动步骤

```bash
# 1. 基础设施 + 后端（MySQL / Redis / MinIO / Django runserver）
cd deploy
docker compose -f docker-compose.dev.yml up -d --build

# 2. 健康检查
curl http://localhost:8010/api/v1/health     # => {"status":"ok",...}
#    接口文档：http://localhost:8010/api/v1/docs

# 3. 前端（另开终端，宿主 Node）
cd ../frontend
npm install
npm run dev                                  # http://localhost:5173
```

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
- MySQL ngram 分词参数在 `deploy/my.cnf`（token_size=2），全文索引由阶段 4 的 RunSQL migration 创建
- AI 一期为 mock；`.env` 中填入 OpenAI 兼容网关的 `LLM_BASE_URL / LLM_API_KEY` 后切真实模型，业务代码不变
- 坐标统一 WGS-84 入库，二期接 GCJ-02 真实地图时在前端 `utils/coord.ts` 转换

## 阶段进度

- [x] 阶段 0 脚手架与容器联调验收（MySQL/Redis/backend 三容器健康，API 200，迁移成功）
- [ ] 阶段 1 国风设计系统
- [ ] 阶段 2 水墨地图 InkMap 攻坚（最高风险）
- [ ] 阶段 3 前台高保真 Demo（M1）
- [ ] 阶段 4–7 数据层 / API / 工作台 / 测试验收（M2）
