# 管理控制台设计方案（管理员/教师角色分离）

状态：评审修订稿（2026-11-15 修订：新增 C5 站点装修；原 SiteConfig 单例表取消，并入 SiteLayout JSON 树）
归属：二期「链」阶段首波工程，评审通过后按 C1→C5 顺序实施
关联文档：walkthrough-phase6（工作台现状）、ops-runbook（账号与种子链）、visual-fidelity-audit（视觉体系）

---

## 一、背景与现状取证

### 1.1 为什么要做

当前系统已有两套管理面，但都无法承担「平台运营」职责：

| 机制 | 现状实证 | 缺口 |
|---|---|---|
| Django Admin（`/admin/`） | 11 个 admin.py 注册 25+ 模型，技术上可改库内一切 | 字段是技术口径（adcode/sha256/is_low_quality），可绕过审核流直接改状态，视觉与前台割裂，只适合技术超管兜底 |
| 教师工作台（`/workspace`） | 8 页 26 端点，两个 Router 全部 `auth=TeacherAuth()`（teacher+admin 同权） | 本质是教学流程后台：不能建/编条目、不能管分类标签、不能管展览、不能发公告、不能管用户 |
| 硬编码与种子层 | 首页 hero 文案、关于页、`SUGGESTED_QUESTIONS`/`CAPABILITIES` 常量（ai/api.py:31,57）、footer 备案位、首页 `pageSize:6`（5 处）、stripTabs 五项、三类 chips、nav.ts 导航 7+5 项 | 改任何一个都要改代码重新部署；`/news` 仅由展览/精选实时派生，无法主动发公告 |

另取证两条现存坏链路（C5 一并修复，详见 §11.7）：

1. HomeView 专题 chip 把中文 label（黄河文化）当 `tag` 查询参数传，而后端 `list_entries` 的 tag 过滤的是 Tag 名（entries/api.py:187），Topic 表有种子（yellow_river/grand_canal/red）却无任何 `/topics` 端点消费——该筛选实际必空；
2. HomeView 来源 chip 传的 `source` 参数在 `list_entries` 签名中不存在，Ninja 静默忽略。

角色侧的三个既成事实：

1. `AdminAuth` 权限类（common/api_security.py:135）已实现但**全仓零引用**；
2. 前端 `teacherGuard` 对 teacher/admin 无差别放行，两种角色登录后 8 个菜单**完全一样**，admin 没有任何专属界面；
3. 库内 `role=admin` 用户数为 **0**——功能落地后必须同步解决「无管理员账号可演示」的问题。

### 1.2 现有 8 个工作台页面的业务归属重判

| 现有页面 | 业务性质 | 目标归属 |
|---|---|---|
| 教学数据、班级管理、需关注名单 | 教学域，口径是「我带的班」 | 教师 |
| 备课资源（占位页） | 教学域 | 教师 |
| 条目/作品管理（仅精选开关） | 平台运营动作，与教学无关 | 管理员 |
| 策展审核（投稿/认领/评论） | 策划书规定「AI 初筛+教师审核」，教师是主责 | 教师主用，管理员全量兜底 |
| 工作台首页、消息通知 | 个人功能，两角色数据源不同 | 各自保留 |

结论：在现有工作台里加 `v-if="isAdmin"` 会造成菜单、布局、概览口径、权限类全面分叉，**独立控制台是正确形态**。

## 二、目标与非目标

### 目标

1. 学生、教师、管理员三权分立，管理员拥有与教师工作台物理隔离的独立控制台（独立路由树、独立布局、独立导航）。
2. 承接平台运营能力：用户权限、内容治理、站点配置、审计查询，消灭「改文案要发版」。
3. 控制台全部写操作落 AuditLog，做到操作可追溯。
4. 与既有体系同构：Ninja Router + JWT 权限类 + Element Plus + mock 双通道 + 三道测试门禁，不引入新框架。

### 非目标（本期明确不做）

- 不替换 Django Admin，它保留为技术超管的数据兜底入口；
- 不做字段级/资源级细粒度 RBAC、权限组、多租户；
- 不做管理操作的二次审批流（一期只审计，不拦截）；
- 不承接二期其他模块的自有功能（备课资源、传承人档案等仍随各自立项建设）；
- 不动 prod 栈：新 app 含迁移，部署仍走镜像 rebuild，按规矩等单独授权。

## 三、角色矩阵（目标态）

| 能力域 | 匿名 | 学生 | 教师 | 管理员 | 技术超管（Django Admin） |
|---|---|---|---|---|---|
| 前台浏览/投稿/认领/AI | ✅ | ✅ | ✅ | ✅ | — |
| `/workspace` 教师工作台 | 401 | 403 | ✅ | API 放行（排障兜底），导航不暴露 | — |
| `/console` 管理控制台 | 401 | 403 | 403 | ✅ | — |
| `/admin/` Django 后台 | 登录页 | — | — | — | ✅（is_staff） |
| 用户角色分配/停用 | — | — | — | ✅ | ✅ |
| 条目直接编辑/软删除 | — | — | — | ✅（落审计） | ✅（不留痕，故不推荐） |
| 站点配置/公告/Banner | — | — | — | ✅ | — |

身份口径明确切分：**业务管理员 = `role=admin` 的 User 走 JWT 进控制台；Django superuser 是技术身份走 session 进 `/admin/`，两者不互认、不自动转换**。runbook 中「建 superuser 后手工改 role」的临时做法由种子命令取代。

## 四、总体架构

```
前端
  前台 H5（DefaultLayout）        学生/教师/管理员共用
  /workspace（WorkspaceLayout）   教师工作台，teacherGuard
  /console （ConsoleLayout）      管理控制台，adminGuard（新增）
  /admin/  Django 原生            技术超管

后端
  apps/workspace/   教师域 Router（TeacherAuth），不搬迁，仅拆出共享服务
  apps/console/     新增：管理域 Router（AdminAuth），前缀 /console，无模型
  apps/siteops/     新增：站点运营模型（SiteLayout/Announcement/Banner/AiContentSetting）
  apps/entries 等   领域模型不动；精选等跨域动作下沉为 services 供两个 Router 复用
  config/           配置包保持原名；新 app 不得命名 config 以免导入冲突
```

后端注册沿用 common/api.py 的 `api.add_router("", console_router)` 模式；Router 声明 `Router(tags=["管理控制台"], auth=AdminAuth())`，Router 级统一 401/403，端点内不再重复鉴权。

## 五、数据模型设计（新 app：apps/siteops）

全部新表走独立迁移，旧表零结构变更（除下文标注的种子数据）。

### 5.1 展示型配置统一收口到 SiteLayout（原 SiteConfig 方案取消）

初稿规划的 SiteConfig 单例表**取消**：站点名、hero 文案、footer、备案位等标量字段与首页分区、
导航、chips 同属「展示型配置」，若分表存储会产生「改树还是改表」两套发布机制。
全部并入 §5.5 的 SiteLayout JSON 树 `branding` 节点，随草稿/发布链路统一生效。

### 5.2 Announcement（公告）

| 字段 | 说明 |
|---|---|
| title / content | 标题与正文 |
| status | draft / published 二态 |
| is_pinned | 置顶标记 |
| publish_at / expire_at | 生效与过期时间（空 = 立即/长期），为 Celery beat 到期自动下线预留 |
| author | FK User SET_NULL |

`/news` 改造为「派生动态（展览/精选，现状逻辑保留）+ 已发布公告」合并流，带 `type` 判别字段；公告置顶优先。

### 5.3 Banner（首页运营位）

| 字段 | 说明 |
|---|---|
| title | 运营位标题（alt 文案） |
| image | FK Media，图片复用既有 `/media/uploads` 上传与 sha256 去重，不另造存储 |
| link_url | 点击跳转（内部路由或外链），可空 |
| position | 预留位置枚举，一期仅 `home_hero` |
| sort_order / is_active | 排序与启停 |

### 5.4 AiContentSetting（AI 运营内容，按 key 单例）

- `key` 唯一，取值 `suggested_questions` / `capabilities`；
- `payload` JSONField，结构与现有两个常量逐字段同构；
- 数据迁移把 ai/api.py 的 `SUGGESTED_QUESTIONS`、`CAPABILITIES` 原样播种；
- 端点读取改为「DB 优先，查询失败回落模块常量」，常量保留为兜底而不是删除。

### 5.5 SiteLayout（站点装修树，单例 id=1，C5 核心模型）

承载全部**展示型配置**：文案、导航、首页分区、卡片数量、Tab、chips、网格列数。
选单例双 JSONField 而非行级多表的理由：① 草稿预览/原子发布只需一次行复制；
② 拖拽排序即数组重排，无需 sort_order 批量回写；③ 前台启动一次 GET 取全树，契合 60s 进程缓存。

| 字段 | 类型 | 说明 |
|---|---|---|
| draft | JSONField(default=dict) | 草稿树，控制台所有编辑只写这里 |
| published | JSONField(default=dict) | 已发布树，前台公开端点只读这里 |
| version | PositiveIntegerField(default=0) | 发布版本号，乐观锁令牌 |
| draft_updated_by / at | FK User SET_NULL / DateTimeField(null) | 草稿最后修改人与时间 |
| published_by / at | FK User SET_NULL（related_name 区分）/ DateTimeField(null) | 发布人与时间 |

树契约（键名即前后端契约，**key 白名单制**：tab/nav/section 的 key 只允许改 label/visible/sort，
不允许发明新 key，因为前端 switchTab、MobileTabBar icons 等均按键分支）：

```
SiteLayoutTree {
  branding: {
    siteName, brandSub,
    hero: { poem: string[4], title, sealText, slogan, sub, imageUrl: string|null }, // imageUrl=null 回退打包资产
    globalAnnouncement: string,            // 空串不渲染公告条
    footer: { name, slogan, desc, copyright, icpText, icpNumber }
  }
  nav: {
    main: Array<{key,label,path,visible,sort}>    // 现 nav.ts 七项
    mobile: Array<{key,label,path,visible,sort}>  // 现移动底栏五项
    footerQuick: { source:'main', sliceStart:1, sliceEnd:6 } // 替代 AppFooter 写死的 slice(1,6)
    footerGroups: [...]                           // 现 AppFooter 三个静态链接组
  }
  home: {
    sections: Array<{key:'hero'|'cats'|'board'|'strip'|'aiBanner', visible, sort}>
    cats: { grid: { base:7, lg:4 } }              // md 以下横滑由 CSS 保留，不进配置
    board: { blocks: { filter:true, map:true, rail:true } }
    strip: {
      pageSize: 6,                                 // 消灭 HomeView 五处写死
      tabs: Array<{key:'featured'|'latest'|'works'|'teacher'|'hot', label, visible, sort}>,
      grid: { base:6, xl:3, lg:3, md:2, sm:1 }
    }
    filterPanel: {
      statusChips: Array<{key,label}>,             // 现四项
      topicChips: Array<{key,label}>,              // key 对齐 Topic 表 yellow_river/grand_canal/red
      sourceChips: Array<{key,label}>              // 课程/书院/社会（一期展示型，后端无过滤）
    }
    rail: { statsTitle, statsSub, newsTitle }
    aiBanner: { visible, title, desc, buttonText, link }
  }
}
```

服务层 `siteops/services.py` 职责：`default_tree()` 为唯一常量源（字面值逐项等于当前前端硬编码，
保证切换零视觉变化）、`validate_tree()` 枚举白名单与数值钳制（pageSize 1–24、列数 1–12）、
缺键默认值深合并容忍旧树、60s 进程内缓存且发布即失效。

**草稿/预览/发布链路**：

- `PUT /console/site-layout/draft` 整树回写（前端先 GET 再改），审计 detail 存变更键路径与 before/after 摘要；
- `POST /console/site-layout/publish` 单事务内 draft→published、version+1、记 published_by/at、失效缓存；
  请求体带 expectedVersion，与当前 version 不符返回 409 `conflict`；
- `POST /console/site-layout/draft/reset` 弃稿，published 回灌 draft；
- 公开 `GET /site/layout` 默认读 published（缓存）；`?preview=1` 时视图内调 `get_optional_user(request)`
  （api_security.py:95）：无令牌或非 admin 返回 403 `forbidden_role`，admin 返回 draft。
  公开 Router **绝不挂 auth=**（Ninja 对 None 一律 401）；静态子路径注册先于任何 `{id}` 参数路由；
- 发布审计 detail 存全量旧树，支撑日后一键回滚（一期不做回滚 UI、不另建历史表）。

**与内容型数据的边界**：Banner/Announcement/AiContentSetting 不进 JSON 树——它们有独立生命周期
（草稿/发布/置顶/定时）、挂 Media 外键、需要 ORM 过滤与分页、审计粒度是单条内容；
其预览同样走 `?preview=1` + admin JWT，公开端点在预览态并入未发布行。

### 5.6 复用而不新建的模型

用户/班级（accounts）、条目/标签/关系边（entries）、分类/专题（taxonomy）、作品/展览（works）、策展评语（curation）、审核单（reviews）、审计日志（accounts.AuditLog）、媒体（media）。其中 AuditLog 现有字段（actor/action/target_type/target_id/detail JSON/ip/created_at）完全够用，不扩列。

## 六、后端端点规划（按交付期分组）

统一约定：`/console` 前缀；分页/筛选风格对齐 workspace；所有写操作经统一审计服务（见 §8）；错误码沿用 api_errors 既有码表，新增 `forbidden_role` 之外不发明新码。

### C1 骨架期

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/console/summary` | 控制台概览：全站条目/作品/用户规模、待审监控、近 7 日审计计数 |

配套：`seed_demo._create_users_and_classes` 增建 `demo_admin`（role=admin、is_synthetic=True、口令 demo123456）；cleanup_smoke 与重跑 seed 的删除口径需实测确认管理员可幂等重建（补测试锁死：reset 后恰有 1 个 demo_admin）。

### C2 用户权限与审计期

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/console/users` | 分页 + 角色/状态/关键词筛选 |
| PATCH | `/console/users/{id}` | 角色分配、停用（is_active）、学校/班级修正；禁止自降权/自停用，409 拦截 |
| POST | `/console/users` | 管理员直接建账号（注册端点仍只开放学生/教师，本端点是唯一管理员来源） |
| GET | `/console/audit-logs` | 分页 + actor/action/target_type/时间区间筛选 |

### C3 内容治理期

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/console/entries` | 全状态条目检索（含 draft/pending，区别于公开端点的可见集起点） |
| PATCH | `/console/entries/{id}` | 管理员直编：标题/摘要/正文/分类/标签/媒体挂接；detail 存 before/after 摘要 |
| POST | `/console/entries/{id}/soft-delete` `/restore` | 软删除与恢复（Entry.deleted_at 已存在） |
| GET/POST/PATCH | `/console/categories` `/tags` `/topics` | 分类标签专题管理，taxonomy 模型的 is_active/sort_order 字段已就绪 |
| GET/POST/PATCH | `/console/exhibitions`（含 `/items`） | 数字展览 CRUD，补齐 works 零写端点缺口 |
| POST | `/console/entries/{id}/reviews` | 策展评语写入，补齐 curation 零写端点缺口 |
| GET/POST/DELETE | `/console/relations` | EntryRelation 人工编目，承接 continuation/origin 两类边（规则边仍由 seed_relations 管 similar/related） |

精选（feature）不搬迁端点，而是把 workspace/api.py 里的状态机逻辑下沉为 `entries/services.py` 共享函数，workspace 与 console 各保留薄路由包装；教师既有权限与前端调用零变化。

### C4 站点运营·内容型期（行表数据，不含展示配置）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET/POST/PATCH/DELETE | `/console/announcements` | 公告全生命周期（含显式 publish/unpublish） |
| GET/POST/PATCH/DELETE | `/console/banners` | 运营位管理，图片复用 `/media/uploads` |
| GET/PUT | `/console/ai-content/{key}` | AI 推荐提问/能力卡运营（DB 优先、常量兜底） |
| GET | `/announcements` `/banners`（公开，无 auth） | 前台动态消费；`?preview=1` 并入未发布行，走缓存 |

展示型配置（站点名/hero/footer/nav/卡片数等）不在本期，统一归 C5 的 SiteLayout 树。
缓存策略：公开数据进程内缓存 60s（一期无 Redis 强依赖需求），写操作后主动失效；不引入新基础设施。
多 worker 部署下缓存各自独立，发布后的最长滞后窗口为 60s（runbook 需写明此口径）。

### C5 站点装修期（JSON 树配置，用户核心诉求：动态控制卡片多少）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/console/site-layout` | 取 draft + published 双树与 version |
| PUT | `/console/site-layout/draft` | 整树回写草稿（先 GET 再改），落审计 |
| POST | `/console/site-layout/publish` | draft→published 原子复制、version+1、失效缓存；expectedVersion 不符返 409 |
| POST | `/console/site-layout/draft/reset` | 弃稿，published 回灌 draft |
| GET | `/site/layout`（公开，无 auth） | 读 published（60s 缓存）；`?preview=1` 经 get_optional_user 验 admin 后读 draft |
| GET | `/topics`（公开，无 auth） | 补齐 taxonomy 缺失端点，输出 key/label/sortOrder，修复专题 chip 空链路 |

路由注册注意：`/site-layout/draft`、`/site-layout/publish` 等静态子路径必须先于任何
`/site-layout/{key}` 形式的参数路由声明，避免被参数路由吞掉；公开 Router 一律不挂 `auth=`，
预览鉴权只在视图函数内调 `get_optional_user`。配套 `list_entries` 新增 `topicKey` 参数
（经 EntryTopic 过滤），CategoryOut 增补 subtitle 字段。

## 七、前端设计

### 7.1 路由与守卫

router/index.ts 新增与 `/workspace` 平级的 `/console` 路由树，`meta.requiresAdmin`，懒加载独立 chunk：

```ts
{
  path: '/console',
  component: () => import('@/components/layout/ConsoleLayout.vue'),
  meta: { requiresAdmin: true },
  children: [/* summary/users/audit/entries/taxonomy/exhibitions/announcements/banners/site-layout ... */],
}
```

新增导出 `adminGuard`，结构与 teacherGuard 镜像（无令牌带 redirect 回登录；已登录角色不足回首页），并补 `views/error/ForbiddenView.vue` 作为教师/学生误入的 403 落地页。守卫逻辑保持可单测导出，沿用 workspace-guard.spec 的驱动方式。

### 7.2 ConsoleLayout

以 WorkspaceLayout 为骨架复制（el-config-provider、桌面侧栏+移动抽屉、sticky topbar、双视口断点全部保留），差异点：

- 品牌区改为「管理控制台」，印章色与教师台区分（建议朱砂系，复用 cinnabar 变量，不新增视觉语言）；
- 导航按 §6 五期菜单分组，消息角标等通用件复用；
- 账号菜单（AppHeader）按角色出不同入口：教师见「教师工作台」，管理员见「管理控制台」；管理员侧导航不出现工作台链接（深链仍可访问，对应 §3 矩阵）。

### 7.3 API 与 mock 通道

- 新增 `src/api/console.ts`，全部走统一 `request()` 出口，自动获得 mock 开关与错误归一化；
- mock 侧 handlers.ts 同步注册全部 `/console/*` 处理器与内存数据池；mock 登录处理器按用户名映射角色（demo_admin→admin），否则 mock 模式进不了控制台，该映射必须有测试；
- 既有 **70 端点 manifest 漂移守卫**（handlers.spec.ts，修订时实测 70 条元组、70 个 mockRoute 注册）同步扩表，漏写即红灯；
- 公开数据在 mock 通道提供对应 `/site/layout`、`/banners`、`/announcements`、`/topics` 处理器，保证无后端演示模式不碎。

## 八、审计设计

在 `apps/accounts/services.py` 新增统一审计服务，替代 workspace/api.py 内的私有 `_audit`：

```python
def record_audit(actor, action, target_type, target_id, detail, ip=None) -> None:
    AuditLog.objects.create(
        actor=actor, action=action, target_type=target_type,
        target_id=str(target_id), detail=detail or {}, ip=ip,
    )
```

- workspace 既有调用改为引用该服务，行为不变、旧测试不破；
- console 每个写端点强制调用，直编类操作 detail 记录变更字段的 before/after 摘要；
- action 采用 `域.动作` 命名（如 `user.role_change`、`entry.update`、`site_layout.draft_update`、`site_layout.publish`、`announcement.publish`），便于审计页筛选；
- C2 交付审计查询页后，控制台自身操作立即可自查，形成闭环。

## 九、测试与验收计划

### 后端（pytest，真实 MySQL，容器内）

- 新增 `apps/console/tests/test_api_console.py` 与 `apps/siteops/tests/`，按 C1–C5 分期扩充；
- 每个端点必须有角色矩阵四连：匿名 401、学生 403、教师 403、admin 200；conftest.py 新增 `admin_token` fixture，与既有 student_token/teacher_token 同构；
- 审计断言：写操作后 AuditLog 新增行且 action/target/actor 正确；
- 种子断言：reset 口径下 demo_admin 幂等唯一且可登录；**test_seed_demo.py 两处合成账号计数 `==32` 必须在同一提交改为 `==33`**（demo_admin 纳入合成账号）；
- SiteLayout 专项：播种树与前端常量双向字符串断言防漂移、非法 key/越界数值拒绝、publish 复制+version+1+缓存失效、expectedVersion 冲突 409、预览四态（匿名读 published 200 / 匿名 `?preview=1` 403 / 学生 preview 403 / admin preview 200 且内容为 draft）；
- 既有测试零回归（基线数以 `pytest --collect-only -q` 实测为准，修订时为 103 条），ruff 保持全绿；每期收尾执行 `makemigrations --check --dry-run` 确认无漏迁移。

### 前端（vitest + vue-tsc + build）

- adminGuard 单测（无令牌/学生/教师/admin 四种输入）；
- mock 处理器行为测试 + manifest 守卫扩表；
- 门禁基线从 85 vitest 继续上调，不允许删测试换绿。

### 端到端（Playwright，第 9 条链路）

新增 `e2e/09-admin-console.spec.ts`，沿用 desktop 1440×900 + mobile 390×844 双视口、workers:1 既有约定：

1. 学生与教师访问 `/console` 均被拒（落地 403/首页）；
2. demo_admin 登录后可见控制台、不见教师台导航；
3. 每期至少一条业务 happy path（C2 改角色、C3 直编条目并核对 AuditLog、C4 冒烟公告/Banner 上首页）；
4. C5 核心断言：装修页草稿把 strip pageSize 6→3，`?preview=1` 窗口见 3 列、普通窗口仍 6 列；发布后普通窗口变 3 列；reset 复位回 6 列；
5. 收尾经 cleanup_smoke + reset_site_layout + seed_demo 复位，不污染 166/23/12/5/30/3 基线。

### 文档与运维同步

- ops-runbook：账号章节增 demo_admin、角色矩阵、控制台入口、reset_site_layout 复位命令、多 worker 60s 缓存滞后口径；种子链新增 reset_site_layout 挂入 demo_prod.sh reset 链；
- walkthrough-phase6：工作台边界段加指引链接到本文档；
- smoke_prod.py：增控制台 401/403 只读探针；
- prod 镜像 rebuild 与 `/console` 上线合并为一次授权动作，不单独触发。

## 十、分阶段交付与提交规划

| 期 | 交付内容 | 预计提交粒度 |
|---|---|---|
| C1 骨架 | siteops/console 建 app + AdminAuth 挂载 + summary 端点 + demo_admin 种子（32→33 断言同步）+ ConsoleLayout/adminGuard/403 + 角色矩阵测试 | 2 笔（后端、前端各一），完成后停检 |
| C2 权限审计 | 用户管理 4 端点 + record_audit 服务化 + 审计查询页 | 2 笔（后端、前端各一），完成后停检 |
| C3 内容治理 | 条目直编/软删、taxonomy、展览、评语、关系边；feature 服务下沉（先纯重构一笔） | 3–4 笔，完成后停检 |
| C4 站点运营·内容型 | Announcement/Banner/AiContentSetting 行表 + 公开消费端点 + /news 合并 + 前台公告条/轮播 | 2–3 笔，完成后停检 |
| C5 站点装修 | SiteLayout 双 JSON 树 + 草稿/预览/发布/乐观锁 + sortablejs 装修页 + HomeView 等动态化 + CSS 变量网格 + /topics 修空链路 + e2e 09 + runbook | 4 笔（后端、装修页、前台动态化、e2e/文档各一），完成后停检 |

每笔提交遵循现行规矩：本地提交不 push、message 带 Co-Authored-By、提交前三道门禁全绿、e2e 残留当轮复位。
**交付节奏：逐期交付、每期停检**——一期全部提交落盘并跑通门禁后暂停，等用户验收再开下一期。

## 十一、风险口径、已关闭决策与排除项

### 11.1 持续风险与口径

1. **管理员直编与审核流的边界**：直编默认直发（落审计），还是生成 ReviewTask 走自审？本方案取前者并以审计兜底；若校方要求留痕审批，C3 需加开关，工作量上修。
2. **用户删除策略**：一期只做停用（is_active）不做物理删除，保护审核单/审计的外键完整性；硬删除保留在 Django Admin。
3. **Banner 二进制存储**：一期复用 FileSystemStorage + `/media/uploads`；MinIO 落地（二期 D2）后经 storage 抽象层无感切换，控制台不返工。
4. **公告定时上下线**：publish_at/expire_at 字段先行，自动到期依赖 Celery beat（二期基建），上线前控制台仅支持手动启停。
5. **演示账号口径**：demo_admin 纳入 seed_demo 合成账号体系，reset 即重建；真实管理员账号由控制台创建、is_synthetic=False，cleanup 永不触碰——此口径需在 C1 测试中固化。
6. **多 worker 缓存滞后**：公开配置的 60s 缓存为进程内缓存，多 worker 各自独立，publish 后最长 60s 全局生效；预览链路不读缓存所以管理员侧零滞后。runbook 写明该口径，不提前引入 Redis 强一致方案。
7. **key 白名单漂移**：tab/nav/section 的 key 与前端 switchTab、MobileTabBar 图标映射、CSS 选择器耦合，后端 validate_tree 拒绝白名单外 key；default_tree 与前端 `constants/siteLayout.ts` 做双向字符串断言。

### 11.2 已关闭的决策项（2026-11-15 评审）

| 决策点 | 结论 | 理由摘要 |
|---|---|---|
| 展示型配置存储形态 | **方案 A：SiteLayout 单例 + draft/published 双 JSONField**（原 SiteConfig 行表取消） | 原子发布一次行复制、拖拽即数组重排、前台单请求取全树；内容型实体仍保留行表，边界见 §5.5 |
| 拖拽实现 | **引入 sortablejs + @types/sortablejs**，控制台 chunk 内动态 `import()`，前台 bundle 零增量；onEnd 只做数组 splice，禁止直接操作 DOM | 自研拖拽成本高且触屏兼容差；动态导入保证不拖慢首屏 |
| 预览机制 | **`?preview=1` + get_optional_user 视图内鉴权**（不挂 Router 级 auth），admin 读 draft、其他人 403；publish 走 expectedVersion 乐观锁（409 conflict） | 公开 Router 挂 auth= 会令匿名请求一律 401；乐观锁防止双标签页互相覆盖 |
| 网格列数动态化 | **CSS 自定义属性注入**（`repeat(var(--strip-cols, 6), 1fr)`），不用 auto-fill | 精确保留 xl/lg/md/sm 四断点现网表现，切换零视觉变化 |

### 11.3 本期明确排除项

- **AboutView 整页富文本 CMS**：关于页长文案更新频率低，一期不收编，避免提前造富文本编辑器；
- **MapView 16 地市 tagline 与地图文案**：与地理种子数据强绑定，仍由 seed 层管理；
- **枚举字典统一管理**：EntryStatus/UserRole 等代码级枚举不进运营配置；
- **富文本编辑器、回滚 UI、字段级 RBAC、多租户**：均不在 C1–C5 范围。

### 11.4 两条现存坏链路的修补口径（C5 收口）

1. **专题 chip 空链路**（§1.1 取证①）：C5 新增公开 `GET /topics`（taxonomy 模型与种子已就绪，只缺端点），`list_entries` 新增 `topicKey` 参数经 EntryTopic 过滤；HomeView 改为发送 topicKey 而非把中文 label 塞进 `tag`；SiteLayout 的 topicChips 以 Topic key 为白名单。
2. **来源 chip 假筛选**（§1.1 取证②）：后端无 source 维度表，C5 不造表；sourceChips 保留在装修树中可显隐/改文案，但代码注释明确标注「展示型、不触发过滤」的已知缺口，避免后人误接。
