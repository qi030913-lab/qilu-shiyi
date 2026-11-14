# -*- coding: utf-8 -*-
"""
首页视觉素材提取（可复现）
================================
输入：步履中国参考页面/步履中国参考页面/齐鲁拾遗3.jpg （1536×1024 合成稿）
输出：src/assets/images/home/*.webp

策略：
1. Hero 山水背景：整幅高斯模糊得到“雾感底片”，再把无文字的左侧（五岳独尊古建）、
   右侧（海上亭台）清晰实景以水平羽化蒙版贴回；中央保留柔雾，正好承载 App 重绘的主标题。
   顶部导航带、左上角品牌字、右侧竖排诗统一回贴雾感底片，杜绝任何残留字形/涂抹方块。
2. 七大分类封面：按像素检测得到的卡片照片坐标精确裁剪（只取照片，不含卡片文字），
   LANCZOS 放大到 retina 宽度。
3. 3 张差异化备用图（庙会夜景 / 渔民号子 / 泰山奶奶壁画），供首页条目条带 1:1 还原参考稿。
仅依赖 Pillow，不联网、不调用外部服务。
"""
import os
from PIL import Image, ImageDraw, ImageFilter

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


def left_solid_mask(width, height, fade_from, fade_to):
    """左实右雾：x<fade_from 全不透明，fade_from→fade_to 渐隐为透明。"""
    m = Image.new("L", (width, height), 0)
    d = ImageDraw.Draw(m)
    d.rectangle((0, 0, fade_from, height), fill=255)
    for x in range(fade_from, fade_to):
        d.line([(x, 0), (x, height)], fill=int(255 * (fade_to - x) / (fade_to - fade_from)))
    return m


# ---------------------------------------------------------------- 1. Hero 背景
def build_hero() -> Image.Image:
    band = img.crop((0, 0, W, 234))
    bw, bh = band.size
    mist = band.filter(ImageFilter.GaussianBlur(30))           # 雾感底片：重度雾化，无任何可读字形

    canvas = mist.copy()

    # 左清晰翼：五岳独尊石碑 + 古建 + 松（x0..470），右缘 350→470 羽化入雾
    left = band.crop((0, 0, 470, bh))
    canvas.paste(left, (0, 0), left_solid_mask(470, bh, 350, 470))

    # 右清晰翼：海上亭台 + 天际线 + 海面（x1050..1536），左缘 1050→1175 由雾渐显
    rx0 = 1050
    right = band.crop((rx0, 0, bw, bh))
    rm = Image.new("L", right.size, 0)
    rd = ImageDraw.Draw(rm)
    rd.rectangle((1175 - rx0, 0, right.width, bh), fill=255)
    for x in range(0, 1175 - rx0):
        rd.line([(x, 0), (x, bh)], fill=int(255 * x / (1175 - rx0)))
    canvas.paste(right, (rx0, 0), rm)

    # 文字残留区统一回贴雾感底片（羽化矩形），确保无字形
    cover = Image.new("L", band.size, 0)
    cd = ImageDraw.Draw(cover)
    zones = [
        (0, 0, bw, 66),          # 顶部导航整条（App 头部重绘）
        (44, 56, 505, 100),      # 左上品牌字
        (1110, 40, 1510, 210),   # 右侧竖排诗（天空区，雾化无痕）
    ]
    for z in zones:
        cd.rectangle(z, fill=255)
    cover = cover.filter(ImageFilter.GaussianBlur(16))
    canvas = Image.composite(mist, canvas, cover)

    # 中央柔白天光：压平主标题位置的雾团，让 App 重绘的毛笔字更聚焦
    glow = Image.new("L", band.size, 0)
    gd = ImageDraw.Draw(glow)
    gd.ellipse((430, -70, 1150, 250), fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(60))
    sky = Image.new("RGB", band.size, (244, 248, 251))
    canvas = Image.composite(sky, canvas, glow)

    # 顶部极淡天光幕，保证透明导航上的深色文字对比
    veil = Image.new("RGB", band.size, (239, 245, 249))
    topfade = Image.new("L", band.size, 0)
    vd = ImageDraw.Draw(topfade)
    for y in range(0, 110):
        vd.line([(0, y), (bw, y)], fill=int(60 * (1 - y / 110)))
    canvas = Image.composite(veil, canvas, topfade)
    return canvas


# ---------------------------------------------------------------- 2. 分类封面（只取照片区，y 收紧到 303）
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
    print("-> Hero")
    save_webp(build_hero(), "hero-bg.webp", quality=86, width=1536)

    print("-> 7 category covers")
    for key, (x0, x1) in zip(CAT_KEYS, CAT_X):
        save_webp(img.crop((x0, CAT_Y[0], x1, CAT_Y[1])), f"cat-{key}.webp", 84, 360)

    print("-> 3 alternates")
    for key, box in ALT.items():
        save_webp(img.crop(box), f"cat-{key}.webp", 84, 600)

    # 联系表供人工核验
    sheet = Image.new("RGB", (1536, 620), (245, 242, 234))
    sd = ImageDraw.Draw(sheet)
    sheet.paste(Image.open(os.path.join(OUT, "hero-bg.webp")), (0, 0))
    x = 12
    for key in CAT_KEYS:
        t = Image.open(os.path.join(OUT, f"cat-{key}.webp"))
        t = t.resize((200, round(200 * t.height / t.width)))
        sheet.paste(t, (x, 262))
        sd.text((x + 4, 268 + t.height + 4), key, fill=(20, 40, 55))
        x += 218
    x = 12
    for key in ALT:
        t = Image.open(os.path.join(OUT, f"cat-{key}.webp"))
        t = t.resize((320, round(320 * t.height / t.width)))
        sheet.paste(t, (x, 430))
        sd.text((x + 4, 436 + t.height + 4), key, fill=(20, 40, 55))
        x += 340
    sheet.save(os.path.join(OUT, "_contact_sheet.webp"), "WEBP", quality=80)
    print("-> contact sheet")


if __name__ == "__main__":
    main()
