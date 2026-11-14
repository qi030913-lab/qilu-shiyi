# -*- coding: utf-8 -*-
"""
Seedream 水墨山水背景生产脚本
================================
输入：步履中国参考页面/步履中国参考页面/seedream-素材/15-hero-bg-tall.jpeg
      （2560×1080，doubao-seedream-5.0-pro 以「背景图.png」为参考图生图扩高的
        无文字干净母版：顶部淡青天空、左泰山古建松崖 / 中央云海留白 /
        右海面亭阁与城市天际线、底部云海前景）
输出：src/assets/images/home/
      - hero-bg.webp  ：Hero 全幅山水（轻顶幕保证透明导航对比，其余保持原画）
      - board-bg.webp ：看板区雾化山水（重模糊 + 天光提亮 + 顶雾/底宣纸渐隐）

为什么不用同目录「背景图.png」：那张是在母版上二次排版的横幅（2265×353，
6.42:1），品牌字、主标题、竖排诗均已烤入位图，而 App 的 AppHeader / Hero
会重绘全部文字，直接使用会文字叠印；且其高度仅 353px，无法覆盖 Hero+看板
的画幅。故以它为参考让 Seedream 纵向扩图并净化文字，得到 2.37:1 的干净母版。

仅依赖 Pillow + numpy，不联网。
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..")
SRC = os.path.join(
    ROOT, "..", "步履中国参考页面", "步履中国参考页面",
    "seedream-素材", "15-hero-bg-tall.jpeg",
)
OUT = os.path.join(ROOT, "src", "assets", "images", "home")
os.makedirs(OUT, exist_ok=True)

PAPER = (249, 244, 232)   # $color-paper-100 页面底色（与 HomeView 条带区换纸底衔接）
MIST = (236, 243, 248)    # HomeView `.home-stage` 统一雾色
SKY = (240, 246, 250)     # 中央天光

img = Image.open(SRC).convert("RGB")
W, H = img.size
assert (W, H) == (2560, 1080), f"unexpected source size {(W, H)}"


def save_webp(im: Image.Image, name: str, quality: int, width: int) -> str:
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    path = os.path.join(OUT, name)
    im.save(path, "WEBP", quality=quality, method=6)
    print(f"  {name:16s} {im.width}x{im.height}  {os.path.getsize(path)//1024} KB")
    return path


def scale_mask(mask: Image.Image, factor: float) -> Image.Image:
    arr = np.asarray(mask).astype(np.float32) * factor
    return Image.fromarray(arr.clip(0, 255).astype(np.uint8), "L")


def build_hero() -> Image.Image:
    """Hero 背景：原画只加一层轻顶幕，导航深色文字在任何画幅下都有稳定对比。"""
    canvas = img.copy()

    veil = Image.new("RGB", canvas.size, (239, 245, 249))
    vmask = Image.new("L", canvas.size, 0)
    vd = ImageDraw.Draw(vmask)
    for y in range(180):
        vd.line([(0, y), (W, y)], fill=int(54 * (1 - y / 180)))
    canvas = Image.composite(veil, canvas, vmask)
    return canvas


def build_board() -> Image.Image:
    """看板背景：重模糊山水 + 轻度天光提亮，保留山/海色相与层峦剪影。"""
    blur = img.filter(ImageFilter.GaussianBlur(34))

    # 整体向天光色提亮 ~26%：抹平房屋松针等细碎纹理，但保住青山与碧海的色彩
    mist_layer = Image.new("RGB", img.size, MIST)
    canvas = Image.composite(mist_layer, blur, Image.new("L", img.size, int(255 * 0.26)))

    # 中央云海补一团淡天光，承载 ECharts 水墨地图（弱强度，不吞掉两侧山景）
    glow = Image.new("L", img.size, 0)
    ImageDraw.Draw(glow).ellipse((W * 0.22, -H * 0.2, W * 0.78, H * 0.95), fill=90)
    glow = glow.filter(ImageFilter.GaussianBlur(180))
    canvas = Image.composite(Image.new("RGB", img.size, SKY), canvas, scale_mask(glow, 0.5))

    # 顶缘统一雾色：与 Hero 底缘 / .home-stage 底色无缝交接
    top = Image.new("RGB", img.size, MIST)
    tmask = Image.new("L", img.size, 0)
    td = ImageDraw.Draw(tmask)
    for y in range(90):
        td.line([(0, y), (W, y)], fill=int(255 * (1 - y / 90)))
    canvas = Image.composite(top, canvas, tmask)

    # 底缘渐隐入宣纸色：条目条带区自然换纸底
    paper = Image.new("RGB", img.size, PAPER)
    pmask = Image.new("L", img.size, 0)
    pd = ImageDraw.Draw(pmask)
    for y in range(150):
        pd.line([(0, H - 1 - y), (W, H - 1 - y)], fill=int(255 * (y + 1) / 150))
    canvas = Image.composite(paper, canvas, pmask)
    return canvas


if __name__ == "__main__":
    print("-> Seedream 山水背景（母版 2560x1080）")
    save_webp(build_hero(), "hero-bg.webp", quality=86, width=1920)
    save_webp(build_board(), "board-bg.webp", quality=84, width=1920)
