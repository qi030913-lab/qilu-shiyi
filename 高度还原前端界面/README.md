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
├── index.html               # 首页（原型 齐鲁拾遗3.jpg / 手机版1.jpg）
├── map.html                 # 文化地图（手机版2，桌面适配；ECharts 水墨山东地图）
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
│   ├── img/                 # seedream 生成素材（hero/7 分类/6 条目）+ 品牌徽章 SVG
│   ├── fonts/               # Ma Shan Zheng 毛笔子集 woff2（仅含静态文案用字，OFL）
│   ├── geo/                 # 山东 16 地市 GeoJSON（*.js 包装版供 file:// 使用）
│   └── vendor/echarts.min.js
└── _tools/                  # 开发工具（交付可保留可删）
    ├── server.js            # 零依赖静态服务器（端口 4610）
    ├── shoot.mjs            # Playwright 三视口截图（桌面 1440 / 移动 390 整页+首屏）
    ├── interact.mjs         # 首页探针式冒烟（输出 JSON 汇总）
    ├── *-interact.mjs       # 其余 6 页断言式冒烟（含四视口横向溢出检查）
    └── shots/               # 截图产物
```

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

八屏全部交付，七套冒烟（首页探针 + 六页断言，含 1440/1280/768/390 四视口横向溢出检查）全绿。
