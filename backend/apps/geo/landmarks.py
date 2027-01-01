"""城市地标图标（地图点景）的共享约定。

内置图库与前端 `components/maps/InkMap/layers/landmarks.ts` 的 LANDMARK_PRESETS 逐键同构，
图片本体打包在前端；后端只保存 preset_key 并做白名单校验，避免任意字符串落库。
"""

from __future__ import annotations

# 内置地标图库：key → 中文名（前端按 key 解析打包资源，后端仅校验）
LANDMARK_PRESETS: dict[str, str] = {
    "hall": "泉城大殿",
    "skyline": "滨海天际线",
    "red-pavilion": "海上红阁",
    "temple": "泰山古寺",
    "statue": "先贤石像",
    "courtyard": "沂蒙院落",
    "village": "胶东石屋",
    "pavilion": "河畔小亭",
    "pottery": "龙山黑陶",
    "lighthouse": "烟台灯塔",
    "monument": "五岳独尊",
    "peony": "曹州牡丹",
    "pagoda": "古塔",
}

# 市名标签相对图标的位置；空串表示 ECharts 默认（下方）
LABEL_POSITIONS: tuple[str, ...] = ("top", "bottom", "left", "right")

# 每个城市「同一端启用态」仅允许一个图标；桌面端与移动端各自独立占位
