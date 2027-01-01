"""管理控制台·地图组件运营：城市地标图标的 CRUD、校验、审计与公开消费端点。

覆盖：
- 角色矩阵（匿名 401 / 学生 403 / 教师 403 / 管理员 200）与公开端点匿名可读；
- 默认种子（seed_regions → seed_landmarks）口径与幂等性；
- 创建/更新/删除全链路、审计留痕、公开 /regions/landmarks 同步；
- 校验分支：非法城市、空名称、图标缺失、内置图键白名单、媒体不存在、两端同时隐藏、同端占用冲突。
"""

import pytest
from django.core.management import call_command

from apps.accounts.models import AuditLog
from apps.geo.models import CityLandmark, Region
from apps.media.models import Media

pytestmark = pytest.mark.django_db

# 未被默认种子覆盖的城市（枣庄市），用于创建类探针，避免与默认 12 条占位冲突
EMPTY_CITY = 370400


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def latest_audit(action: str, target_type: str, target_id) -> AuditLog:
    return AuditLog.objects.filter(
        action=action, target_type=target_type, target_id=str(target_id)
    ).latest("id")


def test_landmarks_role_matrix(client, student_token, teacher_token, admin_token):
    assert client.get("/console/map-landmarks").status_code == 401
    assert client.get("/console/map-landmarks", headers=auth(student_token)).status_code == 403
    assert client.get("/console/map-landmarks", headers=auth(teacher_token)).status_code == 403
    ok = client.get("/console/map-landmarks", headers=auth(admin_token))
    assert ok.status_code == 200 and isinstance(ok.json(), list)

    # 公开端点匿名可读；写端点对非管理员关闭
    assert client.get("/regions/landmarks").status_code == 200
    for method, url, body in [
        ("post", "/console/map-landmarks", {"adcode": EMPTY_CITY, "name": "探针", "presetKey": "hall"}),
        ("patch", "/console/map-landmarks/1", {"name": "探针"}),
        ("delete", "/console/map-landmarks/1", None),
    ]:
        kwargs = {"json": body} if body is not None else {}
        assert getattr(client, method)(url, headers=auth(student_token), **kwargs).status_code == 403
        assert getattr(client, method)(url, headers=auth(teacher_token), **kwargs).status_code == 403


def test_seed_landmarks_defaults_and_idempotent(client):
    # fixture 的 seed_regions 末尾已自动调用 seed_landmarks
    public = client.get("/regions/landmarks").json()
    assert len(public) == 12
    by_city = {}
    for item in public:
        by_city.setdefault(item["adcode"], []).append(item)
    assert set(by_city) == {370100, 370200, 370300, 370600, 370800, 370900, 371100, 371300, 371600, 371700}
    jinan = by_city[370100][0]
    assert jinan == {
        "adcode": 370100,
        "cityName": "济南市",
        "name": "泉城大殿",
        "presetKey": "hall",
        "imageUrl": None,
        "showOnDesktop": True,
        "showOnMobile": True,
        "labelPosDesk": "top",
        "labelPosMobile": "bottom",
        "sortOrder": 0,
    }
    # 烟台：桌面端滨海天际线 + 移动端烟台灯塔，互不重叠
    yantai = {item["name"]: item for item in by_city[370600]}
    assert yantai["滨海天际线"]["showOnDesktop"] is True and yantai["滨海天际线"]["showOnMobile"] is False
    assert yantai["烟台灯塔"]["showOnDesktop"] is False and yantai["烟台灯塔"]["showOnMobile"] is True

    # 重跑幂等：不新增、不重复
    call_command("seed_landmarks", verbosity=0)
    assert CityLandmark.objects.count() == 12


def test_create_validation_branches(client, admin_token):
    headers = auth(admin_token)
    url = "/console/map-landmarks"

    bad_city = client.post(url, json={"adcode": 999999, "name": "探针", "presetKey": "hall"}, headers=headers)
    assert bad_city.status_code == 422 and bad_city.json()["code"] == "landmark_city_invalid"

    # 省级 adcode 不作为城市地标挂载点
    province = client.post(url, json={"adcode": 370000, "name": "探针", "presetKey": "hall"}, headers=headers)
    assert province.status_code == 422 and province.json()["code"] == "landmark_city_invalid"

    empty_name = client.post(url, json={"adcode": EMPTY_CITY, "name": "   ", "presetKey": "hall"}, headers=headers)
    assert empty_name.status_code == 422 and empty_name.json()["code"] == "landmark_name_required"

    too_long = client.post(url, json={"adcode": EMPTY_CITY, "name": "名" * 33, "presetKey": "hall"}, headers=headers)
    assert too_long.status_code == 422 and too_long.json()["code"] == "landmark_name_too_long"

    bad_preset = client.post(url, json={"adcode": EMPTY_CITY, "name": "探针", "presetKey": "nope"}, headers=headers)
    assert bad_preset.status_code == 422 and bad_preset.json()["code"] == "landmark_preset_invalid"

    no_source = client.post(url, json={"adcode": EMPTY_CITY, "name": "探针", "presetKey": ""}, headers=headers)
    assert no_source.status_code == 422 and no_source.json()["code"] == "landmark_image_required"

    bad_media = client.post(
        url, json={"adcode": EMPTY_CITY, "name": "探针", "imageId": 999999}, headers=headers
    )
    assert bad_media.status_code == 422 and bad_media.json()["code"] == "media_not_found"

    bad_pos = client.post(
        url,
        json={"adcode": EMPTY_CITY, "name": "探针", "presetKey": "hall", "labelPosDesk": "middle"},
        headers=headers,
    )
    assert bad_pos.status_code == 422 and bad_pos.json()["code"] == "landmark_label_pos_invalid"

    hidden_both = client.post(
        url,
        json={"adcode": EMPTY_CITY, "name": "探针", "presetKey": "hall", "showOnDesktop": False, "showOnMobile": False},
        headers=headers,
    )
    assert hidden_both.status_code == 422 and hidden_both.json()["code"] == "landmark_visibility_invalid"

    assert CityLandmark.objects.filter(region_id=EMPTY_CITY).count() == 0


def test_create_update_delete_lifecycle_and_audit(client, admin_token):
    headers = auth(admin_token)
    media = Media.objects.first()
    assert media is not None  # 种子条目封面已建 Media

    # 创建：桌面端可见、移动端隐藏，占桌面端 slot
    created = client.post(
        "/console/map-landmarks",
        json={
            "adcode": EMPTY_CITY,
            "name": "台儿庄古城",
            "presetKey": "pavilion",
            "showOnDesktop": True,
            "showOnMobile": False,
            "labelPosDesk": "top",
            "sortOrder": 2,
        },
        headers=headers,
    )
    assert created.status_code == 200, created.text
    lm = created.json()
    assert lm["cityName"] == "枣庄市" and lm["imageUrl"] is None
    assert lm["showOnDesktop"] is True and lm["showOnMobile"] is False
    log = latest_audit("landmark_create", "landmark", lm["id"])
    assert log.detail["adcode"] == EMPTY_CITY and log.detail["name"] == "台儿庄古城"

    # 公开端点同步可见
    public = client.get("/regions/landmarks").json()
    assert any(p["adcode"] == EMPTY_CITY and p["name"] == "台儿庄古城" for p in public)

    # 同端占用冲突：桌面端已被占，另建一条桌面端启用的记录被拒
    conflict = client.post(
        "/console/map-landmarks",
        json={"adcode": EMPTY_CITY, "name": "冲突探针", "presetKey": "hall", "showOnDesktop": True, "showOnMobile": False},
        headers=headers,
    )
    assert conflict.status_code == 422 and conflict.json()["code"] == "landmark_slot_conflict"

    # 移动端 slot 空闲，可另建；停用记录不占位，可多条
    mobile = client.post(
        "/console/map-landmarks",
        json={"adcode": EMPTY_CITY, "name": "微山湖", "presetKey": "village", "showOnDesktop": False, "showOnMobile": True},
        headers=headers,
    )
    assert mobile.status_code == 200
    inactive = client.post(
        "/console/map-landmarks",
        json={"adcode": EMPTY_CITY, "name": "备用图标", "presetKey": "hall", "isActive": False},
        headers=headers,
    )
    assert inactive.status_code == 200

    # 更新：改名、改用上传图并清空内置键、两端放开（移动端已有占用 → 冲突）
    conflict_update = client.patch(
        f"/console/map-landmarks/{lm['id']}",
        json={"showOnMobile": True},
        headers=headers,
    )
    assert conflict_update.status_code == 422 and conflict_update.json()["code"] == "landmark_slot_conflict"

    updated = client.patch(
        f"/console/map-landmarks/{lm['id']}",
        json={"name": "台儿庄运河古城", "presetKey": "", "imageId": media.id, "labelPosDesk": "right"},
        headers=headers,
    )
    assert updated.status_code == 200, updated.text
    body = updated.json()
    assert body["name"] == "台儿庄运河古城"
    assert body["imageId"] == media.id and body["imageUrl"]
    assert body["presetKey"] == "" and body["labelPosDesk"] == "right"
    log = latest_audit("landmark_update", "landmark", lm["id"])
    assert log.detail["changes"]["name"] == {"from": "台儿庄古城", "to": "台儿庄运河古城"}
    assert log.detail["changes"]["imageId"] == {"from": None, "to": media.id}
    assert log.detail["changes"]["labelPosDesk"] == {"from": "top", "to": "right"}
    assert log.detail["changes"]["presetKey"] == {"from": "pavilion", "to": ""}

    public = {p["name"]: p for p in client.get("/regions/landmarks").json()}
    assert public["台儿庄运河古城"]["imageUrl"] == body["imageUrl"]

    # 清空自定义图且不选内置图 → 422；先选内置图再清空 imageId → 200
    cleared_bad = client.patch(
        f"/console/map-landmarks/{lm['id']}", json={"imageId": None}, headers=headers
    )
    assert cleared_bad.status_code == 422 and cleared_bad.json()["code"] == "landmark_image_required"
    fallback = client.patch(
        f"/console/map-landmarks/{lm['id']}", json={"imageId": None, "presetKey": "hall"}, headers=headers
    )
    assert fallback.status_code == 200
    assert fallback.json()["imageId"] is None and fallback.json()["imageUrl"] is None
    assert fallback.json()["presetKey"] == "hall"

    # 停用后公开端点立即消失，控制台仍可检索到
    disabled = client.patch(
        f"/console/map-landmarks/{lm['id']}", json={"isActive": False}, headers=headers
    )
    assert disabled.status_code == 200 and disabled.json()["isActive"] is False
    names = [p["name"] for p in client.get("/regions/landmarks").json()]
    assert "台儿庄运河古城" not in names
    assert any(r["id"] == lm["id"] for r in client.get("/console/map-landmarks", headers=headers).json())

    # 控制台按城市筛选
    filtered = client.get(f"/console/map-landmarks?cityAdcode={EMPTY_CITY}", headers=headers).json()
    assert {r["id"] for r in filtered} >= {lm["id"], mobile.json()["id"], inactive.json()["id"]}

    # 更新：无字段 422 / 不存在 404 / 非法媒体 422
    assert client.patch(f"/console/map-landmarks/{lm['id']}", json={}, headers=headers).json()["code"] == "empty_update"
    assert client.patch("/console/map-landmarks/999999", json={"name": "x"}, headers=headers).status_code == 404
    bad_media = client.patch(
        f"/console/map-landmarks/{lm['id']}", json={"imageId": 999999}, headers=headers
    )
    assert bad_media.status_code == 422 and bad_media.json()["code"] == "media_not_found"

    # 删除：写审计，控制台与公开集均不可见
    deleted = client.delete(f"/console/map-landmarks/{lm['id']}", headers=headers)
    assert deleted.status_code == 200
    log = latest_audit("landmark_delete", "landmark", lm["id"])
    assert log.detail["name"] == "台儿庄运河古城" and log.detail["adcode"] == EMPTY_CITY
    assert not CityLandmark.objects.filter(id=lm["id"]).exists()
    assert client.delete("/console/map-landmarks/999999", headers=headers).status_code == 404

    # 清理本用例在枣庄市创建的其余记录，避免影响同库其它用例
    CityLandmark.objects.filter(region_id=EMPTY_CITY).delete()
    assert Region.objects.filter(adcode=EMPTY_CITY, level="city").exists()
