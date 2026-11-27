# 齐鲁拾遗 · 高度还原前端界面

对照 `步履中国参考页面/` 下 13 张原型图（6 桌面 + 7 移动）逐屏还原的**纯静态前端**：
零构建、零框架、零网络依赖，双击 `index.html` 即可打开（`file://` 直开已验证，
GeoJSON 已包成 JS 赋值以规避本地文件 fetch 限制）。

## 打开方式

```bash
# 方式一：直接双击 index.html（file:// 直开，全部功能可用）

# 方式二：静态服务器（推荐，路径更干净）
node _tools/server.js          # 默认 http://127.0.0.1:4610
```

## 目录结构

```
高度还原前端界面/
├── index.html               # 首页（原型 齐鲁拾遗3.jpg / 手机版1.jpg；地图同款山水混合：茶金边界/白市名/预抠白点景/斜诗黄海）
├── map.html                 # 文化地图（手机版2，桌面适配；ECharts GeoJSON × 国风混合：茶金边界/空心环/白 pin/预抠白点景/远山云海舞台）
├── entries.html             # 文化条目列表（手机版3，桌面适配）
├── entry.html               # 条目详情（齐鲁拾遗4.jpg / 手机版4.jpg）
├── works.html               # 学生成果（齐鲁拾遗1.jpg / 手机版6.jpg；地图/环图/曲线/关系网）
├── teacher.html             # 教师策展工作台（齐鲁拾遗2.jpg / 手机版5.jpg；双看板）
├── ai.html                  # AI 助手（齐鲁拾遗6.jpg；无移动原型，按体系自适应）
├── about.html               # 关于我们（齐鲁拾遗5.jpg / 手机版7.jpg）
├── assets/
│   ├── css/
│   │   ├── tokens.css       # 国风设计令牌（与 frontend/src/styles/_variables.scss 同源）
│   │   ├── base.css         # reset、字体、按钮/chip/标签/卡片/头像等通用件
│   │   ├── layout.css       # 顶栏、Hero、页脚、移动端 TabBar、Toast
│   │   ├── components.css   # 面包屑/内页 Hero/面板/分段 Tab
│   │   └── home|map|entries|entry|works|teacher|ai|about.css  # 各页样式
│   ├── js/
│   │   ├── common.js        # 内联 SVG 图标库（qlIcon/QL_ICONS）+ 头尾 TabBar 注入 + toast
│   │   ├── data.js          # 全站 mock 数据（文案/数字对照原型，改内容只改这里）
│   │   └── home|map|entries|entry|works|teacher|ai|about.js   # 各页渲染与交互
│   ├── img/                 # seedream 生成素材（hero/7 分类/6 条目/extras 补图批次）+ 品牌徽章 SVG
│   ├── fonts/               # Ma Shan Zheng 毛笔子集 woff2（仅含静态文案用字，OFL）
│   ├── geo/                 # 山东 16 地市 GeoJSON（*.js 包装版供 file:// 使用）
│   └── vendor/echarts.min.js
└── _tools/                  # 开发工具（交付可保留可删）
    ├── server.js            # 零依赖静态服务器（端口 4610）
    ├── sanity.mjs           # 8 页可访问性 + Hero 骨架探针
    ├── patrol.mjs           # 8 页 × 5 视口（1536/1280/860/768/390）零横向溢出、零 console error 巡检
    ├── interact.mjs         # 首页 35 项断言冒烟（地图视觉探针/卫星切换/移动布局/五视口溢出）
    ├── *-interact.mjs       # 其余 7 页断言式冒烟（结构/素材/移动重排/多视口溢出）
    ├── cmp-shoot.mjs        # 8 页 × 桌面 1536/移动 390 对照原型截图 -> shots/cmp/
    ├── shot-*.mjs           # 各页专项截图（含 element 局部截图与探针）
    ├── gen-*.mjs            # seedream 补图生成脚本（素材批次留痕，首页地图批次=gen-home-map-assets.mjs）
    ├── build-cutouts.mjs    # 点景抠白构建：http 同源页内阈值抠白 -> assets/img/extras/cutouts/*.png
    ├── measure-landmarks.mjs # 点景体检：质心居中/界内/画布边距/标签与同伴碰撞（4 组视口）
    ├── file-protocol-smoke.mjs # file:// 直开守卫：点景不回退蓝点、PNG 真实解码、零页面错误
    ├── shot-home-map.mjs    # 首页地图桌面/移动特写与整页截图
    └── shots/               # 截图产物（cmp/ 为与原型同宽的对照图）
```

## 测试与回归

```bash
node _tools/server.js        # 先起静态服务器（4610）
node _tools/sanity.mjs       # 8 页骨架快检
node _tools/patrol.mjs       # 全站 40 组视口巡检（CI 口径，非零退出）
for t in interact map-interact entries-interact entry-interact \
         works-interact teacher-interact ai-interact about-interact; do
  node _tools/$t.mjs         # 8 套页面级断言冒烟
done
node _tools/file-protocol-smoke.mjs  # file:// 协议专项（无需起服务器，专守蓝点回退）
node _tools/cmp-shoot.mjs    # 重拍 shots/cmp/ 下 16 张对照截图
```

### 点景抠白管线（为什么运行时不读像素）

`file://` 直开时本地图片对 canvas 属于跨源，`getImageData` 必抛 SecurityError，
点景曾因此全部回退成 ECharts 默认蓝色圆点。故抠白放在构建期：

```bash
node _tools/server.js                 # 先起 4610（构建需 http 同源，canvas 不被污染）
node _tools/build-cutouts.mjs         # 重生成 assets/img/extras/cutouts/*.png（13 张）
```

- 输入：`assets/img/extras/landmark-*.jpeg` 纯白底母版（seedream 生成，保留不删）
- 算法：256px 降采样，`min(r,g,b)≥245` 全透、225–245 渐变保边、其余不透明
- 运行时只以 `image://assets/img/extras/cutouts/xxx.png` 相对路径加载，
  不做任何像素读取，`file://` 与 http 双协议表现一致；新增点景母版后需重跑本构建

### 点景位置模型（质心居中，无偏移字段）

点景插画**一律对准所属城市的 GeoJSON 质心正中央**，data.js 的 LANDMARKS 表
不含 dx/dy 等位置字段——手工偏移曾让图标漂到邻市甚至海上（滨州亭 dx=-0.95 跑到
德州），固定质心后位置只随地图投影变化，杜绝漂移。配套约定：

- 市名标签：点景城市的 geo 标签让位，改由 scatter 系列标签显示在图标正下方
  （首页白字深绿影、地图页深绿字白影）；地图页点景城市不再画空心圆环，
  选中城市的点景隐藏、让位白色水滴 pin
- 窄屏密度：首页移动档 geo 收至 108% 并回中（防菏泽质心被画布边缘裁切），
  系列符号 22px、个别 19px；桌面 60px
- 回归：`interact.mjs` / `map-interact.mjs` 双探针——centerProbe 校验系列坐标
  严格等于质心（变异测试可抓），driftProbe 校验点在本市多边形内；
  `measure-landmarks.mjs` 出界内/边距/碰撞量化体检表

### 点景标签避让模型（labelPos 分档方向，图标不动字让开）

图标严格居中质心后，相邻市市名同挂图标下方会出现归属混淆——实测泰安 bottom
标签压入济宁图标 3~9px，桌面远看“泰安/济宁”像同属一片区域。data.js 的
LANDMARKS 表用可选 `labelPos: { desk, mobile }` 覆盖单个点景的标签方向
（缺省 bottom），取值经四方向（top/bottom/left/right）碰撞回溯求解：
障碍含他人图标矩形、geo 市名标签、pin 及其文字、画布边缘。现行分配——
泰安四组布局均为桌面 `right`/移动 `left`（南北向都撞，水平是唯一零碰撞
方向）；首页桌面济南 `top`；首页移动滨州/烟台 `top`；济宁四组均 bottom。
首页移动 10 点景挤在 212px 宽画布，仅存“济南标签压泰安图标边缘”1 处
密度极限残余，在 interact.mjs 以白名单显式锁定。回归：两套件 labelProbe
按真实渲染的 position 算标签框做碰撞检测（变异测试可抓，摘掉 labelPos
即报“泰安标签压济宁图标”）+ labelPosOf 结构断言方向。

### 点景交互模型（装饰系列全 silent，悬停只认 geo）

ECharts 对 `image://` 符号按**包含透明留白的整个矩形**做命中检测，而点景热区
普遍越入市界（实测泰安碑伸进济宁、济宁像伸进枣庄、淄博跨滨州/济南/潍坊），
曾导致鼠标在邻市境内同时触发 geo 区域与点景两个 hover——看起来像“一次选中
两个市”。约定：首页点景系列、地图页点景/空心环/选中 pin 三个系列一律
`silent: true`，纯装饰不接收指针事件，事件穿透给下方 geo 区域——地图上每个
像素只归属其地理所在市；标签与 pin 涟漪等渲染不受 silent 影响。地图页点击
选城因此只监听 `componentType === 'geo'`。回归：两套件的 silentProbe（结构
断言全系列 silent，变异测试可抓）+ hoverExclusive（真实鼠标沿泰安-济宁质心
连线落停 7 点，零系列事件、每点至多一个 geo）+ 地图页点景像素穿透点击选城。

## 设计约定

- **色板**：墨青主品牌 `#1f557a`、青绿地图 `#358a7a`、朱砂印章 `#c8402f`、茶金 `#b98a48`、宣纸底 `#f9f4e8`。
- **字体**：毛笔标题走 Ma Shan Zheng 子集，未命中字符（含拉丁字母如“AI”）回退系统无衬线/隶书楷体；正文走系统无衬线栈。
- **断点**：`≤1360` 头部压缩、`≤1280` 三栏页降双栏、`≤1180` 侧栏下沉、`≤860` 移动模式（底部 TabBar、卡片横滑、面板纵排）。
- **图标**：全部内联 SVG 描边图标（`common.js` 的 `QL_ICONS`），无图标字体/图片依赖。
- **未铺页面入口**统一 `data-pending="页面名"`，点击弹 toast，不出现死链。
- **移动端防溢出**：网格/弹性项显式 `min-width:0`，flex 列交叉轴 stretch 场景叠加
  `width/max-width:100%`；横滑容器负 margin 的滚动泄漏在 `main` 上用 `overflow-x:clip` 截断
  （桌面端不启用，避免破坏 sticky 侧栏）。

## 页面交付清单

| 原型 | 页面 | 状态 |
|---|---|---|
| 齐鲁拾遗3.jpg / 手机版1 | 首页 `index.html` | ✅ 已交付（桌面+移动响应式） |
| 手机版2（桌面适配） | 文化地图 `map.html` | ✅ 已交付 |
| 手机版3（桌面适配） | 文化条目列表 `entries.html` | ✅ 已交付 |
| 齐鲁拾遗4.jpg / 手机版4 | 条目详情 `entry.html` | ✅ 已交付 |
| 齐鲁拾遗1.jpg / 手机版6 | 学生成果 `works.html` | ✅ 已交付（ECharts 四图） |
| 齐鲁拾遗2.jpg / 手机版5 | 教师策展工作台 `teacher.html` | ✅ 已交付（桌面/移动双看板） |
| 齐鲁拾遗6.jpg（无移动稿） | AI 助手 `ai.html` | ✅ 已交付（对话流/四 Tab 侧栏，移动自适应） |
| 齐鲁拾遗5.jpg / 手机版7 | 关于我们 `about.html` | ✅ 已交付 |

八屏全部交付。回归口径：8 套页面级冒烟全绿，`patrol.mjs` 8 页 × 5 视口
（1536/1280/860/768/390）零横向溢出、零 console error；对照截图见 `_tools/shots/cmp/`。
