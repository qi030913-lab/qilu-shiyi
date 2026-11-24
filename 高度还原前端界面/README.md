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
├── assets/
│   ├── css/
│   │   ├── tokens.css       # 国风设计令牌（与 frontend/src/styles/_variables.scss 同源）
│   │   ├── base.css         # reset、字体、按钮/chip/标签/卡片等通用件
│   │   ├── layout.css       # 顶栏、Hero、页脚、移动端 TabBar、Toast
│   │   └── home.css         # 首页：七分类/筛选/水墨地图/右栏数据/条目流
│   ├── js/
│   │   ├── common.js        # 内联 SVG 图标库（qlIcon）+ 全站公共交互
│   │   ├── data.js          # 全站 mock 数据（文案/数字对照原型，改内容只改这里）
│   │   └── home.js          # 首页渲染 + ECharts 水墨山东地图（气泡/涟漪地标/卫星切换）
│   ├── img/                 # seedream 生成素材（hero/7 分类/6 条目）+ 品牌徽章 SVG
│   ├── fonts/               # Ma Shan Zheng 毛笔子集 woff2（仅含静态文案用字，OFL）
│   ├── geo/                 # 山东 16 地市 GeoJSON（*.js 包装版供 file:// 使用）
│   └── vendor/echarts.min.js
└── _tools/                  # 开发工具（交付可保留可删）
    ├── server.js            # 零依赖静态服务器
    ├── shoot.mjs            # Playwright 双视口截图（复用 frontend 的 playwright 安装）
    ├── interact.mjs         # 交互冒烟（图层切换/chip/Tab/toast/多视口）
    └── shots/               # 截图产物
```

## 设计约定

- **色板**：墨青主品牌 `#1f557a`、青绿地图 `#358a7a`、朱砂印章 `#c8402f`、茶金 `#b98a48`、宣纸底 `#f9f4e8`。
- **字体**：毛笔标题走 Ma Shan Zheng 子集，未命中字符回退本机隶书/楷体；正文走系统无衬线栈。
- **断点**：`≤1360` 条目流降三列、`≤1180` 右栏下沉、`≤860` 移动模式（底部 TabBar、横滑分类/条目、隐藏筛选面板）。
- **图标**：全部内联 SVG 描边图标（`common.js` 的 `QL_ICONS`），无图标字体/图片依赖。
- **未铺页面入口**统一 `data-pending="页面名"`，点击弹 toast，不出现死链。

## 页面交付清单

| 原型 | 页面 | 状态 |
|---|---|---|
| 齐鲁拾遗3.jpg / 手机版1 | 首页 | ✅ 已交付（桌面+移动响应式） |
| 手机版2 | 文化地图页 | 待批次二 |
| 手机版3 | 文化条目列表 | 待批次二 |
| 齐鲁拾遗4.jpg / 手机版4 | 条目详情 | 待批次二 |
| 齐鲁拾遗1.jpg / 手机版6 | 学生成果 | 待批次二 |
| 齐鲁拾遗2.jpg / 手机版5 | 教师策展工作台 | 待批次二 |
| 齐鲁拾遗6.jpg | AI 助手 | 待批次二 |
| 齐鲁拾遗5.jpg / 手机版7 | 关于我们 | 待批次二 |
