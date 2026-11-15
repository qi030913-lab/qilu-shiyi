# 阶段 6 工作台 / 投稿 / 个人中心 / AI 后端走查清单

验收口径：**学生投稿 → 教师审核（通过/驳回/退回/批量）→ 发布/精选全闭环落库可验；教学看板 7 图真实聚合；教师工作台 8 个页面在独立布局内双视口可用；mock 通道与 Ninja 端点状态机/错误码 1:1 同构；冒烟数据零残留、演示工厂可重复重建**。本阶段不引入任何真实 LLM Key、不产生真实 AI 调用，不做公网部署。

## 〇、环境与硬约束（沿用全期）

| 容器 / 服务 | 宿主端口 → 容器端口 | 本阶段关注点 |
|---|---|---|
| qilu-mysql | **3307** → 3306 | 审核状态机、快照聚合、ngram 检索 |
| qilu-redis | **6380** → 6379 | 缓存预留，本阶段无强依赖 |
| qilu-backend | **8010** → 8000 | runserver autoreload，bind mount 实时生效 |
| 前端 Vite | **5173** | `/api` 与 `/media` 双代理到 8010 |

- Git Bash 下对容器传绝对路径必须加 **`MSYS_NO_PATHCONV=1`**；中文 query 一律 `curl -G --data-urlencode` 或 Python `urllib.parse.quote`，不手拼 `%XX`。
- `.env` 不入库；AI 维持关键词匹配模拟回复 + OpenAI 兼容形状（含 SSE 占位），切真实 Key 是二期动作。
- 坐标 WGS-84（GCJ-02 转换预留）；无地图 Key、无卫星视图、无公网/备案；MinIO 保持移除，文件走 Django FileSystemStorage（`storage.py`）。
- 演示账号：教师 `demo_teacher_1` / `demo_teacher_2`，学生 `demo_student_01..30`，统一口令 `demo123456`。

## 一、交付物地图（任务 #22–#30）

| 子任务 | 交付 |
|---|---|
| #22 审核闭环后端 | ReviewTask 多态队列（entry/work）、approve/reject/changes、batch-approve、条目/作品精选状态机、认领审批、评论审核，全部落 ReviewLog 审计并写站内通知 |
| #23 教学看板 7 图 | `/workspace/dashboard/*` 6 个图表端点 + 需关注名单（watchlist），基于 activity_snapshots 与真实 learning_events 聚合 |
| #24 个人中心/通知 | me/favorites、我的投稿/认领、通知列表/单读/全读，前端 AccountView 接真实数据 |
| #25 AI 服务化 | 会话与消息持久化、OpenAI 兼容服务层（mock provider 占位）、SSE 路径预留 |
| #28 工作台骨架 | Element Plus 按需接入（unplugin 双插件）、WorkspaceLayout 独立布局、整树 `requiresTeacher` 守卫 |
| #29 mock 工作台层 | 26 条 workspace mock 路由 + 可变数据池，状态机/错误码与后端同构，17 条专属单测 |
| #30 八页面 | dashboard / curation / teaching-data / classes / works / entries / lesson-resources / messages |

## 二、自动化质量门（2026-11-13 实测）

### 后端（容器内，真实 MySQL 测试库，禁 SQLite 替身）

```text
# ruff check .
All checks passed!

# pytest --tb=short -q
apps/common/tests/test_api_ai.py ............              [ 15%]
apps/common/tests/test_api_auth.py .......                 [ 24%]
apps/common/tests/test_api_profile.py ......              [ 32%]
apps/common/tests/test_api_public.py ...........          [ 46%]
apps/common/tests/test_api_teaching.py .........          [ 57%]
apps/common/tests/test_api_workspace.py ..........        [ 70%]
apps/common/tests/test_docx_import.py .....               [ 76%]
apps/common/tests/test_seed_demo.py ...                   [ 80%]
apps/geo/tests/test_region_matcher.py .......             [ 89%]
apps/common/tests/test_importer_units.py ........         [100%]
======================== 78 passed in 98.36s ========================
```

### 前端（宿主 Node 22）

```text
npx vue-tsc -b        # 零错误（含 .vue 模板严格检查）
npx vitest run        # Test Files 10 passed (10)，Tests 78 passed (78)
npm run build         # ✓ built，工作台 8 页各自独立懒加载 chunk
```

10 个 spec：mock 通道 4 个（ai/handlers/profile/workspace）、路由守卫 1 个（workspace-guard）、stores 2 个（ai/map）、工具 2 个（citation/format）、InkMap 组合式函数 1 个。生产构建仅保留既有的单一 vendor chunk >500 kB 提示（506.80 kB / gzip 172.50 kB，geoLoader GeoJSON 分包策略不变），无新增告警。

### 视图层测试口径（刻意为之，非缺口）

8 个工作台页面不设组件挂载测试：页面是「API 层 + Element Plus 组件」的薄编排，业务规则全部沉在 mock 处理器与 Ninja 视图里并已被 78+78 条单测锁定；真正的页面级交互断言（点击/抽屉/分页/双视口）交给阶段 7 的 Playwright 8 链路，避免在无浏览器环境伪造组件行为。

## 三、接口总览：26 条 workspace 路由（Swagger 可验）

OpenAPI：`http://localhost:8010/api/v1/openapi.json`，Swagger UI：`/api/v1/docs`。

### 审核与策展（apps/workspace/api.py，15 条）

| 方法 | 路径 | 要点 |
|---|---|---|
| GET | `/workspace/summary` | 待办与规模摘要，教师/管理员专属 |
| GET | `/workspace/review/tasks` | 分页 + targetType/status 筛选，列表项不带 logs |
| GET | `/workspace/review/tasks/{id}` | 详情含 ReviewLog 时间线 |
| POST | `/workspace/review/tasks/{id}/approve` | 通过：entry → published、work → published |
| POST | `/workspace/review/tasks/{id}/reject` | 驳回：reason 空白 → 422 `reject_reason_required` |
| POST | `/workspace/review/tasks/{id}/changes` | 退回修改：条目保持 pending，可二次通过；空白原因 → 422 |
| POST | `/workspace/review/batch-approve` | 返回 `{processed, skipped}`，已处理/失效 id 进 skipped |
| POST | `/workspace/entries/{id}/feature?featured=true|false` | published↔featured 互斥状态机，非法跃迁 409 |
| POST | `/workspace/works/{id}/feature` | 同上，作用于作品 |
| GET/POST | `/workspace/claims`、`/claims/{id}/approve|reject` | 续写认领审批 |
| GET/POST | `/workspace/comments`、`/comments/{id}/approve|hide` | 默认仅待审核，`status=all` 直通；重复状态变更 409 |

统一错误码（mock 逐字镜像）：`review_task_not_found`(404)、`review_already_handled`(409)、`reject_reason_required`/`changes_reason_required`(422)、`entry_not_featureable`/`entry_not_featured`(409)、`claim_already_handled`(409)、`comment_status_redundant`(409) 等。

### 教学看板与班级（apps/workspace/teaching.py，11 条）

| 端点 | 图表/数据 |
|---|---|
| GET `/workspace/dashboard/usage` | 30 天使用曲线（活跃/浏览/提问/搜索 4 序列，日快照） |
| GET `/workspace/dashboard/word-cloud` | 提问词云（快照词频 + 真实 ask 事件合并） |
| GET `/workspace/dashboard/difficult` | 高频难点 TOP5 |
| GET `/workspace/dashboard/submit-types` | 提交行为环图（5 类作品） |
| GET `/workspace/dashboard/quality` | 质量分布柱图（优秀/良好/合格/待提升） |
| GET `/workspace/dashboard/learning-profile?studentId=` | 单生学习画像环图，分量占比之和恒为 100 |
| GET/POST `/workspace/watchlist`、POST `/watchlist/{id}/resolve` | 需关注名单：未解除优先排序，level 非法 422、重复 409 |
| GET `/workspace/classes`、`/classes/{id}/students` | 带班卡片与学生明细 |

## 四、端到端冒烟：投稿 → 审核 → 发布/精选（22/22 PASS）

脚本 `scripts/smoke_phase6_review.py`（stdlib urllib，经 Vite 代理 5173 打真实后端），2026-11-13 实测全绿：

```text
[PASS] anon summary 401            [PASS] student summary 403
[PASS] teacher summary 200  {'pendingReviews':12,'pendingClaims':0,'pendingComments':5,
                             'students':30,'classes':3,'visibleEntries':166,'visibleWorks':23}
[PASS] approve entry task          [PASS] entry visible after approve
[PASS] duplicate approve 409       [PASS] feature on / feature off
[PASS] reject needs reason (422)   [PASS] reject entry task / rejected entry hidden (404)
[PASS] changes requested / entry still pending / re-approve after changes
[PASS] batch approve {'processed':2,'skipped':[999999]}
[PASS] work approve / work listed publicly
[PASS] student claim pending / claim approve / student sees approved claim
[PASS] comment approve recount (0,1) / comment hide recount (0,0)
共 22 项，失败 0 项
```

### 清场与基线复位（可重复执行的核心保证）

```text
# python manage.py cleanup_smoke
冒烟清场完成：条目 5、审核单 5（日志 6）、认领 1、通知 11、审计 12
# python manage.py seed_demo
已清退上一轮合成数据
演示数据就绪：教师 2、学生 30、作品 36、行为事件 3412、快照 60 天
```

复位后复测 `/workspace/summary` 与冒烟前逐项一致（166 条目 / 23 可见作品 / 12 待审 / 5 待评），`keyword=冒烟` 检索命中 **0**；docx 导入的真实条目在清场口径之外，永不被触碰。

## 五、八页面双视口人工走查（1440×900 / 390×844）

守卫：`teacherGuard`（router/index.ts）——无令牌跳登录并带 `redirect`；学生访问回首页；刷新后先拉 `/users/me` 恢复角色。Element Plus 主题变量作用域限定在 `.workspace-layout`，前台水墨视图保持零 EP 样式污染。教师登录后从账号菜单进入，左侧导航 8 项，待办角标取自 `/workspace/summary`。

| # | 路由 | 走查要点 | 390px 移动口径 |
|---|---|---|---|
| 1 | `/workspace/dashboard` | 7 张统计卡可点击跳转；待办 TOP5 表格；14 天双 Y 轴使用曲线 | 统计卡纵向堆叠，图表全宽 |
| 2 | `/workspace/curation` | 三 Tab（审核/认领/评论）懒加载；类型/状态筛选+分页；多选批量通过（仅待办行可选）；通过/驳回/退回弹窗（空白原因拦截）；抽屉看审核日志时间线 | 表格横向滚动，抽屉全幅 |
| 3 | `/workspace/teaching-data` | 7 视图齐：4 序列曲线、标签云（CSS 字号映射，无 wordcloud 依赖）、TOP5 横条、提交环图、质量柱（渐变）、画像环图（班→生级联）、关注名单+新增/解除 | 图表网格降单列，弹窗全幅 |
| 4 | `/workspace/classes` | 3 张班级卡；抽屉学生明细（事件数/作品数）；「画像」带 `?classId=&studentId=` 深链跳转教学数据 | 卡片单列，抽屉全幅 |
| 5 | `/workspace/works` | 类型单选 + 仅看精选 + 关键词 computed 过滤；精选开关乐观更新、失败自动回滚；封面 SVG 占位 | 工具栏换行，表格横滚 |
| 6 | `/workspace/entries` | 服务端状态/关键词检索；精选开关仅 published/featured 可点（禁用态 tooltip 解释，草稿/待审走审核中心）；开关联动状态机 optimistic + rollback | 同上 |
| 7 | `/workspace/lesson-resources` | 「敬请期待」占位 + 4 张二期能力卡（教案模板/研学路线包/条目素材包/课程关联）。Course 模型与端点均未建，**不造假数据、不造假按钮** | 卡片单列 |
| 8 | `/workspace/messages` | 一次拉百条客户端筛选/分页；全部/未读切换；未读朱砂底色 + 红点；单读、全部已读、点击站内 `link` 跳转 | 表格横滚，操作按钮保留 |

自动化侧证：8 个 SFC 在 mock 模式（5179）与真实后端模式（5173）两台 dev server 上经 Vite transform 端点全部 HTTP 200、零 Transform failed；生产构建各自产出独立 chunk（Curation 38.69 kB、TeachingData 47.07 kB 等），不进首屏包。

## 六、mock 通道与契约同构

- 开关：`.env.development` 的 `VITE_USE_MOCK`（`true` 走本地处理器，`false` 走 Ninja）；页面只调 `src/api/*`，切开关无需改页面。
- 规模：mock 全量 65 条 `mockRoute`，其中 workspace 26 条与后端逐路径对齐；可变数据池集中在 `mocks/data/workspace.ts`，17 条专属测试覆盖状态机全部分支与错误码。
- mock 演示规模为后端真实库的缩小切片（15 学生 / 14 可见条目 / 12 作品 vs 真实 30 / 166 / 23），用于无后端独立演示，数字差异是刻意设计。
- **本阶段修正的一处契约偏差**：mock `/entries` 曾为工作台预留 `draft/pending/rejected` 精确筛选，但后端 `list_entries` 的 queryset 起点就是 `_visible_queryset()`——公开端点任何 status 取值都拿不到非可见条目（非可见条目只存在于审核队列）。mock 已改为与后端同构的 if/elif/else 回落，并新增同构回归测试；条目管理页下拉同步收窄为「已发布/精选」两个可达子集，清空即全部可见条目，文案保留「草稿与待审核请先走审核流」指引。

## 七、已知边界与二期衔接（非缺陷）

1. 备课资源页为诚实占位：Course 模型二期再建，不提前造端点。
2. AI 仍为 mock provider：服务层已按 OpenAI 兼容形状预留（含 SSE 占位路径），二期仅换 env 与 provider，不动页面。
3. 页面级交互 E2E（含双视口截图级走查）归属阶段 7 Playwright 8 链路；本阶段以 transform 冒烟 + 单测 + 22 项 API 冒烟三重保证。
4. 知识图谱 20 节点/关系 50 节点上限、卫星视图、以图搜图、公网部署/备案、小程序维持二期，不排期。
   > 后续更新（2026-11-15）：规则版知识图谱已由 `seed_relations` 落地（20 枢纽 / 50 双向边，
   > 见 walkthrough-phase7 种子链）；卫星视图、以图搜图仍留二期。

## 附录：一键复现命令

```bash
# 后端门禁（容器内）
MSYS_NO_PATHCONV=1 docker exec qilu-backend ruff check .
MSYS_NO_PATHCONV=1 docker exec qilu-backend pytest --tb=short -q

# 前端门禁
cd frontend && npx vue-tsc -b && npx vitest run && npm run build

# 端到端冒烟 + 复位（需 5173 dev server 在线）
python scripts/smoke_phase6_review.py
MSYS_NO_PATHCONV=1 docker exec qilu-backend python manage.py cleanup_smoke
MSYS_NO_PATHCONV=1 docker exec qilu-backend python manage.py seed_demo

# 无后端独立演示：frontend/.env.development 置 VITE_USE_MOCK=true 后 npm run dev
```
