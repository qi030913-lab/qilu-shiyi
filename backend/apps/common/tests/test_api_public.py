"""公开接口契约：与前端 src/api、src/types 逐字段对齐（无需登录的端点）。"""

import pytest

from apps.entries.models import Entry
from apps.geo.models import Region

pytestmark = pytest.mark.django_db


def test_health_and_version(client):
    body = client.get("/health").json()
    assert body == {"status": "ok", "service": "qilu-shiyi", "time": body["time"]}
    assert client.get("/version").status_code == 200


def test_categories_seven_with_real_counts(client):
    rows = client.get("/categories").json()
    assert len(rows) == 7
    assert sum(row["count"] for row in rows) == 166
    assert {"key", "label", "count"} <= set(rows[0])


def test_region_tree_and_density(client):
    top = client.get("/regions?parentAdcode=370000").json()
    assert len(top) == 17  # 省 + 16 市
    province = top[0]
    assert province["level"] == "province"
    assert len(province["center"]) == 2

    stats = client.get("/regions/stats").json()
    assert len(stats) == 16
    assert {"adcode", "name", "center", "entryCount"} <= set(stats[0])
    assert sum(row["entryCount"] for row in stats) >= 166 - 4  # 4 条省级兜底不计入市

    children = client.get("/regions/370100/children").json()
    assert len(children) == 12  # 济南 12 区县
    detail = client.get("/regions/370100/stats").json()
    assert len(detail) == 12  # 辖区一览需要全量区县，零条目也返回
    assert sum(row["entryCount"] for row in detail) > 0
    assert client.get("/regions/999999/children").status_code == 404

    # 乡镇/村下拉选项：空态为列表；条目地名写到街道粒度后聚合出选项
    assert isinstance(client.get("/regions/370102/towns").json(), list)
    assert client.get("/regions/999999/towns").status_code == 404
    district_entry = (
        Entry.objects.filter(
            status__in=("published", "featured"),
            deleted_at__isnull=True,
            region_id__gte=370101,
        )
        .exclude(region_name="")
        .first()
    )
    assert district_entry is not None
    district = Region.objects.get(adcode=district_entry.region_id)
    anchor = district.short_name or district.name
    suffix = "测试街道"
    original = district_entry.region_name
    district_entry.region_name = (
        original + suffix if anchor in original else original + anchor + suffix
    )
    district_entry.save(update_fields=["region_name"])  # django_db 事务回滚，无需还原
    towns = client.get(f"/regions/{district_entry.region_id}/towns").json()
    assert any(t["name"] == suffix and t["entryCount"] >= 1 for t in towns)


def test_entries_list_shape_and_filters(client):
    resp = client.get("/entries?page=1&pageSize=9").json()
    assert resp["total"] == 166
    assert resp["page"] == 1 and resp["pageSize"] == 9
    item = resp["items"][0]
    expected = {
        "id", "title", "categoryKey", "categoryLabel", "regionName", "adcode",
        "cover", "summary", "tags", "status", "viewCount", "likeCount",
        "favoriteCount", "updatedAt", "location", "geoPrecision",
    }
    assert expected <= set(item)
    assert item["status"] in ("published", "featured")
    assert len(item["location"]) == 2

    # ngram 全文：与 MySQL 直查真值一致
    assert client.get("/entries?keyword=泰山").json()["total"] == 45
    assert client.get("/entries?keyword=会馆").json()["total"] == 41
    assert client.get("/entries?keyword=蹴鞠").json()["total"] == 1

    # 分类/地区/续写口径/排序
    assert client.get("/entries?categoryKey=food").json()["total"] == 6
    assert client.get("/entries?adcode=370100").json()["total"] == 27
    assert client.get("/entries?status=continuation").json()["total"] == 166
    hot = client.get("/entries?order=hot&pageSize=5").json()["items"]
    assert hot[0]["viewCount"] >= hot[-1]["viewCount"]

    # regionName 模糊（乡镇/村粒度，按条目原始地名匹配）：与 ORM 直查真值一致
    sample = Entry.objects.filter(
        status__in=("published", "featured"), deleted_at__isnull=True
    ).exclude(region_name="").first()
    frag = sample.region_name[:2]
    expected = Entry.objects.filter(
        region_name__icontains=frag,
        status__in=("published", "featured"),
        deleted_at__isnull=True,
    ).count()
    assert client.get(f"/entries?regionName={frag}").json()["total"] == expected
    assert client.get("/entries?regionName=").json()["total"] == 166

    # 分页上限保护
    assert client.get("/entries?pageSize=999").json()["pageSize"] == 100


def test_entry_detail_related_citation_and_404(client):
    list_resp = client.get("/entries?pageSize=1").json()["items"][0]
    entry_id = list_resp["id"]
    before = list_resp["viewCount"]

    detail = client.get(f"/entries/{entry_id}").json()
    assert detail["viewCount"] == before + 1  # 详情访问浏览数 +1
    assert "content" in detail and isinstance(detail["mediaList"], list)
    assert len(detail["relatedIds"]) <= 4 and detail["relatedIds"]

    related = client.get(f"/entries/{entry_id}/related").json()
    assert related and {item["id"] for item in related} <= set(detail["relatedIds"])

    gb = client.get(f"/entries/{entry_id}/citation?style=gb").json()["citation"]
    apa = client.get(f"/entries/{entry_id}/citation?style=apa").json()["citation"]
    assert detail["title"] in gb and "[EB/OL]" in gb
    assert "[Online]" in apa and f"/item/{entry_id}" in apa

    missing = client.get("/entries/999999")
    assert missing.status_code == 404
    assert missing.json()["code"] == "entry_not_found"


def test_curation_review_endpoint(client):
    from apps.curation.models import CurationReview

    review = CurationReview.objects.filter(is_published=True).first()
    assert review is not None
    body = client.get(f"/entries/{review.entry_id}/review").json()
    assert body["teacherName"] and body["content"] and body["date"]

    # 无评语条目走统一 404 错误体
    missing_entry = Entry.objects.filter(curation_reviews__isnull=True, status="published").first()
    resp = client.get(f"/entries/{missing_entry.id}/review")
    assert resp.status_code == 404
    assert resp.json()["code"] == "review_not_found"


def test_nearby_uses_spatial_index(client):
    rows = client.get("/entries/nearby?lng=117.0&lat=36.65&radius=50000").json()
    assert 0 < len(rows) <= 20
    assert all(row["geoPrecision"] != "town" for row in rows)  # 乡镇吸附点不进 nearby


def test_nearby_rejects_out_of_bounds_params(client):
    assert client.get("/entries/nearby?lng=999&lat=36&radius=1000").status_code == 422
    assert client.get("/entries/nearby?lng=117&lat=999&radius=1000").status_code == 422
    assert client.get("/entries/nearby?lng=117&lat=36&radius=0").status_code == 422
    assert client.get("/entries/nearby?lng=117&lat=36&radius=99999999").status_code == 422
    assert client.get("/entries/nearby?lng=117&lat=36&limit=0").status_code == 422
    assert client.get("/entries/nearby?lng=117&lat=36&limit=9999").status_code == 422


def test_comments_public_read(client):
    entry_id = client.get("/entries?pageSize=1").json()["items"][0]["id"]
    rows = client.get(f"/entries/{entry_id}/comments").json()
    assert isinstance(rows, list)
    if rows:
        assert {"id", "entryId", "author", "role", "date", "content", "likes"} <= set(rows[0])


def test_works_list_and_stats(client):
    page = client.get("/works?page=1&pageSize=9").json()
    assert page["total"] == 23  # 18 published + 5 featured
    item = page["items"][0]
    assert {"id", "title", "workType", "authorName", "school", "cover", "likeCount",
            "createdAt", "featured"} <= set(item)

    filtered = client.get("/works?featured=true").json()
    assert filtered["total"] == 5
    assert all(w["featured"] for w in filtered["items"])
    assert client.get("/works?workType=video").json()["total"] == 6

    stats = client.get("/works/stats").json()
    assert len(stats) == 6
    assert all(row["value"] for row in stats)


def test_platform_stats_and_dashboards(client):
    platform = {row["key"]: row for row in client.get("/stats/platform").json()}
    assert platform["entries"]["value"] == "166"
    assert platform["cities"]["value"] == "16"
    assert platform["students"]["value"] == "30"

    growth = client.get("/stats/growth-curve").json()
    assert growth["months"] and len(growth["months"]) == len(growth["students"])

    slices = client.get("/stats/course-source").json()
    assert sum(s["value"] for s in slices) == 23  # 可见作品全覆盖

    network = client.get("/stats/relation-network").json()
    assert network["center"]["name"].startswith("齐鲁拾遗")
    assert len(network["nodes"]) <= 6

    news = client.get("/news").json()
    assert len(news) <= 5 and all(n["dot"] for n in news)


def test_ai_mock_endpoints(client):
    assert len(client.get("/ai/capabilities").json()) == 5
    groups = client.get("/ai/suggestions").json()
    assert len(groups) == 4

    resp = client.post("/ai/conversations/messages", json={"content": "泰山"}).json()["message"]
    assert resp["role"] == "assistant"
    assert len(resp["citations"]) <= 3
    assert all({"entryId", "title", "regionName"} <= set(c) for c in resp["citations"])
