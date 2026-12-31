"""点景插画素材归一化：裁掉透明留白后统一视觉尺寸，避免同一 symbolSize 下有的图标大有的小。

做法：
1. 按 alpha 通道包围盒裁出有效内容；
2. 等比缩放到「最长边 = TARGET」；
3. 居中贴回 256×256 透明画布；
4. 首次运行时把原图备份到 landmarks-origin/（已存在则不覆盖）。
"""

from __future__ import annotations

import shutil
from pathlib import Path

from PIL import Image

CANVAS = 256
TARGET = 208  # 最长边占画布约 81%，四周留出统一呼吸边

ROOT = Path(__file__).resolve().parents[1]
LANDMARKS = ROOT / "frontend" / "src" / "assets" / "images" / "landmarks"
BACKUP = LANDMARKS.parent / "landmarks-origin"


def normalize(path: Path) -> tuple[tuple[int, int], tuple[int, int]]:
    img = Image.open(path).convert("RGBA")
    bbox = img.getchannel("A").getbbox()
    if bbox is None:
        raise ValueError(f"纯透明图片：{path.name}")
    content = img.crop(bbox)
    w, h = content.size
    scale = TARGET / max(w, h)
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    resized = content.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.alpha_composite(resized, ((CANVAS - nw) // 2, (CANVAS - nh) // 2))
    canvas.save(path, optimize=True)
    return (w, h), (nw, nh)


def main() -> None:
    files = sorted(LANDMARKS.glob("*.png"))
    if not files:
        raise SystemExit(f"未找到素材：{LANDMARKS}")
    BACKUP.mkdir(parents=True, exist_ok=True)
    for f in files:
        bak = BACKUP / f.name
        if not bak.exists():
            shutil.copy2(f, bak)
        old, new = normalize(f)
        print(f"{f.name:<28} 内容 {old[0]}x{old[1]} → {new[0]}x{new[1]}（最长边 {TARGET}）")


if __name__ == "__main__":
    main()
