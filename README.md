# 齐鲁拾遗 · 齐鲁乡土活态文化数字中枢

"人工智能 + 在地化 + 共建式"的齐鲁文化条目共建平台。**原生运行（无 Docker）**：本机 MySQL + Redis + Python venv 直跑 Django，Vite 起前端。

- 原型：`步履中国参考页面/`（PC 6 屏 + 移动 7 屏）
- 内容素材：`齐鲁拾遗/*.docx`（约 160 个结构化条目、121 个媒体文件）
- 高保真静态还原：`高度还原前端界面/`（8 屏纯静态，双击 index.html 可开，独立交付线）

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | Vue 3.5 + TypeScript + Vite + Pinia + Vue Router + ECharts 6 + Element Plus（仅教师工作台/控制台） |
| 后端 | Django 5.2 LTS + Django Ninja + Celery（本机 Python 3.12 venv） |
| 数据 | 本机 MySQL 8.0+（utf8mb4 + ngram 全文 + POINT 空间字段）+ 本机 Redis |
| 存储 | Django 本地文件存储（`backend/media/`）；MinIO/S3 为二期公网部署预留 |
| 地图 | 阿里云 DataV GeoJSON + ECharts 五层水墨风格 |

## 目录结构

```
.
├── geo/               # DataV GeoJSON 边界与质心种子
├── scripts/           # fetch_geo.py、smoke_stack.py 等工具
├── backend/           # Django 项目（config/ 配置，apps/ 业务应用，.venv/ 虚拟环境）
├── frontend/          # Vite + Vue3 工程
├── docs/              # 运维手册、各阶段走查清单
├── 步履中国参考页面/    # 原型图
├── 高度还原前端界面/    # 8 屏纯静态高保真还原（独立交付线）
└── 齐鲁拾遗/           # docx 素材与策划方案
```

## 环境准备

1. **Python 3.12**（Django 5.2 不支持宿主的 3.14）：`py install 3.12`
2. **Node.js 20+**（项目验证版本 22.18.0，nvm 管理；勿为本项目切换全局 nvm 版本，按需在命令内前置 PATH）
3. **本机 MySQL 8.0+**（服务常驻，ngram_token_size 默认 2 即满足；需 root 或等价建库权限）；首次需灌时区表：`MYSQL_PWD=<密码> bash scripts/load_mysql_tz.sh` 后重启 MySQL 服务（Django 日期聚合依赖，详见运维手册）
4. **本机 Redis**（服务常驻，无密码或按实际配 REDIS_URL）
5. 复制环境变量：`cp .env.example backend/.env`，填入本机 MySQL 密码（`.env` 不入库）

## 启动步骤

```bash
# 1. 建库（仅首次；MySQL 8.0 客户端）
mysql -uroot -p -e "CREATE DATABASE IF NOT EXISTS qilu_shiyi CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"

# 2. 后端虚拟环境与依赖（仅首次）
cd backend
py -3.12 -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements-dev.txt

# 3. 迁移 + 种子链（仅首次；幂等可重跑）
.venv/Scripts/python.exe manage.py migrate
.venv/Scripts/python.exe manage.py seed_regions        # 1 省 + 16 市 + 136 区县 + 默认城市地标图标
.venv/Scripts/python.exe manage.py seed_taxonomy       # 7 分类 + 3 专题
.venv/Scripts/python.exe manage.py import_docx         # 166 真实条目（素材目录默认 ../齐鲁拾遗）
.venv/Scripts/python.exe manage.py seed_entry_covers   # Seedream 条目封面
.venv/Scripts/python.exe manage.py seed_relations      # 知识图谱规则边
.venv/Scripts/python.exe manage.py seed_demo           # 师生/作品/事件/快照

# 4. 起后端（Windows 控制台务必带 UTF-8，否则管理命令输出可能 GBK 报错）
PYTHONIOENCODING=utf-8 .venv/Scripts/python.exe manage.py runserver 127.0.0.1:8010

# 5. 前端（另开终端）
cd ../frontend
npm install
npm run dev                                  # http://localhost:5173，/api 与 /media 代理到 8010
```

健康检查：`curl http://localhost:8010/api/v1/health`；接口文档：`http://localhost:8010/api/v1/docs`。
只读冒烟：`python scripts/smoke_stack.py`（API 打 8010，静态/SPA 打 5173，Vite 未起时自动跳过该组）。

### 端口约定

| 服务 | 端口 | 说明 |
|---|---|---|
| Django runserver | **8010** | API / Admin / docs（保持 8010 以零改动复用 Vite 代理） |
| Vite dev | **5173** | 前端入口，被占用时自动顺延 |
| MySQL | **3306** | 本机服务 |
| Redis | **6379** | 本机服务 |

### Celery（可选，异步任务一期仅 2 个）

```bash
cd backend
PYTHONIOENCODING=utf-8 .venv/Scripts/celery.exe -A config.celery_app worker --pool=solo --loglevel=INFO
# Windows 必须 --pool=solo（prefork 不支持）
```

## 地图边界数据

省级边界已随仓库提供（`geo/370000_full.json`，含 16 市）。补齐地市/区县明细：

```bash
python scripts/fetch_geo.py                # 16 地市 full 边界 + centroids.json 质心种子
python scripts/fetch_geo.py --districts    # 再加区县级（体积较大，按需）
```

前端通过 Vite `public/geo/` 目录消费同名文件，ECharts `registerMap` 按需加载。

## 开发约定

- 前端 mock 开关：`frontend/.env.development` 中 `VITE_USE_MOCK`，当前 `false`（走真实 Django 接口）；临时回归 mock 演示改 `true`
- 后端设置分环境：`config.settings.dev` / `config.settings.prod`；`backend/.env` 由 `base.py` 在配置求值前统一加载，真实环境变量优先
- MySQL ngram 分词 token_size=2 为本机服务默认值；全文/空间索引由 `entries/0002_fulltext_spatial` RunSQL migration 创建，`manage.py explain_indexes` 做 EXPLAIN 硬断言
- 前端分层：`src/api`（axios + mock/real 统一 client）→ `src/mocks`（路由式 mock 处理器）→ `src/stores`（Pinia）→ 视图
- AI 一期为 mock；`backend/.env` 填入 OpenAI 兼容网关的 `LLM_BASE_URL / LLM_API_KEY` 后切真实模型，业务代码不变
- 坐标统一 WGS-84 入库，二期接 GCJ-02 真实地图时在前端 `utils/coord.ts` 转换
- Windows 原生运行三坑：① 管理命令输出含 Unicode 符号需 `PYTHONIOENCODING=utf-8`；② 全局 Node 可能是旧版（nvm），本项目命令内前置 22.18.0 的 PATH；③ Celery 用 `--pool=solo`

## 阶段进度

- [x] 阶段 0 脚手架与数据库联调验收（MySQL/Redis/后端健康，API 200，迁移成功）
- [x] 阶段 1 国风设计系统（token/13 Ink 组件/布局壳/5 store/mock 双适配器）
- [x] 阶段 2 水墨地图 InkMap 攻坚（16 市 GeoJSON、五级视觉、省→市→区三级下钻）
- [x] 阶段 3 前台高保真 Demo（13 屏双视口无死链）
- [x] 阶段 4 数据层、Admin 与 docx 导入（41 表、ngram FULLTEXT/SPATIAL 索引、166 真实条目零静默丢失）
- [x] 阶段 5 Ninja API 与前后端联调（JWT 角色矩阵、ngram 检索、空间 nearby）
- [x] 阶段 6 工作台/投稿/AI 后端（审核闭环、教学看板、AI mock 服务化 + SSE）
- [x] 阶段 7 测试与 M2 验收（后端 pytest / 前端 vitest / E2E 双视口；索引 EXPLAIN 硬断言 + Lighthouse 采样）
- [x] 管理控制台 C1–C5（用户审计/内容治理/词表展览/公告/AI 内容/分类入口运营/地图组件运营/首页背景/站点装修，E2E 链路 9）
- [x] 视觉审计 Wave A/B/C（精选空态/移动溢出/毛笔字体离线子集/水墨质感增强）
- [x] 去 Docker 化（本机 MySQL/Redis/venv 原生运行，种子链与全部质量门原生复验）
- [ ] 二期：真实 LLM 闭环、Qdrant 向量检索/以图搜图、小程序端、公网上线（见 `docs/ops-runbook.md` 衔接清单）

各阶段走查清单见 `docs/walkthrough-phase*.md`（历史验收记录，其中 Docker 口径为当时形态）；现行运维口径以 `docs/ops-runbook.md` 为准。