# -*- coding: utf-8 -*-
"""山东省卫星底图生成器：下载 ArcGIS World Imagery 瓦片 → 拼接 → 调色 → 重采样。

产出：
  prototype/assets/satellite.jpg                等经纬（线性纬度）版，原型与前端共用同一地理映射
  frontend/src/assets/images/map/satellite-texture.jpg  前端资产（同图，压缩档）
  prototype/assets/satellite-bounds.json        图像覆盖的经纬度范围（west/south/east/north）

关键点：ECharts geo 默认投影是"线性经纬 + aspectScale 0.75"，因此把 web-mercator
瓦片竖向重采样为线性纬度后，SVG 仿射矩阵即可让卫星影像与 ECharts 边界像素级对齐。
用法：python fetch_satellite.py [zoom]，默认 z=10（约 75m/px）。
"""
import io
import json
import os
import sys
import concurrent.futures as futures
import urllib.request
import urllib.error

from PIL import Image, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.abspath(os.path.join(ROOT, ".."))
GEO_PATH = os.path.join(PROJ, "geo", "370000_full.json")
ASSETS = os.path.join(PROJ, "prototype", "assets")
FE_MAP_DIR = os.path.join(PROJ, "frontend", "src", "assets", "images", "map")

TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
PAD = 0.18  # 经纬度方向外扩（度），给海岸线留呼吸感

import math


def geo_bbox():
    g = json.load(open(GEO_PATH, encoding="utf-8"))
    lons, lats = [], []

    def walk(c):
        if isinstance(c[0], (int, float)):
            lons.append(c[0])
            lats.append(c[1])
            return
        for x in c:
            walk(x)

    for f in g["features"]:
        walk(f["geometry"]["coordinates"])
    return min(lons), min(lats), max(lons), max(lats)


def merc_y(lat_deg):
    lat = max(-85, min(85, lat_deg)) * math.pi / 180
    return math.log(math.tan(math.pi / 4 + lat / 2))


def merc_y_to_lat(y):
    return (2 * math.atan(math.exp(y)) - math.pi / 2) * 180 / math.pi


def lon_to_tile_x(lon, z):
    return (lon + 180) / 360 * (2 ** z)


def lat_to_tile_y(lat, z):
    return (1 - merc_y(lat) / math.pi) / 2 * (2 ** z)


def fetch_tile(z, x, y, retries=3):
    url = TILE_URL.format(z=z, x=x, x2=x, y=y)
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "qilu-satellite/1.0"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return Image.open(io.BytesIO(r.read())).convert("RGB")
        except (urllib.error.URLError, OSError) as e:
            if i == retries - 1:
                raise RuntimeError(f"tile {z}/{x}/{y} failed: {e}")
    return None


def fetch_mosaic(z, west, south, east, north):
    x0, x1 = int(lon_to_tile_x(west, z)), int(lon_to_tile_x(east, z))
    y0, y1 = int(lat_to_tile_y(north, z)), int(lat_to_tile_y(south, z))
    cols, rows = x1 - x0 + 1, y1 - y0 + 1
    print(f"zoom {z}: tiles {cols} x {rows} = {cols * rows}")
    jobs = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    mosaic = Image.new("RGB", (cols * 256, rows * 256))
    done = 0

    def one(job):
        x, y = job
        return job, fetch_tile(z, x, y)

    with futures.ThreadPoolExecutor(max_workers=16) as ex:
        for (x, y), img in ex.map(one, jobs):
            mosaic.paste(img, ((x - x0) * 256, (y - y0) * 256))
            done += 1
            if done % 64 == 0:
                print(f"  {done}/{len(jobs)}")
    print("tiles done")

    # 裁到精确 bbox（像素）
    px_w = lon_to_tile_x(west, z) - x0
    px_e = lon_to_tile_x(east, z) - x0
    px_n = lat_to_tile_y(north, z) - y0
    px_s = lat_to_tile_y(south, z) - y0
    box = (round(px_w * 256), round(px_n * 256), round(px_e * 256), round(px_s * 256))
    return mosaic.crop(box)


def grade(img):
    """轻调色：自然色 + 微对比微饱和，避免过饱和的"假"感"""
    img = img.filter(ImageFilter.UnsharpMask(radius=2, percent=68, threshold=2))
    img = ImageEnhance.Color(img).enhance(1.14)
    img = ImageEnhance.Contrast(img).enhance(1.07)
    img = ImageEnhance.Brightness(img).enhance(1.02)
    return img


def warp_to_equirect(img_merc, west, south, east, north):
    """web-mercator → 等经纬（y 线性于纬度）：分带竖向重采样，带内误差 < 1px"""
    src_w, src_h = img_merc.size
    # 目标横纵比：让 px/degLat 与 px/degLon 相当（ECharts x 轴再压 0.75 后密度均衡）
    target_w = 2816
    lon_span, lat_span = east - west, north - south
    target_h = round(target_w * lat_span / lon_span * 1.18)
    target = Image.new("RGB", (target_w, target_h))
    bands = 96
    band_h = target_h / bands
    merc_span = merc_y(north) - merc_y(south)
    for i in range(bands):
        # clamp 防浮点噪声越界（末带 t_bot 可能 < 0）
        t_top = max(0.0, min(1.0, 1 - (i * band_h) / target_h))        # 目标带顶：相对高度（1=北）
        t_bot = max(0.0, min(1.0, 1 - ((i + 1) * band_h) / target_h))  # 目标带底
        lat_top = south + (north - south) * t_top
        lat_bot = south + (north - south) * t_bot
        # 图像行 0 = 北（mercator tile y 向南递增），故从 north 起算
        s_top = (merc_y(north) - merc_y(lat_top)) / merc_span * src_h
        s_bot = (merc_y(north) - merc_y(lat_bot)) / merc_span * src_h
        row_top = max(0, min(src_h - 1, round(s_top)))
        row_bot = max(row_top + 1, min(src_h, round(s_bot) + 1))
        strip = img_merc.crop((0, row_top, src_w, row_bot))
        strip = strip.resize((target_w, max(1, round(band_h) + 1)), Image.LANCZOS)
        target.paste(strip, (0, round(i * band_h)))
    return target


def main():
    z = int(sys.argv[1]) if len(sys.argv) > 1 else 10
    west, south, east, north = geo_bbox()
    west, south, east, north = west - PAD, south - PAD, east + PAD, north + PAD
    print(f"bbox: {west:.3f},{south:.3f} -> {east:.3f},{north:.3f}")

    os.makedirs(ASSETS, exist_ok=True)
    cache = os.path.join(ASSETS, "satellite-mercator.jpg")
    if os.path.exists(cache):
        print("using cached mercator mosaic:", cache)
        mosaic = Image.open(cache)
    else:
        mosaic = fetch_mosaic(z, west, south, east, north)
        print("mosaic:", mosaic.size)
        mosaic = grade(mosaic)
        mosaic.save(cache, "JPEG", quality=86, optimize=True)
        print("cached:", cache, os.path.getsize(cache) // 1024, "KB")

    eq = warp_to_equirect(mosaic, west, south, east, north)
    print("equirect:", eq.size)

    os.makedirs(FE_MAP_DIR, exist_ok=True)

    # 原型档：1800 宽
    proto = eq.copy()
    proto.thumbnail((1800, 1800), Image.LANCZOS)
    proto.save(os.path.join(ASSETS, "satellite.jpg"), "JPEG", quality=84, optimize=True)
    # 前端资产：2048 宽压缩档
    fe = eq.copy()
    fe.thumbnail((2048, 2048), Image.LANCZOS)
    fe.save(os.path.join(FE_MAP_DIR, "satellite-texture.jpg"), "JPEG", quality=80, optimize=True)

    bounds = {"west": round(west, 5), "south": round(south, 5),
              "east": round(east, 5), "north": round(north, 5)}
    with open(os.path.join(ASSETS, "satellite-bounds.json"), "w", encoding="utf-8") as f:
        json.dump(bounds, f, ensure_ascii=False, indent=2)
    print("bounds:", bounds)
    for p in [os.path.join(ASSETS, "satellite.jpg"),
              os.path.join(FE_MAP_DIR, "satellite-texture.jpg")]:
        print(p, os.path.getsize(p) // 1024, "KB")


if __name__ == "__main__":
    main()
