# -*- coding: utf-8 -*-
"""卫星图层原型构建：把真实 GeoJSON / 质心 / 卫星影像 / 地形贴图 / 点景 PNG 注入
satellite-template.html，产出自包含 satellite-prototype.html"""
import base64, io, json, os

from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.abspath(os.path.join(ROOT, ".."))

with open(os.path.join(ROOT, "satellite-template.html"), encoding="utf-8") as f:
    html = f.read()

html = html.replace("/*__GEO__*/null",
                    open(os.path.join(PROJ, "geo", "370000_full.json"), encoding="utf-8").read())
html = html.replace("/*__CENTROIDS__*/null",
                    open(os.path.join(PROJ, "geo", "centroids.json"), encoding="utf-8").read())
html = html.replace("/*__SAT_BOUNDS__*/null",
                    open(os.path.join(ROOT, "assets", "satellite-bounds.json"), encoding="utf-8").read())


def embed_jpeg(path, max_w=1800, quality=84):
    img = Image.open(path)
    img.thumbnail((max_w, max_w))
    buf = io.BytesIO()
    img.convert("RGB").save(buf, "JPEG", quality=quality, optimize=True)
    print("jpeg:", os.path.basename(path), img.size, len(buf.getvalue()) // 1024, "KB")
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def embed_png(path):
    with open(path, "rb") as f:
        return "data:image/png;base64," + base64.b64encode(f.read()).decode()


html = html.replace("__SAT__", embed_jpeg(os.path.join(ROOT, "assets", "satellite.jpg")))
html = html.replace("__TEX__", embed_jpeg(
    os.path.join(PROJ, "frontend", "src", "assets", "images", "map", "terrain-texture.jpg")))

lm_dir = os.path.join(PROJ, "frontend", "src", "assets", "images", "landmarks")
names = {
    "hall": "landmark-hall.png", "skyline": "landmark-skyline.png",
    "redPavilion": "landmark-red-pavilion.png", "temple": "landmark-temple.png",
    "statue": "landmark-statue.png", "courtyard": "landmark-courtyard.png",
    "village": "landmark-village.png", "pavilion": "landmark-pavilion.png",
    "pottery": "landmark-pottery.png", "lighthouse": "landmark-lighthouse.png",
    "monument": "landmark-monument.png", "peony": "landmark-peony.png",
}
html = html.replace("/*__IMGS__*/null",
                    json.dumps({k: embed_png(os.path.join(lm_dir, v)) for k, v in names.items()}))

out = os.path.join(ROOT, "satellite-prototype.html")
with open(out, "w", encoding="utf-8") as f:
    f.write(html)
print("built:", out, os.path.getsize(out) // 1024, "KB")
