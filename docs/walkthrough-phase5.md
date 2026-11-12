# 阶段 5 Ninja API 与前后端联调走查清单

验收口径：**前端 mock 契约 1:1 落成 Django Ninja 真实接口（32 条 OpenAPI 路径）、stdlib JWT 鉴权与六层角色矩阵越权测试全绿、统一错误信封与分页契约对齐、`VITE_USE_MOCK=false` 后主流程全部走真实后端、Swagger 可验、开发库冒烟数据零残留**。全部操作在本机 Docker 三容器内完成，不依赖宿主 Python。

## 〇、环境与硬约束（沿用全期）

| 容器 | 宿主端口 → 容器端口 | 本阶段关注点 |
|---|---|---|
| qilu-mysql | **3307** → 3306 | ngram FULLTEXT 检索、ST_Distance_Sphere 附近查询 |
| qilu-redis | **6380** → 6379 | 阶段 6 起承载异步，本阶段不接入 |
| qilu-backend | **8010** → 8000 | runserver 带 autoreload，bind mount 源码实时生效 |
| 前端 Vite | **5173** | `/api` 与 `/media` 双代理到 8010 |

- Git Bash 下对容器传绝对路径必须加 **`MSYS_NO_PATHCONV=1`**。
- `.env` 不入库；**阶段 5 仍无任何真实 LLM Key、无真实 AI 调用**，`/ai/conversations/messages` 为关键词匹配模拟回复（OpenAI 兼容形状预留）。
- 坐标 WGS-84；无公网部署、无地图 Key、无卫星视图；MinIO 保持移除，文件走 FileSystemStorage。
- Windows Git Bash 手工拼 `%XX` 中文参数极易打错字节（本次踩坑：`酥`/`鞠` 尾字节误写导致命中 0，后端经 mysql.general_log 自证无责）。**中文 query 一律用 `curl -G --data-urlencode` 或 Python `urllib.parse.quote` 生成**。

## 一、接口总览（32 路径，Swagger 可验）

- OpenAPI：`http://localhost:8010/api/v1/openapi.json`（经代理 `http://localhost:5173/api/v1/openapi.json` 同源可取）。
- Swagger UI：`http://localhost:8010/api/v1/docs`（实测 HTTP 200）。
- 分组：auth/users、regions、taxonomy(categories/tags)、entries（检索/详情/nearby/related/citation/review/comments/like/favorite/投稿/claims）、works、stats、news、ai、health/version。

### 统一约定

| 约定 | 实现 |
|---|---|
| 错误信封 | `{code, message, detail?}`，自定义 `ApiError` + 5 类 exception_handler（含 Http404/PermissionDenied/HttpError/ValidationError），前端 axios 拦截器直接透传 |
| 分页 | 手工 `paginate(queryset, page, page_size, serializer)`，出参 `{items,total,page,pageSize}`，pageSize 钳制 1..100 |
| 字段命名 | Schema 手写 camelCase 映射 snake_case ORM，不用 alias；`from_entry/from_work/from_orm_user` 静态构造器集中维护 |
| 可见性 | 公开端点仅出 `published/featured` 且 `deleted_at IS NULL`；市级 adcode 按 `[adcode, adcode+100)` 数值范围收拢区县 |
| 计数器 | like/favorite 为切换式，每次按关联表实时重算；评论/投稿后同步重算冗余计数，杜绝漂移 |
| 软删 | entries/comments 等按 `deleted_at`/`status` 过滤，详情 404 走 `entry_not_found` 信封 |

### 鉴权（零新依赖，stdlib hmac/hashlib/base64 实现 HS256）

- 载荷 `{sub, username, role, iat, exp}`，TTL 由 `API_TOKEN_TTL_SECONDS` 控制（默认 7 天）。
- 权限基类：`OptionalBearer`（匿名 request.auth=None）、`BearerAuth`（登录）、`TeacherAuth`（教师/管理员）、`AdminAuth`；学生专属接口在视图内判角色抛 `forbidden_role`。
- 前端令牌存 `localStorage.qilu_token`，axios 请求拦截器注入 `Authorization: Bearer <token>`。

## 二、自动化测试证据

### 后端 pytest（真实 MySQL 测试库，禁用 SQLite 替身）

```bash
MSYS_NO_PATHCONV=1 docker exec qilu-backend sh -c "cd /app && ruff check apps config && python -m pytest -q"
# All checks passed!
# 41 passed in 144.26s
```

| 测试模块 | 数量 | 覆盖 |
|---|---|---|
| test_api_public.py | 11 | health/version、分类计数和=166、地区树 17/统计 16/济南 12 区县/404、条目形状与全部筛选、ngram（泰山 45/会馆 41/蹴鞠 1）、详情浏览量自增、related、gb/apa 引用、review 404、nearby 排除乡镇点、评论形状、works 23/精选 5/视频 6、stats 全家、news、AI |
| test_api_auth.py | 7 | 错误口令 401、me 401/篡改令牌 401/过期令牌 401、注册 200/409/弱口令 422/自助 admin 422、评论登录闸与计数重算、点赞收藏切换+匿名 401、学生投稿 pending+ReviewTask+未知分类 422、认领矩阵（匿名 401/教师 403/学生 200/重复 409/列表分权） |
| 既有 23 项 | 23 | docx 导入回归 5、seed_demo 3、地区匹配 7、解析器单元 8 |

夹具隔离要点：`api_world` 为 session 级（种子→导入→演示工厂，约 1 分钟只跑一次），teardown `flush` 清场；docx 导入回归的 module 级 `seeded` 夹具先 `flush` 再建空库前提，使两套测试**与执行顺序无关**。

### 前端质量门

```bash
cd frontend
npm run test    # Vitest 5 文件 34/34 通过（含 mock 通道、stores、引用格式化、InkMap option）
npm run build   # vue-tsc 类型检查零错误 + vite build 成功（仅 ECharts chunk >500kB 告警，阶段 7 做代码分割）
```

## 三、真实接口实测读数（经 Vite 代理 5173，脚本留存于 scripts/）

`scripts/smoke_phase5_get.py`（只读）与 `scripts/smoke_phase5.py`（写链路）可重复执行；以下为 2026-11-12 实测：

| 端点 | 实测结果 |
|---|---|
| GET /categories | 7 分类，count 合计 **166**（street 52、legend 91 等） |
| GET /regions?parentAdcode=370000 | 省 + 16 市共 17 节点，entryCount 按市 rollup（省级兜底条目不计市） |
| GET /regions/370100/children | 济南 12 区县；/regions/stats 16 市 |
| GET /entries | total 166，18 个 camelCase 字段与前端 EntrySummary 同构 |
| ngram 检索 | 泰山 45、会馆 41、蹴鞠 1、风筝 3、酥锅 1（boolean 特殊字符正则清洗） |
| GET /entries/nearby | 济南坐标 20 条（上限 20，乡镇精度条目不参与） |
| GET /entries/631 | 浏览量 F() 自增；related 4 条；citation gb 与 apa 双格式 200 |
| GET /works | 23 件，featured=5、video=6；/works/stats 6 张卡（30 学生/23 作品/1.1万浏览等） |
| /stats/platform | 166 条目、16 地市、30 学生、1 课程、2 展览、7.5万累计浏览 |
| /stats/growth-curve | 近 6 月口径当前 3 个快照月（9/10/11 月） |
| /stats/course-source | 5 类作品，value 合计 23，与 works 总量闭合 |
| /stats/relation-network | TOP6 城市节点「市短名·乡土共建」 |
| /news | 5 条（展览 cinnabar / 精选作品与新条目 jade 圆点） |
| /ai/suggestions、/ai/capabilities | 4 组推荐问、5 张能力卡；模拟回复带 3 条真实条目引用卡，文案注明一期模拟 |
| /media/... | 后端 FileSystemStorage 直取 200；经 Vite `/media` 代理同字节 200（105134B 抽样一致） |

### 写链路与角色矩阵（smoke_phase.py 实测顺序）

| # | 场景 | 结果 |
|---|---|---|
| 1 | 错误口令 | 401 `{code:"bad_credentials"}` |
| 2 | demo_student_01 登录 | 200，JWT 201 字符，role=student |
| 3 | GET /users/me | 200，displayName/school/className 齐全 |
| 4 | 匿名 POST /entries/631/like | 401 `unauthorized` |
| 5 | 点赞切换 on→off | 200 `{active:true,count:3}` → `{active:false,count:2}`，计数还原 |
| 6 | 收藏切换 on→off | count 1→0，还原 |
| 7 | 发表评论 | 200，列表 1→2，entry.comment_count 同步重算 |
| 8 | 教师认领 | 403 `forbidden_role` |
| 9 | 学生认领 | 200，Claim+ClaimParticipant(leader) 落库，status=pending |
| 10 | 重复认领 | 409 `claim_duplicate` |
| 11 | 学生投稿 | 200，新条目 status=pending 且自动建 ReviewTask |
| 12 | 未知分类投稿 | 422 `unknown_category` |
| 13 | GET 不存在条目 | 404 `entry_not_found` 统一信封 |

**开发库清场证据**（冒烟后立即执行，真实条目零污染）：评论 194 删除并按 `status=visible` 重算 → entry 631 终态 `comment=1 like=2 favorite=0 view=460`（与阶段 4 基线一致）；claims 表归零（含 participant）；投稿 632 与其 ReviewTask 级联删除；Entry 总量回到 **166**。

## 四、前端切真实后端的改动清单

1. `frontend/.env.development`：`VITE_USE_MOCK=false`（临时回归 mock 演示改回 true 即可，双通道并存）。
2. `vite.config.ts`：代理在 `/api` 之外补齐 **`/media`**，封面/媒体绝对 URL 在 5173 同源可取。
3. `src/api/entry.ts`：新增 toggleEntryLike/toggleEntryFavorite、listClaims/createClaim、getCitation，契约与后端逐字段对齐。
4. `EntryDetailView.vue`：
   - `getEntryReview(id).catch(() => null)`——166 条中仅 8 条有策展评语，未捕获的 404 此前会经 Promise.all 白屏整页；
   - 收藏/评论/认领全部真实落库，收藏失败本地态回滚，错误信封 message 直出 toast；
   - 移除模板里收藏数 +1 的前端假动作与「M1 模拟提交」占位文案。
5. `ClaimsView.vue`：删除本地 `claimedIds` 假流程，改为 `createClaim` 真实提交 + `listClaims`  hydration 已申请态；非学生角色前端拦截，409/403/401 全部走统一错误提示。
6. `SubmitView.vue`：投稿真实落 pending + ReviewTask，文案改为教师工作台审核闭环口径。
7. `App.vue`：挂载时凭存量 JWT 调 `/users/me` 恢复会话；401（失效/篡改）自动 logout，刷新后角色闸（认领等）不再失灵。
8. `LoginView/RegisterView`：错误提示改为后端信封原文；演示账号更正为 **demo_student_01 / demo123456**（另有 demo_teacher_1、demo_student_01..30）；删除「mock 不校验密码」过期提示。
9. 新增 `src/constants/labels.ts`：`categorySubtitles`、`workTypeLabels` 两个纯文案字典从 `mocks/data` 迁出，生产视图不再 import 任何 `@/mocks`（全仓 grep 确认仅剩 client 开关与 mock 自测）。
10. 类型缺陷修复：删除给不存在字段 `EntryDetail.commentCount` 赋值的死代码（模板计数本就用 `comments.length`）。

## 五、人工走查脚本（双视口 1440×900 / 390×844）

前置：三容器 Up、`frontend` 下 `npm run dev`（端口被占时先清掉历史 vite 进程再启，确保落在 5173）。

1. 匿名打开 `/`：六指标、七分类（真实 count）、首页动态全部出数；`/map` 地图密度与 16 市 rollup 一致。
2. `/entries`：分类轨、地市筛选、排序、分页走真实接口；搜索框输入「泰山」45 条、「蹴鞠」1 条；空关键词态与骨架屏正常。
3. 进任一详情：正文/媒体墙/小地图/相关条目/引用格式（GB、APA 可复制）；无策展评语的条目不再白屏（158/166 条走 null 回落）。
4. 未登录点收藏/评论/认领：跳登录带 redirect；`/login` 点「一键填入演示账号」→ 登录成功 toast，回跳原页。
5. 学生态：收藏切换（计数服务端权威，刷新后按钮态重置为未标——见已知限制）；发表续写出现在列表首；`/claims` 认领一条后按钮变「已申请」，重登仍在（listClaims hydration）。
6. 教师 demo_teacher_1 登录后访问认领：前端提示仅学生开放；强行调接口后端 403（双重闸）。
7. `/submit` 完整投稿：pending 成功态带工单 id；Admin `/admin/reviews/reviewtask/` 可见联动审核任务（审核动作属阶段 6）。
8. `/works` 23 件作品与筛选、`/ai` 模拟问答（引用卡可点回条目）、`/account` 资料卡真实、演示面板带「演示数据」标注。
9. 移动端 390px：MobileTabBar、FilterDrawer、卡片流与触控目标无横向溢出。

## 六、已知限制与阶段 6 衔接（非缺陷，刻意留口）

- 收藏/点赞的「我是否已操作」按钮态不跨刷新持久化：后端尚无 per-user 状态出口，阶段 6 随个人中心补 `/me/favorites` 类端点；计数始终服务端权威。
- `AccountView` 收藏/作品面板与四项指标仍为演示口径（界面已显式标注），阶段 6 接个人真实数据；消息通知、账号设置菜单项保留「阶段 6」toast。
- 评论点赞（`c.likes`）前端有展示位、后端无端点；条目级 like 端点已就绪但原型详情页只有收藏按钮，暂不挂载。
- 后端 `/entries/:id/citation` 已上线，前端仍用本地 `utils/citation` 同步生成（两端格式已对齐，阶段 6 可无感切换）。
- AI 为无 LLM 关键词模拟（硬约束），会话不落库；消息表与 SSE 兼容形状已预留。
- 无无头浏览器，本阶段双视口走查为人工脚本；Playwright 8 条 E2E 主链路在阶段 7 自动化。
- 生产构建 ECharts chunk 超 500kB 告警，阶段 7 容器化时做路由级动态 import 分割。
