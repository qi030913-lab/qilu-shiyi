# -*- coding: utf-8 -*-
"""
首页视觉素材提取（可复现）
================================
输入：步履中国参考页面/步履中国参考页面/齐鲁拾遗3.jpg （1536×1024 合成稿）
输出：src/assets/images/home/*.webp

素材清单：
1. hero-bg.webp  —— Hero 全幅山水（y0-240）：左右两翼保留清晰实景（五岳独尊古建 /
   海上亭台天际线），中央标题区与所有设计稿 baked 文字回贴柔雾，顶部天光幕保证导航对比。
2. board-bg.webp —— 看板区山水底图（y350-832）：设计稿自带的绿色地图与白卡全部雾化，
   仅保留左右边缘淡山/海景剪影，中央留柔雾承载 App 自己的 ECharts 水墨地图；
   顶部与 hero 同色雾衔接、底部渐隐入宣纸页底色。
3. 七大分类封面 cat-*.webp（只取照片区）+ 3 张条目条带备用图。
仅依赖 Pillow + numpy，不联网、不调用外部服务。
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = os.path.join(os.path.dirname(__file__), "..", "..", "步履中国参考页面",
                   "步履中国参考页面", "齐鲁拾遗3.jpg")
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "assets", "images", "home")
os.makedirs(OUT, exist_ok=True)

img = Image.open(SRC).convert("RGB")
W, H = img.size
assert (W, H) == (1536, 1024), f"unexpected source size {(W, H)}"

PAPER = (249, 244, 232)   # $color-paper-100 页面底色
MIST = (236, 243, 248)    # hero 底缘 / board 顶缘统一雾色，保证分类卡缝隙处无接缝
SKY = (240, 246, 250)     # 中央天光


def save_webp(im: Image.Image, name: str, quality: int = 84, width: int | None = None) -> str:
    if width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    path = os.path.join(OUT, name)
    im.save(path, "WEBP", quality=quality, method=6)
    print(f"  {name:24s} {im.width}x{im.height}  {os.path.getsize(path)//1024} KB")
    return path


def solid_fade_mask(size, solid_box, fade_box, horizontal=True):
    """solid_box 内全不透明，向 fade_box 边界线性渐隐为 0 的 L 蒙版。"""
    m = Image.new("L", size, 0)
    d = ImageDraw.Draw(m)
    d.rectangle(solid_box, fill=255)
    x0, y0, x1, y1 = fade_box
    if horizontal:
        for x in range(x0, x1):
            d.line([(x, 0), (x, size[1])], fill=int(255 * (x1 - x) / max(1, x1 - x0)))
    else:
        for y in range(y0, y1):
            d.line([(0, y), (size[0], y)], fill=int(255 * (y1 - y) / max(1, y1 - y0)))
    return m


def feather_rects(size, zones, blur=22):
    """多个矩形合并后整体羽化，得到无痕雾化贴入蒙版。"""
    m = Image.new("L", size, 0)
    d = ImageDraw.Draw(m)
    for z in zones:
        d.rectangle(z, fill=255)
    return m.filter(ImageFilter.GaussianBlur(blur))


def edge_fade(size, top=0, bottom=0, color=MIST):
    """顶/底边缘向指定纯色的线性渐变层（RGB + L 蒙版）。"""
    layer = Image.new("RGB", size, color)
    mask = Image.new("L", size, 0)
    d = ImageDraw.Draw(mask)
    if top:
        for y in range(top):
            d.line([(0, y), (size[0], y)], fill=int(255 * (1 - y / top)))
    if bottom:
        for y in range(bottom):
            d.line([(0, size[1] - 1 - y), (size[0], size[1] - 1 - y)],
                   fill=int(255 * (y + 1) / bottom))
    return layer, mask


def scale_mask(mask: Image.Image, factor: float) -> Image.Image:
    """蒙版整体透明度缩放（同一形状做二次弱贴合用）。"""
    arr = np.asarray(mask).astype(np.float32) * factor
    return Image.fromarray(arr.clip(0, 255).astype(np.uint8), "L")


# ---------------------------------------------------------------- 1. Hero 全幅山水
HERO_H = 226


def build_hero() -> Image.Image:
    band = img.crop((0, 0, W, HERO_H))
    bw, bh = band.size
    mist = band.filter(ImageFilter.GaussianBlur(28))
    deep_mist = band.filter(ImageFilter.GaussianBlur(48))
    canvas = mist.copy()

    # 左清晰翼：五岳独尊石碑 + 古建 + 松（x0..470），右缘 350→470 羽化入雾
    left = band.crop((0, 0, 470, bh))
    canvas.paste(left, (0, 0), solid_fade_mask((470, bh), (0, 0, 350, bh), (350, 0, 470, bh)))

    # 右清晰翼：海上亭台 + 天际线（x1050..1536），左缘 1050→1175 由雾渐显
    rx0 = 1050
    right = band.crop((rx0, 0, bw, bh))
    rm = Image.new("L", right.size, 0)
    rd = ImageDraw.Draw(rm)
    rd.rectangle((1175 - rx0, 0, right.width, bh), fill=255)
    for x in range(0, 1175 - rx0):
        rd.line([(x, 0), (x, bh)], fill=int(255 * x / (1175 - rx0)))
    canvas.paste(right, (rx0, 0), rm)

    # 设计稿 baked 文字/控件区：先重度雾化，再叠同形天光色，双重保证无字形鬼影
    text_zones = [
        (16, 0, 438, 112),       # 左上品牌字 + 徽章
        (382, 6, 1012, 62),      # 顶部中央导航
        (1022, 2, 1524, 72),     # 搜索框 / 登录 / 注册
        (530, 46, 1040, 224),    # 中央毛笔主标题 + slogan + 副标（含右缘残笔）
        (1140, 84, 1524, 224),   # 右侧竖排诗（顶沿让出远山尖）
    ]
    erase = feather_rects(band.size, text_zones, blur=24)
    canvas = Image.composite(deep_mist, canvas, erase)
    # 深色毛笔字/控件鬼影需要接近实色的天光替换，仅靠羽化边缘与环境融合
    canvas = Image.composite(Image.new("RGB", band.size, SKY), canvas, scale_mask(erase, 0.92))

    # 内缩实色天光二遍擦：羽化大区负责融合，内缩小区满强度兜底，彻底消灭字形残影
    inset_zones = [
        (76, 12, 404, 96),       # 品牌字内部
        (420, 12, 980, 54),      # 导航内部
        (1060, 8, 1492, 58),     # 搜索/登录/注册内部
        (560, 72, 1010, 200),    # 主标题内部
        (1180, 100, 1500, 206),  # 竖排诗内部
    ]
    solid = feather_rects(band.size, inset_zones, blur=12)
    canvas = Image.composite(Image.new("RGB", band.size, SKY), canvas, solid)

    # 回贴海上亭台 + 海面（诗区被天光抹除后补回山海水气）；
    # 只取 y140 以下、x1340 以内，避开斜排诗句末行，顶/右双羽化融入天光
    patch = band.crop((1080, 140, 1340, 226)).filter(ImageFilter.GaussianBlur(10))
    pw, ph = patch.size
    pm = solid_fade_mask((pw, ph), (0, 0, pw - 60, ph), (pw - 60, 0, pw, ph))
    top_fade = Image.new("L", (pw, ph), 0)
    td = ImageDraw.Draw(top_fade)
    for y in range(30):
        td.line([(0, y), (pw, y)], fill=int(255 * y / 30))
    td.rectangle((0, 30, pw, ph), fill=255)
    pm = Image.fromarray(np.minimum(np.asarray(pm), np.asarray(top_fade)))
    canvas.paste(patch, (1080, 140), pm)

    # 中央柔白天光（轻量，保留远山层次）
    glow = Image.new("L", band.size, 0)
    ImageDraw.Draw(glow).ellipse((420, -70, 1160, 250), fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(70))
    canvas = Image.composite(Image.new("RGB", band.size, SKY), canvas, glow)

    # 顶部天光幕：透明导航上的深色文字需要稳定对比
    veil = Image.new("RGB", band.size, (239, 245, 249))
    vmask = Image.new("L", band.size, 0)
    vd = ImageDraw.Draw(vmask)
    for y in range(96):
        vd.line([(0, y), (bw, y)], fill=int(58 * (1 - y / 96)))
    canvas = Image.composite(veil, canvas, vmask)

    return canvas


# ---------------------------------------------------------------- 2. 看板区山水底图
BOARD_BOX = (0, 350, W, 832)


def build_board() -> Image.Image:
    band = img.crop(BOARD_BOX)
    bw, bh = band.size
    # 设计稿此带自带蓝调山水（顶部远山、右侧蓝海、底部云气），中度模糊保留水彩气质
    canvas = band.filter(ImageFilter.GaussianBlur(22))

    # 中央设计稿绿色地图：天光雾化抹掉 baked 地图与城市标注，保留淡蓝水彩底，
    # 承载 App 自己的 ECharts 水墨地图
    center = feather_rects(band.size, [(296, -40, 1214, bh + 40)], blur=72)
    canvas = Image.composite(Image.new("RGB", band.size, (238, 246, 250)), canvas, scale_mask(center, 0.7))
    core = feather_rects(band.size, [(370, -20, 1140, bh + 20)], blur=44)
    canvas = Image.composite(Image.new("RGB", band.size, (244, 249, 252)), canvas, scale_mask(core, 0.4))

    # 左右白卡列（筛选/数据栏）：六成雾面消除卡片文字，余四成透出淡山纹理
    sides = feather_rects(band.size, [
        (-30, -30, 348, bh + 30),
        (1162, -30, bw + 30, bh + 30),
    ], blur=38)
    canvas = Image.composite(Image.new("RGB", band.size, (243, 248, 251)), canvas, scale_mask(sides, 0.6))

    # 地图上的竖排题字「一图阅齐鲁 拾遗见山河」与 地图/卫星 切换钮：定点实色擦除
    poem = feather_rects(band.size, [(920, 300, 1180, 430)], blur=20)
    canvas = Image.composite(Image.new("RGB", band.size, SKY), canvas, scale_mask(poem, 0.85))
    poem_core = feather_rects(band.size, [(950, 315, 1155, 410)], blur=10)
    canvas = Image.composite(Image.new("RGB", band.size, SKY), canvas, poem_core)
    toggle = feather_rects(band.size, [(970, 425, 1170, bh + 10)], blur=14)
    canvas = Image.composite(Image.new("RGB", band.size, (241, 247, 250)), canvas, toggle)

    # 两翼窄边贴回轻模糊实景（白卡分别起于 x42 / 止于 x1494，条带只取 64px 避免吸入卡片）
    soft = band.filter(ImageFilter.GaussianBlur(7))
    sw = 64
    left_strip = soft.crop((0, 0, sw, bh))
    lm = scale_mask(solid_fade_mask((sw, bh), (0, 0, 34, bh), (34, 0, sw, bh)), 0.92)
    canvas.paste(left_strip, (0, 0), lm)
    rx = bw - sw
    right_strip = soft.crop((rx, 0, bw, bh))
    rmask = Image.new("L", (sw, bh), 0)
    rd = ImageDraw.Draw(rmask)
    rd.rectangle((36, 0, sw, bh), fill=int(255 * 0.92))
    for x in range(36):
        rd.line([(x, 0), (x, bh)], fill=int(255 * 0.92 * x / 36))
    canvas.paste(right_strip, (rx, 0), rmask)

    # 顶缘接 hero 同色雾；底缘渐隐入宣纸色，条目条带自然换纸底
    top_edge, top_mask = edge_fade(band.size, top=30)
    canvas = Image.composite(top_edge, canvas, top_mask)
    paper_layer = Image.new("RGB", band.size, PAPER)
    pmask = Image.new("L", band.size, 0)
    pd = ImageDraw.Draw(pmask)
    for y in range(64):
        pd.line([(0, bh - 1 - y), (bw, bh - 1 - y)], fill=int(255 * (y + 1) / 64))
    canvas = Image.composite(paper_layer, canvas, pmask)
    return canvas


# ---------------------------------------------------------------- 3. 分类封面（只取照片区，y 收紧到 303）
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
    print("-> Hero / board backgrounds")
    save_webp(build_hero(), "hero-bg.webp", quality=86, width=1536)
    save_webp(build_board(), "board-bg.webp", quality=84, width=1536)

    print("-> 7 category covers")
    for key, (x0, x1) in zip(CAT_KEYS, CAT_X):
        save_webp(img.crop((x0, CAT_Y[0], x1, CAT_Y[1])), f"cat-{key}.webp", 84, 360)

    print("-> 3 alternates")
    for key, box in ALT.items():
        save_webp(img.crop(box), f"cat-{key}.webp", 84, 600)

    # 联系表供人工核验（dev 产物，放到 frontend/.extract/ 下，不进 src/assets）
    debug_dir = os.path.join(os.path.dirname(__file__), "..", ".extract")
    os.makedirs(debug_dir, exist_ok=True)
    hero = Image.open(os.path.join(OUT, "hero-bg.webp"))
    board = Image.open(os.path.join(OUT, "board-bg.webp"))
    sheet_h = hero.height + board.height + 300
    sheet = Image.new("RGB", (1536, sheet_h), (245, 242, 234))
    sheet.paste(hero, (0, 0))
    sheet.paste(board, (0, hero.height))
    x = 12
    for key in CAT_KEYS:
        t = Image.open(os.path.join(OUT, f"cat-{key}.webp"))
        t = t.resize((200, round(200 * t.height / t.width)))
        sheet.paste(t, (x, hero.height + board.height + 12))
        ImageDraw.Draw(sheet).text((x + 4, hero.height + board.height + 18 + t.height), key, fill=(20, 40, 55))
        x += 218
    sheet.save(os.path.join(debug_dir, "home-contact-sheet.webp"), "WEBP", quality=80)
    print("-> contact sheet (.extract/home-contact-sheet.webp)")


if __name__ == "__main__":
    main()
