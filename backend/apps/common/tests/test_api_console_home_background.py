"""管理控制台·首页背景运营：单例预设切换、自定义底图、校验、审计与公开端点。

覆盖：
- 角色矩阵（匿名 401 / 学生 403 / 教师 403 / 管理员 200）与公开匿名可读；
- 默认「青绿山海」、内置预设切换与清空自定义图回落；
- 自定义底图设置、非法 preset / 非法媒体 / custom 无图 / 空更新 422；
- 写操作落 AuditLog，公开 /home-background 同步生效。
"""

import pytest

from apps.accounts.models import AuditLog
from apps.media.models import Media
from apps.siteops.models import HomeBackground

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def latest_audit() -> AuditLog:
    return AuditLog.objects.filter(
        action="home_background_update", target_type="home_background", target_id="1"
    ).latest("id")


def restore_default():
    HomeBackground.objects.update_or_create(
        pk=1, defaults={"preset_key": "blue_sea", "image_id": None, "updated_by": None}
    )


def test_home_background_role_matrix(client, student_token, teacher_token, admin_token):
    assert client.get("/console/home-background").status_code == 401
    assert client.get("/console/home-background", headers=auth(student_token)).status_code == 403
    assert client.get("/console/home-background", headers=auth(teacher_token)).status_code == 403
    ok = client.get("/console/home-background", headers=auth(admin_token))
    assert ok.status_code == 200
    assert ok.json()["presetKey"] == "blue_sea"
    assert ok.json()["imageId"] is None

    # 公开端点匿名可读，且默认与控制台同值
    public = client.get("/home-background")
    assert public.status_code == 200
    assert public.json() == {"presetKey": "blue_sea", "imageUrl": None}

    body = {"presetKey": "ink_river"}
    assert client.patch("/console/home-background", json=body, headers=auth(student_token)).status_code == 403
    assert client.patch("/console/home-background", json=body, headers=auth(teacher_token)).status_code == 403


def test_home_background_preset_switch_and_validation(client, admin_token):
    headers = auth(admin_token)
    try:
        # 空更新 / 非法预设 / custom 无图 / 非法媒体
        for body, code in [
            ({}, "empty_update"),
            ({"presetKey": "no_such_preset"}, "home_background_preset_invalid"),
            ({"presetKey": "custom"}, "home_background_image_required"),
            ({"imageId": 999999}, "media_not_found"),
        ]:
            resp = client.patch("/console/home-background", json=body, headers=headers)
            assert resp.status_code == 422 and resp.json()["code"] == code

        # 切换内置预设：公开端点同步，审计记 from/to
        resp = client.patch("/console/home-background", json={"presetKey": "mist_peaks"}, headers=headers)
        assert resp.status_code == 200 and resp.json()["presetKey"] == "mist_peaks"
        assert client.get("/home-background").json()["presetKey"] == "mist_peaks"
        log = latest_audit()
        assert log.detail["changes"]["presetKey"] == {"from": "blue_sea", "to": "mist_peaks"}

        # 设为自定义底图
        media = Media.objects.first()
        assert media is not None
        resp = client.patch("/console/home-background", json={"imageId": media.id}, headers=headers)
        assert resp.status_code == 200
        body = resp.json()
        assert body["presetKey"] == "custom" and body["imageId"] == media.id and body["imageUrl"]
        assert client.get("/home-background").json() == {
            "presetKey": "custom",
            "imageUrl": body["imageUrl"],
        }
        assert latest_audit().detail["changes"]["imageId"] == {"from": None, "to": media.id}

        # 切回内置预设：清空 image，公开 imageUrl 归 null
        resp = client.patch("/console/home-background", json={"presetKey": "plain_paper"}, headers=headers)
        assert resp.status_code == 200
        assert resp.json()["imageId"] is None and resp.json()["presetKey"] == "plain_paper"
        assert client.get("/home-background").json() == {"presetKey": "plain_paper", "imageUrl": None}

        # 显式清空 imageId：回落到默认青绿山海
        resp = client.patch("/console/home-background", json={"imageId": None}, headers=headers)
        assert resp.status_code == 200 and resp.json()["presetKey"] == "blue_sea"
    finally:
        restore_default()
