# 阶段 3 前台高保真 Demo（M1）走查清单

验收口径：对照原型"神似 90%+"，不做像素级比对；**13 屏 + 5 类补页，全 mock 可点通，双视口无死链**。
访问方式：`npm run dev` 后按 Vite 输出端口访问（默认 http://localhost:5173）；或 `npm run build && npx vite preview` 验证生产包（SPA 深链回退已抽测 200）。

## 一、路由与页面清单（15 条路由）

| # | 路径 | 视图 | 对应原型 | 核心内容 |
|---|---|---|---|---|
| 1 | `/` | HomeView | PC1 / M1 | 山水 Hero、七分类卡、三栏看板（筛选/InkMap/数据右栏）、InkTabs 条目流 |
| 2 | `/map` | MapView | PC2 / M2 | 三级下钻地图、省/市/区县级联选择器、地区名片、辖区 rail、附近条目 |
| 3 | `/entries` | EntriesListView | PC3 / M3 | 四口径 Tab、分类 rail、搜索 + FilterDrawer、row 卡分页、query 驱动 |
| 4 | `/entries/:id` | EntryDetailView | PC4 / M4 | 暗色 Hero、三 Tab（详情/地图/讨论）、引用 GB+APA、策展评语、知识图谱 |
| 5 | `/works` | WorksView | 学生成果 | 6 指标、作品三栏看板（InkMap + 环图 + 折线 + 关系网）、类型筛选 |
| 6 | `/ai` | AiView | PC6 / M6 | 五能力卡、三栏对话（提问引导/会话/引用 rail）、底部三组学习支持 |
| 7 | `/about` | AboutView | PC5 / M7 | 介绍/定位/方法论/价值/技术四层栈/共建/三年规划，含 #help #rules #contact 锚点 |
| 8 | `/search` | SearchView | 补页 | `?q` 驱动、热词 chips、空态前后两态 |
| 9 | `/login` | LoginView | 补页 | 品牌面板 + 表单、显隐密码、演示账号一键填充、redirect 回跳 |
| 10 | `/register` | RegisterView | 补页 | 学生/教师身份、密码一致性校验、协议勾选、注册即登录 |
| 11 | `/account` | AccountView | 补页（M「我的」） | 资料卡、四指标、收藏/作品演示数据、快捷入口、未登录空态 |
| 12 | `/submit` | SubmitView | 补页 | 七分类选择、地市选择、校验、原创承诺、成功工单态；媒体上传 toast 占位 |
| 13 | `/claims` | ClaimsView | 补页 | 四步流程、开放续写条目列表、登录门禁、前端认领态 |
| 14 | `/styleguide` | StyleGuideView | 设计系统 | 全部 Ink 组件演示（分类 Tab 已对齐七分类新口径） |
| 15 | `/*` | NotFoundView | 404 | 水墨卷轴 404，回首页/条目双出口 |

`/workspace`（教师策展）**有意保留占位页**：阶段 6 基于 Element Plus 独立布局交付，占位文案已注明。

## 二、双视口走查路径（1440×900 / 390×844）

### PC（1440×900）
1. 首页：Hero 双 CTA → 七分类卡负 margin 叠压 → 三栏看板同屏，地图 560 高
2. 首页右栏数据/新闻/AI 横幅 → 点击 AI 横幅进 `/ai`
3. AI 页：左栏提问 chip 直接发问 → 会话出现编号回答与引用卡 → 引用卡进条目详情
4. 条目详情：收藏（本地态）/分享（剪贴板）/续写认领（未登录跳登录带 redirect）→ 三 Tab 切换 → GB/APA 复制
5. 文化地图：点市级区域下钻 → 面包屑回退 → 级联选择器选市/区县 → 地区名片统计联动 → 辖区 rail 与附近条目
6. 文化条目：四 Tab + 筛选抽屉 + 加载更多 → 分类 rail 回跳带 `categoryKey` query
7. 学生成果：类型筛选 → 四图表同屏（地图/环图/折线/关系网）
8. 关于我们：三排卡片 + 三年规划箭头链；页脚三个锚点链接平滑滚动定位
9. 登录 → 演示账号填充 → 登录后回跳原页；注册 → 自动登录 → 个人中心
10. 投稿：必填校验 → 提交成功工单态；认领：申请后按钮转「已申请」

### 移动（390×844）
1. 汉堡抽屉全导航可开合；底部 5 Tab 不遮挡内容（布局已留 56px+16px 安全距）
2. 首页看板纵向堆叠，分类卡/条目卡横向滚动或单列
3. 地图：高度降为 460px；选择器纵向堆叠、箭头旋转 90°；地区名片、辖区 2 列、附近条目单列
4. AI 页：能力卡横向滑动；对话气泡限宽 88%；右栏 Tab 移至地图下方仍可切换
5. 条目详情：右栏知识图谱变移动卡；媒体墙自适应
6. 登录/注册：品牌面板隐藏，表单全宽
7. 投稿/认领/个人中心：两栏全部降为单列，指标 2 列
8. 404 与各空态在窄屏不破行

## 三、无死链审计（已静态核对）

- 顶部导航 7 项、移动 Tab 5 项、页脚四组链接全部指向已注册路由
- 页脚分类链接已修正为七分类口径（`?categoryKey=food|street|dialect|legend`），旧 `category=craft/opera` 失效链接已清除
- 页脚「使用帮助/内容规范/联系我们」对应 AboutView `#help/#rules/#contact` 锚点，路由 `scrollBehavior` 支持 hash 平滑定位
- 头部「登录/注册」按钮已补点击事件（原为无行为按钮）
- 所有未登录受限操作（收藏/认领/评论/投稿/发布作品）统一跳 `/login?redirect=...`，登录后回跳
- 未知 URL 进 404 视图（原为静默重定向首页），404 提供双出口
- 预览构建抽测：`/`、`/about`、`/entries/3`、`/geo/370000_full.json` 均 200，深链刷新不白屏

## 四、Mock 数据通道（env 切真实后端仅改 VITE_USE_MOCK）

- 本阶段新增 mock 端点：`POST /entries`（投稿回显 pending 不落库）、`GET /entries/:id/review`、`GET/POST /entries/:id/comments`、`/works/stats`、`/stats/*` 四组、`/news`、`/ai/suggestions|capabilities`、`POST /ai/conversations/messages`（关键词引擎 + 引用卡）
- 认证：`/auth/login`、`/auth/register` 不校验密码发演示 token，`/users/me` 回演示档案
- 占位图策略：零真实图片，CategoryCover 按七分类生成确定性渐变 + 毛笔字 + SVG 山纹；真实媒体阶段 4 接入

## 五、自动化覆盖

`npm run test`：**5 个测试文件 / 34 用例全绿**；`npm run build`：vue-tsc 严格模式（noUnusedLocals/noUnusedParameters）通过。

- handlers.spec（18 例）：含投稿回显不落库、continuation 口径、评论回落、AI 引用等
- map.spec / useInkMap.spec（11 例）：下钻状态机与 option 装配
- format.spec（3 例）、citation.spec（3 例）：展示口径与引用格式回归保护

## 六、已知边界（后续阶段处理）

- `/workspace` 教师工作台为占位页，阶段 6 交付（Element Plus 仅在该路由引入）
- 投稿文件上传、账号设置、消息通知为 toast 占位，依赖阶段 4 媒体服务与阶段 6 互动后端
- AI 为前端关键词 mock，无真实 LLM 调用；接口形状按 OpenAI 兼容/SSE 预留
- 区县级无独立 GeoJSON，区级视图复用市 `_full` 边界；坐标 WGS-84 入库，GCJ-02 转换二期处理
- 个人中心收藏/作品为演示数据（接口已按真实 schema 留位），阶段 5 接用户维度查询
