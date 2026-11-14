# -*- coding: utf-8 -*-
"""
首页分类封面提取（可复现）
================================
输入：步履中国参考页面/步履中国参考页面/齐鲁拾遗3.jpg （1536×1024 合成稿）
输出：src/assets/images/home/ 下 7 张分类封面 + 3 张条目条带备用图（webp）

注意：Hero 与看板背景已改用 Seedream 无文字母版生产，见
      scripts/build-seedream-bg.py（hero-bg.webp / board-bg.webp）。
      本脚本不再生成背景图，请勿在此重新抠图覆盖。

仅依赖 Pillow，不联网、不调用外部服务。
"""
import os
from PIL import Image, ImageDraw

SRC = os.path.join(os.path.dirname(__file__), "..", "..", "步履中国参考页面",
                   "步履中国参考页面", "齐鲁拾遗3.jpg")
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "assets", "images", "home")
os.makedirs(OUT, exist_ok=True)

img = Image.open(SRC).convert("RGB")
W, H = img.size
assert (W, H) == (1536, 1024), f"unexpected source size {(W, H)}"


def save_webp(im: Image.Image, name: str, quality: int = 84, width: int | None = None) -> str:
    if width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    path = os.path.join(OUT, name)
    im.save(path, "WEBP", quality=quality, method=6)
    print(f"  {name:24s} {im.width}x{im.height}  {os.path.getsize(path)//1024} KB")
    return path


# 七大分类封面（只取照片区，y 收紧到 303，避开设计稿 baked 文字）
CAT_X = [(179, 332), (346, 501), (516, 672), (694, 846),
         (863, 1015), (1030, 1189), (1203, 1359)]
CAT_Y = (235, 303)
CAT_KEYS = ["festival", "food", "street", "dialect", "legend", "memory", "innovation"]

# 底部条目条带里 3 张与分类封面不同的备用图（首页条带 1:1 还原）
ALT = {
    "festival-2": (50, 875, 290, 948),
    "dialect-2": (767, 875, 1007, 948),
    "legend-2": (1007, 875, 1246, 948),
}


def main() -> None:
    print("-> 7 category covers")
    for key, (x0, x1) in zip(CAT_KEYS, CAT_X):
        save_webp(img.crop((x0, CAT_Y[0], x1, CAT_Y[1])), f"cat-{key}.webp", 84, 360)

    print("-> 3 alternates")
    for key, box in ALT.items():
        save_webp(img.crop(box), f"cat-{key}.webp", 84, 600)

    # 联系表供人工核验（dev 产物，输出到 frontend/.extract/ 下，不进 src/assets）
    debug_dir = os.path.join(os.path.dirname(__file__), "..", ".extract")
    os.makedirs(debug_dir, exist_ok=True)
    hero_path = os.path.join(OUT, "hero-bg.webp")
    board_path = os.path.join(OUT, "board-bg.webp")
    hero = Image.open(hero_path)
    board = Image.open(board_path)
    sheet_h = hero.height + board.height + 300
    sheet = Image.new("RGB", (1536, sheet_h), (245, 242, 234))
    sheet.paste(hero.resize((1536, round(1536 * hero.height / hero.width))), (0, 0))
    board_y = round(1536 * hero.height / hero.width)
    sheet.paste(board.resize((1536, round(1536 * board.height / board.width))), (0, board_y))
    x = 12
    for key in CAT_KEYS:
        t = Image.open(os.path.join(OUT, f"cat-{key}.webp"))
        t = t.resize((200, round(200 * t.height / t.width)))
        sheet.paste(t, (x, board_y + round(1536 * board.height / board.width) + 12))
        ImageDraw.Draw(sheet).text(
            (x + 4, board_y + round(1536 * board.height / board.width) + 18 + t.height),
            key, fill=(20, 40, 55),
        )
        x += 218
    sheet.save(os.path.join(debug_dir, "home-contact-sheet.webp"), "WEBP", quality=80)
    print("-> contact sheet (.extract/home-contact-sheet.webp)")


if __name__ == "__main__":
    main()
