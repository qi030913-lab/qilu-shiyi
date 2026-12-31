# -*- coding: utf-8 -*-
"""把真实 GeoJSON / 质心 / 贴图 / 点景 PNG 注入 template.html，产出自包含 index.html"""
import base64, io, json, os, glob

ROOT = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.abspath(os.path.join(ROOT, ".."))

with open(os.path.join(ROOT, "template.html"), encoding="utf-8") as f:
    html = f.read()

geo = open(os.path.join(PROJ, "geo", "370000_full.json"), encoding="utf-8").read()
html = html.replace("/*__GEO__*/null", geo)

centroids = open(os.path.join(PROJ, "geo", "centroids.json"), encoding="utf-8").read()
html = html.replace("/*__CENTROIDS__*/null", centroids)

# 贴图：取 assets 下最新生成的地形图，压缩为 1800 宽 JPEG
from PIL import Image
texs = sorted(
    glob.glob(os.path.join(ROOT, "assets", "*.png")),
    key=os.path.getmtime, reverse=True)
tex = Image.open(texs[0])
tex.thumbnail((1800, 1800))
buf = io.BytesIO()
tex.convert("RGB").save(buf, "JPEG", quality=84, optimize=True)
print("texture:", texs[0], tex.size, len(buf.getvalue()) // 1024, "KB")
html = html.replace("__TEX__", "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode())

# 点景：前端现有抠白 PNG 全部内嵌
lm_dir = os.path.join(PROJ, "frontend", "src", "assets", "images", "landmarks")
names = {
    "hall": "landmark-hall.png", "skyline": "landmark-skyline.png",
    "redPavilion": "landmark-red-pavilion.png", "temple": "landmark-temple.png",
    "statue": "landmark-statue.png", "courtyard": "landmark-courtyard.png",
    "village": "landmark-village.png", "pavilion": "landmark-pavilion.png",
    "pottery": "landmark-pottery.png", "lighthouse": "landmark-lighthouse.png",
    "monument": "landmark-monument.png", "peony": "landmark-peony.png",
}
imgs = {}
for key, fn in names.items():
    with open(os.path.join(lm_dir, fn), "rb") as f:
        imgs[key] = "data:image/png;base64," + base64.b64encode(f.read()).decode()
html = html.replace("/*__IMGS__*/null", json.dumps(imgs))

out = os.path.join(ROOT, "index.html")
with open(out, "w", encoding="utf-8") as f:
    f.write(html)
print("built:", out, os.path.getsize(out) // 1024, "KB")
