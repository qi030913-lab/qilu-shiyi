# -*- coding: utf-8 -*-
"""
拉取阿里云 DataV 行政区划 GeoJSON，输出到项目 geo/ 目录。

用法：
    python scripts/fetch_geo.py                # 拉取山东省 + 16 地市边界（含区县轮廓）
    python scripts/fetch_geo.py --districts    # 额外拉取 16 地市各自的区县级明细（体积较大）
    python scripts/fetch_geo.py --centroids    # 同时生成 geo/centroids.json 地区质心种子

数据源：https://geo.datav.aliyun.com/areas_v3/bound/{adcode}[_full].json
  - {adcode}.json       仅本级边界
  - {adcode}_full.json  本级 + 下级要素（下钻用）
"""
from __future__ import annotations

import argparse
import json
import pathlib
import urllib.request

BASE_URL = "https://geo.datav.aliyun.com/areas_v3/bound/{adcode}{suffix}.json"
PROVINCE_ADCODE = "370000"

ROOT = pathlib.Path(__file__).resolve().parent.parent
GEO_DIR = ROOT / "geo"


def fetch(adcode: str, full: bool = True) -> dict:
    suffix = "_full" if full else ""
    url = BASE_URL.format(adcode=adcode, suffix=suffix)
    with urllib.request.urlopen(url, timeout=30) as resp:  # noqa: S310 固定官方数据源
        return json.loads(resp.read().decode("utf-8"))


def save(adcode: str, full: bool, data: dict) -> pathlib.Path:
    suffix = "_full" if full else ""
    path = GEO_DIR / f"{adcode}{suffix}.json"
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return path


def build_centroids() -> pathlib.Path:
    """从省界 full 文件提取 16 地市的 center/centroid，供 regions 表种子兜底坐标。"""
    province = json.loads((GEO_DIR / f"{PROVINCE_ADCODE}_full.json").read_text(encoding="utf-8"))
    centroids = []
    for feature in province["features"]:
        props = feature["properties"]
        centroids.append(
            {
                "adcode": str(props["adcode"]),
                "name": props["name"],
                "level": props.get("level"),
                "center": props.get("center"),
                "centroid": props.get("centroid"),
                "children_num": props.get("childrenNum"),
            }
        )
    path = GEO_DIR / "centroids.json"
    path.write_text(json.dumps(centroids, ensure_ascii=False, indent=2), encoding="utf-8")
    return path


def main() -> None:
    parser = argparse.ArgumentParser(description="拉取山东行政区划 GeoJSON")
    parser.add_argument("--districts", action="store_true", help="额外拉取各地市区县级明细")
    parser.add_argument("--centroids", action="store_true", help="生成地市质心种子 centroids.json")
    args = parser.parse_args()

    GEO_DIR.mkdir(parents=True, exist_ok=True)

    province_full = fetch(PROVINCE_ADCODE, full=True)
    p = save(PROVINCE_ADCODE, True, province_full)
    print(f"[OK] 省级 full -> {p.name} ({p.stat().st_size // 1024} KB)")
    province_only = fetch(PROVINCE_ADCODE, full=False)
    p = save(PROVINCE_ADCODE, False, province_only)
    print(f"[OK] 省级边界 -> {p.name} ({p.stat().st_size // 1024} KB)")

    city_codes = [str(f["properties"]["adcode"]) for f in province_full["features"]]
    print(f"[INFO] 发现 {len(city_codes)} 个地市: {', '.join(city_codes)}")

    for code in city_codes:
        city = fetch(code, full=True)
        p = save(code, True, city)
        children = len(city["features"])
        print(f"[OK] {code}_full.json ({children} 个区县要素, {p.stat().st_size // 1024} KB)")
        if args.districts:
            for district in city["features"]:
                dcode = str(district["properties"]["adcode"])
                if dcode.endswith("00"):  # 地市本身跳过
                    continue
                data = fetch(dcode, full=False)
                p = save(dcode, False, data)
            print(f"[OK] {code} 区县级明细已补齐")

    if args.centroids:
        path = build_centroids()
        print(f"[OK] 质心种子 -> {path.name}")


if __name__ == "__main__":
    main()
