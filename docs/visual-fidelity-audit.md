# 视觉还原度审计（对照 reference/ 13 张原型）

采集方式：`frontend/scripts/visual-capture.mjs` 对运行中的 prod 栈（:8080）按桌面 1440×900、移动 390×844 截全页 16 张（`frontend/visual-review/`，已 gitignore）；原生分辨率特写见 `visual-review/closeup/`；字体与溢出结论由 `font-probe.mjs`、`overflow-probe.mjs` 实测，非肉眼推测。
验收口径沿用「神似 90%+，不做像素比对」。本文档区分**确认缺陷（要修）**与**质感差距（无外部图片约束下的取舍）**。

## 一、确认的功能 / 数据 / CSS 缺陷

| # | 缺陷 | 实测证据 | 性质 |
|---|---|---|---|
| D1 | **首页「精选条目」默认 Tab 整区空白，无卡片无空态** | API `status=featured` 返回 `total=0`（published=166）；`seed_demo` 只给作品打 featured，从未精选任何 Entry；特写 `closeup/home-strip.png` 全空 | 数据+前端兜底 |
| D2 | **移动端页级横向溢出，页脚左侧出血/右侧白边** | `overflow-probe`：视口 390、文档宽 504、溢出 114px；全局（body/html/#app/.default-layout）无任何 `overflow-x` 守卫 | CSS |
| D3 | **设计指定的毛笔字/宋体未打包，换机即丢字体身份** | 全仓无 `@font-face`、无字体引入；`Ma Shan Zheng`/`Noto Serif SC` 仅存在于 font-stack。本机回退 LiSu/SimSun；部署到无中文字体环境将全部退化为默认 serif/sans | 字体架构 |
| D4 | **AI 标题分隔符 `·`(U+00B7) 在 brush 栈渲染成大黑圆点** | canvas 实测：brush 栈 `·` 宽 20px（满 em，LiSu 缺该字形走 .notdef 盒），sans/song 栈仅 4.8/6.5px 正常；特写 `closeup/ai-title.png` 可见 | 字体/字符 |

### 已排除的「疑似 bug」（实测正常，勿误改）

- 地图市级标签「滨州市/德州市…」压缩截图里看似豆腐块，原生特写 `closeup/map-echarts.png` 证实**文字完整正常**，方块是文字背后的密度气泡。
- 移动端底部 Tab 栏在全页截图中浮在页面中部：MobileTabBar 是正确的 `position:fixed;left:0;right:0;bottom:0`，这是 Playwright `fullPage` 对 fixed 元素的固有伪影，真机视口正常。
- 无 4xx/5xx 资源、无 console 错误（font-probe 实测）。

## 二、逐屏视觉差距（对照原型，按视觉权重排序）

原型的统一语言是**摄影级水墨山水合成图 + 真实封面 + 毛笔标题 + 吉祥物**；当前实现受「无切图、无外部图片、本地离线」约束，走的是 CSS/SVG 渐变占位路线，骨架与信息架构高度对齐，差距集中在「质感」而非「结构」。

### 高权重（首屏印象）

1. **Hero 背景**：原型 PC 全系是大幅水墨山水摄影合成（五嶽獨尊石刻、亭台楼阁、海景城市、日出、松枝、右侧竖排诗句）；现实现为三层几何 SVG 山形 + 径向渐变（`HomeView` 内联 SVG），信息在但水墨意境弱。
2. **七大分类卡封面**：原型每类一张真实摄影缩略图（灯笼/汤食/老街/书卷/佛像/老宅/VR）；现为 `CategoryCover` 纯色渐变 + 单个毛笔大字。
3. **条目卡 / 列表封面**：原型真实封面图横卡；现全为渐变占位（库内 121 个媒体但多数条目无 hero，按计划用分类占位）。
4. **毛笔标题质感**：原型大标题（齐鲁拾遗/文化地图/关于我们）是毛笔书法体；现回退到 Windows LiSu 隶书，神似但非同一字形，且 D3/D4 暴露跨环境风险。

### 中权重

5. **InkMap 水墨地图**：原型是青绿山水手绘风（地标插画、指北针、毛笔题字「一图览齐鲁·拾遗见山河」、海面纹理）；现为 ECharts 标准分级设色 choropleth，三级下钻/密度气泡/标记功能完整，水墨质感靠配色与墨晕逼近。属阶段 2 已评审接受的最高风险项，改动需谨慎。
6. **AI 机器人吉祥物**：原型有 3D 卡通机器人（首页横幅、AI 页、移动首页多处）；现为 `InkIcon name="chat"` 线性图标。
7. **学生成果页**：原型作品卡真实封面 + 学生头像 + 6 指标大数字（3,568/1,280/286.5万）；现为图标占位卡、无头像、真实小数字（30/23/1.1万）。数字落差是计划内的 is_synthetic 口径，非 bug。
8. **教师工作台**：原型 PC2/M5 是密集策展看板（专题卡墙 + 审核队列 + 认领管理 + 快捷操作 + 7 图看板）；现 `/workspace/dashboard` 为 Element Plus 统计卡 + 待审表 + 单图，功能闭环在，视觉密度与信息编排不同。

### 低权重（细节）

9. 关于页价值/共建卡片的摄影与校徽图 → 渐变占位；移动条目列表原型为大图横卡，现为小渐变卡。
10. 卡片阴影、圆角、留白节奏整体偏「现代浅色卡片」，原型更偏「宣纸+墨色+描边」。

## 三、修复路线（分波，先确定性缺陷后质感）

- **Wave A 确定性缺陷（低风险，先做）**：D1 种子精选 + 前端空态；D2 全局 `overflow-x:clip` 守卫；D4 分隔符字符/字体修正。
- **Wave B 字体身份收敛**：D3 离线打包 Ma Shan Zheng 子集（OFL），毛笔标题跨环境字形统一；song/sans 栈保留系统字体回退，修正标点覆盖。
- **Wave C 质感增强（不引入外部版权图）**：升级 Hero 多层水墨 SVG/纹理、CategoryCover 纹样与山纹、无图卡片占位质感、宣纸/墨色描边节奏；地图与吉祥物按收益谨慎评估。

每波改完重跑 `visual-capture` 对照 + 既有质量门（78 vitest / build / e2e:prod / smoke），不允许为视觉改动破坏功能绿。

## 四、Wave A 验收记录（2026-11-14，D1/D2/D4 已闭环）

### 修复内容

- **D1**：`seed_demo` 新增 `_feature_entries()`——先把既有 featured 全部退回 published（吸收 E2E 策展残留），按 Category 自然序（sort_order, key；Category 主键是字符串 `key` 而非自增 id）每类取 id 最小条目，不足 12 条再全局按 id 补齐；纯 id 排序、无随机数，重跑幂等收敛。`HomeView` 精选条补 `EmptyState` 兜底。
- **D2**：`body { overflow-x: clip }` + `#app { max-width: 100% }`。选 clip 而非 hidden：不建立滚动容器，不破坏首页筛选面板的 `position: sticky`；横向卡片组自身的 `overflow-x:auto` 不受影响。
- **D4**：间隔号拆分治理，覆盖全部 brush 上下文——
  - `PageHero`：标题按 `/(·)/` 拆分，间隔号包 `.page-hero__dot` 走 sans（AI 页「齐鲁拾遗 · AI 助手」）；
  - `AboutView` ink-banner「根植齐鲁 · 面向未来」：`.ink-banner p .ink-banner__dot`，选择器带 `p` 提升特异性以盖过通用 `.ink-banner span`；
  - `EntryDetailView`：数据驱动标题同样拆分（库内实测 2 条标题含 U+00B7：id 110《诗经·大东》、id 166《聊斋志异·葛巾》），`.detail-hero__dot` 在 inline-flex 标题里用 `align-self:center`。
  - 已普查全部 `·` 出现点：song/sans 上下文（hero slogan、卡片标题、tagline、meta、标签）字体栈本身含该字形，无需处理。

### 探针方法论修正

`overflow-probe` 升级为双判据：① 实测 `window.scrollTo` 后窗口最大横向滚动距离（clip 下 scrollWidth 仍报大但窗口滚不动）；② 对超界元素沿父链找 `overflow-x` 非 visible 祖先，区分「页面级真凶」与「滚动/裁剪容器内预期超宽」。

### 验收证据（prod 栈 :8080，镜像已重建）

| 门 | 结果 |
|---|---|
| `test_seed_demo.py` 4 用例（含新增确定性精选用例：12 条/七分类全覆盖/可见 166 基线/自愈幂等） | 4 passed |
| vitest | 78 passed (10 files) |
| `vue-tsc` + production build | 零错误 |
| API `status=featured` / 全量可见 | total=12 / total=166 |
| overflow-probe（移动 390 首页） | 窗口横向滚动=0px、页面级超界元素=0，**PASS**（残留 scrollWidth 465 为 clip 测量假象，超宽元素全部收编于横向滚动条/SVG 裁剪容器） |
| visual-capture 16 张 | 移动端首页精选条 6+ 真实卡片；AI 标题间隔号为小号正常中点，黑盒消失 |
| smoke_prod | 20/20 PASS（166 基线、分类合计 166 不变） |
| e2e:prod | 39 passed / 1 skipped（桌面专属用例在移动项目跳过）；策展用例拨动后重跑 seed_demo 收敛回确定性集合 |

### Wave A 联调追加修复（精选状态对演示工厂的 RNG 污染）

e2e 复跑后 smoke 出现 `pendingComments 5→3`、可见条目 166→170 两类漂移，均已修：

1. **e2e 残留**：Playwright 链路 5/6 的投稿带「冒烟条目-」前缀，跑 `cleanup_smoke` + `seed_demo` 清场重建即可（已纳入标准复位流程，e2e 后必跑）。
2. **RNG 流错位（真 bug）**：`_create_interactions`/`_create_works` 原来只从 PUBLISHED 池取样；D1 把 12 条置为 featured 后池缩为 154，`RNG.sample` 消耗位数变化导致固定种子的派生口径漂移（待审评论 5→3），且重跑时上一轮 featured 残留使错位必然复现。修复：新增 `VISIBLE_ENTRY_STATUSES=(PUBLISHED, FEATURED)` 常量，两处取样改用 `status__in`，池恒为 166 行同序，RNG 流与原基线精确对齐；并在 `test_seed_demo` 加 `pending 评论 == 5` 断言锁死回归。
3. **continuation 口径与认领资格矛盾（真 bug）**：`GET /entries?status=continuation`（可续写/素材认领页数据源）旧实现只返回 PUBLISHED、排除 FEATURED，但 `create_claim` 的资格校验 `_get_visible_entry` 本就放行 featured——精选条目可被认领却不出现在认领列表。D1 精选 12 条后该矛盾显性化（pytest 由 166 变 154 暴露）。修复：continuation 不再附加状态过滤，等同全部公开可见集合；mock handler、两个前端用例、类型注释四处同构更新。后端全量 81 pytest、前端 78 vitest 全绿。

## 五、Wave B 验收记录（2026-11-14，D3 毛笔字体身份落地）

### 方案：离线子集 webfont，不引外网字体请求

- 字体选型 **Ma Shan Zheng**（马善政毛笔楷书，SIL OFL 1.1，与原型书法笔法同源）。GitHub/CDN 直连在本机被 SSL 拦截（curl exit 35），改由 npm 可达的 `@fontsource/ma-shan-zheng`（devDependency）取聚合 woff2 作为子集源，OFL 许可证复制为 `src/assets/fonts/OFL.txt` 随仓留存。
- `scripts/build-font-subset.mjs`（`npm run font:subset`，依赖 `subset-font`）按 `src/assets/fonts/brush-chars.txt` 裁剪：清单枚举全部可静态盘点的 brush 文案（品牌/印章/Hero 题诗/七大分类全名与两套封面单字/16 地市名/地图装饰/页面标题/关于页价值卡等），脚本自动追加 ASCII 与常用中文标点。产物 **301 字符 → 85.3 KB woff2**，提交进仓库，生产构建与运行期零外网字体请求。
- `_fonts.scss` 单一 `@font-face`（font-display: swap），经 `styles/index.scss` 顶部 `@use 'fonts'` 全局生效；`$font-brush` 栈顺序不变（Ma Shan Zheng → LiSu → STKaiti → KaiTi → STSong → serif），**子集外动态字符（条目名/用户名/区县名）由浏览器逐字回退本地字体，绝不 .notdef**。
- ECharts 侧 `tokens.ts` 的 brush 栈首项本就是 'Ma Shan Zheng'，无需改动即同步获得真实字形。

### 探针方法论再修正（font-verify.mjs）

- `document.fonts.check()` 对未装族仍返回 true 的假阳性已在 Wave A 记录；本次又证实 **canvas `measureText` 宽度对全角中文字体同样无效**——Ma Shan Zheng/LiSu/KaiTi 渲染「齐鲁拾遗」都是 4em=128px。
- 新判据为**像素签名**：48px 渲染位图统计墨点像素数与 alpha 加权哈希，三字体实测签名 `{2752, 465941} / {2549, 896862} / {2103, 262150}` 互不相同，证明子集真实参与渲染；另以生僻字「龘」验证子集外逐字回退不炸。

### 验收证据（prod 栈 :8080，前端镜像已重建）

| 门 | 结果 |
|---|---|
| font-verify | FontFace loaded、像素签名三向不同、子集外回退 PASS、woff2 请求 200、无 4xx/console 错误 |
| 构建产物 | `dist/assets/MaShanZheng-subset-*.woff2` 87.33 kB，单字体文件 |
| visual-capture 目验 | Hero「齐鲁拾遗」、分类单字（岁/老/街/齐/信/故/文 + 礼味巷音忆遗）、竖排题诗、地图「齐鲁乡韵图」、AI 页标题全部呈现 Ma Shan Zheng 书法体；间隔号仍为 sans 小号中点 |
| vitest / build | 78 passed / 零错误 |
| e2e:prod | 39 passed / 1 skipped（e2e 后按标准流程 cleanup_smoke + seed_demo 复位） |

## 六、Wave C 验收记录（2026-11-14，无外部版权图约束下的水墨质感增强）

### 修复内容（全部为内联 SVG / CSS data-URI，零新增外部请求）

1. **首页 Hero 山水重构（`HomeView.vue`）**：原三层几何山形扩为完整水墨构图——日轮加 58px 光晕、最远淡墨密峰层、中景山、`feGaussianBlur` 流云横带（卡在山谷间）、渐变近景山脊、双层飞檐山亭剪影（呼应原型海面亭台）、右下三笔水纹、宣纸颗粒覆膜。`viewBox`/`preserveAspectRatio="xMidYMid slice"` 与全部既有 class 不变，移动端规则零改动自适应。
2. **分类占位封面（`CategoryCover.vue`）**：单渐变升级为三层山纹（淡墨密峰/中景山/浓墨近脊）+ 纸面颗粒 + 径向墨晕暗角，毛笔题字更聚焦；props/插槽 API 完全不变。
3. **可复用颗粒 mixin（`_mixins.scss` `paper-grain`）**：feTurbulence 参数全站统一（baseFrequency 0.9 / octaves 2 / seed 7），噪声预渲染进 200×200 data-URI SVG，供非 SVG 场景复用，构建期即定型、运行时零光栅化开销。

> **方案演进（Lighthouse 驱动）**：颗粒初版用内联 SVG 实时 `feTurbulence` 滤镜（Hero 1 处 + 首页 7 个 CategoryCover 实例）。Lighthouse 移动采样首页 P=65、LCP 5.8s，定位 LCP 元素为 Hero 标语而瓶颈在大区域实时噪声光栅化（4x 节流 CPU）。全部改为 `paper-grain` data-URI 预渲染覆膜（含 Home Hero 的 `.home-hero__grain` 独立层与 CategoryCover 的 `::after`），视觉截图对照等价，**移动 LCP 5.8s→4.1s（−29%）、P 65→75**；同参数噪声与 InkMap 既有 data-URI 纹理实践统一。
4. **内页 PageHero（`PageHero.vue`）**：`::before` 颗粒覆膜 + `::after` 底部两层淡墨远山脊（data-URI SVG，compact 模式降高度）；全仓无任何调用方传 `backgroundImage`，不产生覆盖冲突。关于页自带 Hero 同步加颗粒。
5. **作品卡占位（`WorkCard.vue`）**：五类渐变封面统一加颗粒覆膜（opacity 0.16）+ 墨晕暗角，图标/类型角标/精选角标显式 z-index 浮于纹理之上。
6. **宣纸描边节奏（`paper-card` mixin）**：卡片描边由冷灰 `$border-light`（rgba(28,43,51,.08)）换为暖赭石 `rgba(143,103,51,.22)`，贴合原型「宣纸 + 墨色描边」；只改卡片 mixin，header/modal/drawer 等直接引用 `$border-light` 的 chrome 不受影响。

### 验收证据（prod 栈 :8080，前端镜像已重建）

| 门 | 结果 |
|---|---|
| vitest / production build（vue-tsc） | 78 passed / 零错误（仅既有 chunk 体积提示，非本次引入） |
| visual-capture 16 张目验 | 桌面/移动首页 Hero 五层山形+流云+日轮光晕+山亭+水纹齐备；条目页/成果页/关于页 Hero 底部山脊与颗粒可见；分类卡三层山纹、作品卡颗粒暗角、卡片暖描边全部生效 |
| overflow-probe（移动 390） | 窗口横向滚动=0px、页面级超界元素=0，**PASS**，D2 无回归 |
| font-verify | 像素签名 `{2752,465941}` 与 Wave B 完全一致，woff2 200、无 4xx/console 错误，**PASS** |
| Lighthouse 采样（非硬门禁） | 实时滤镜版首页移动 P=65/LCP 5.8s → data-URI 版 **P=75/LCP 4.1s**；桌面 LCP 1.2s/TBT 0ms 不变；地图与详情页分数持平（82–97）。桌面首页 P 在 89–95 间随 ECharts 板块初始化时序（CLS 0.075–0.177）自然波动，同构建连跑两次即覆盖两端，非本次回归 |
| e2e:prod | 39 passed / 1 skipped，视觉改动未破坏任何功能链路 |
| 复位 + smoke_prod | cleanup_smoke（清条目 6/审核单 6/通知 12/审计 12）+ seed_demo 重建（精选回到 12）后 **20/20 PASS**，166 条目/23 作品/七分类合计 166 基线不变 |

### 仍存在的质感差距（约束内取舍，非缺陷）

- 原型摄影级山水合成图、真实分类封面、3D AI 吉祥物仍受「无切图、无外部版权图、本地离线」约束，由 SVG/CSS 语言逼近意境，不做像素比对。
- InkMap 为阶段 2 已评审接受的最高风险项，本轮未改动其 ECharts 视觉结构。
