# -*- coding: utf-8 -*-
"""一次性：把 背景图.png 压成 768 宽 JPEG，供 Seedream 图生图 data URI 使用"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
src = Image.open(os.path.join(HERE, "背景图.png")).convert("RGB")
w = 768
h = round(src.height * w / src.width)
ref = src.resize((w, h), Image.LANCZOS)
out = os.path.join(HERE, "_ref-768.jpg")
ref.save(out, "JPEG", quality=70, optimize=True)
print(ref.size, os.path.getsize(out), "B")
