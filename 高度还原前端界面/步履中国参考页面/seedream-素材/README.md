# 齐鲁拾遗 · Seedream 生成素材

基于 `齐鲁拾遗3.jpg` 首页设计稿，通过 `byted-ark-seedream-skill`（火山方舟 AgentPlan 图片接口）生成。
生成日期：2026-11-14。全部图片无水印。

## 模型说明

- 主背景：`doubao-seedream-5.0-pro`（高精度横幅场景）
- 13 张素材：`doubao-seedream-5-0-flash`
- 注：当前已发布模型配置中无 Seedream 5.5，5.0 Pro/Flash 为可用的最新两代模型（Lite 已下线）。
- 配置来源：skill 内置配置（本机无 lark-cli，未能同步飞书远端表，不影响生成）。

## 文件清单（15 张）

| 文件 | 尺寸 | 模型 | 对设计稿的用途 |
|---|---|---|---|
| `01-hero-bg.jpeg` | 2560×1080 | Pro | 首页顶部水墨山水横幅背景（左泰山古建、中部云海留白、右海面亭阁与城市天际线） |
| `02-cat-festival.jpeg` | 1600×900 | Flash | 分类卡「岁时礼俗」春节庙会红灯笼（首版牌楼牌匾出现乱码，已无文字重生成） |
| `03-cat-food.jpeg` | 1600×900 | Flash | 分类卡「老家味道」山东早餐（肉粥、包子、煎饼、咸菜） |
| `04-cat-street.jpeg` | 1600×900 | Flash | 分类卡「街头巷尾」黄昏老城古街 |
| `05-cat-dialect.jpeg` | 1600×900 | Flash | 分类卡「齐鲁乡音」旧书毛笔书法静物 |
| `06-cat-legend.jpeg` | 1600×900 | Flash | 分类卡「信仰传说」古树石造像 |
| `07-cat-memory.jpeg` | 1600×900 | Flash | 分类卡「故园记忆」北方石头老屋 |
| `08-cat-innovation.jpeg` | 1600×900 | Flash | 分类卡「文化两创」VR 全息文物与古建 |
| `09-entry-jinan-fair.jpeg` | 1600×900 | Flash | 精选条目「济南的趵突泉庙会」夜景灯影 |
| `10-entry-linyi-satang.jpeg` | 1600×900 | Flash | 精选条目「临沂糁汤的家乡味」 |
| `11-entry-qingdao-street.jpeg` | 1600×900 | Flash | 精选条目「青岛老街的百年记忆」 |
| `12-entry-fishermen.jpeg` | 1600×900 | Flash | 精选条目「渔民号子：黄海的回声」 |
| `13-entry-taishan-goddess.jpeg` | 1600×900 | Flash | 精选条目「泰山奶奶的传说」工笔重彩壁画风 |
| `14-entry-yimeng-village.jpeg` | 1600×900 | Flash | 精选条目「我的故乡：沂蒙山村」金秋石屋 |
| `15-hero-bg-tall.jpeg` | 2560×1080 | Pro | 现行首页背景母版。以 `背景图.png`（2265×353，6.42:1 烤入文字横幅）为参考图做图生图纵向扩高至 2.37:1，并净化全部烤入文字/印章；构图与 01 同源，天空与云海纵深感更强 |

## 目录说明

- 根目录 15 个 `.jpeg`：按用途重命名的正式素材，可直接取用。
- `manifest.json`：每张图的标题、提示词、模型、尺寸、原始资源 URL 与生成状态。
- `2026-11-14/`：skill 原始下载文件（`seedream_<时间戳>_1.jpg`）及逐次 metadata，含完整请求记录，作为留档。
- `batch-generate.mjs`：批量生成驱动脚本，可改提示词后重跑。
- `extend-bg.mjs`：15 号母版的图生图扩高驱动（参考图走 data URI，受 Windows 命令行长度限制需先压缩）。
- `_make_ref.py` / `_ref-768.jpg`：把 `背景图.png` 压成 768×120 q70 JPEG 的一次性预处理脚本及其产物，供 `extend-bg.mjs` 读取。

## 接入前端的建议路径

前端现有素材位于 `frontend/src/assets/images/home/`（webp 格式，命名为 `hero-bg.webp`、`cat-*.webp` 等）。
接入时建议将本目录 jpeg 压缩转换为 webp 后按同名替换，例如：
`01-hero-bg.jpeg → hero-bg.webp`、`02-cat-festival.jpeg → cat-festival.webp`。
URL 签名链接 24 小时过期，长期保存以本地文件为准。
