"""班级归属链路：注册三字段、教师建班/邀请码、学生入班、未入班发布门槛。"""

import pytest

from apps.accounts.models import Class, ClassStudent
from apps.geo.models import Region

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def register_student(client, username: str, college: str = "历史文化学院") -> str:
    payload = {
        "username": username,
        "password": "Strong#2026",
        "role": "student",
        "school": "济南市燕山中学",
        "college": college,
        "className": "初一（3）班",
    }
    resp = client.post("/auth/register", json=payload)
    assert resp.status_code == 200
    body = resp.json()
    assert body["user"]["school"] == "济南市燕山中学"
    assert body["user"]["college"] == college
    assert body["user"]["className"] == "初一（3）班"
    return body["token"]


def test_register_collects_school_college_class(client):
    token = register_student(client, "student_profile_1", college="文学与新闻学院")
    me = client.get("/users/me", headers=auth(token)).json()
    assert me["school"] == "济南市燕山中学"
    assert me["college"] == "文学与新闻学院"
    assert me["className"] == "初一（3）班"


def test_class_chain_and_publish_gate(client, teacher_token, admin_token):
    new_token = register_student(client, "student_gate_1")

    # 未入班：条目与作品投稿都被 class_required 拦截
    entry_payload = {
        "title": "门槛校验条目",
        "categoryKey": "legend",
        "adcode": Region.objects.filter(level="city").first().adcode,
        "regionName": "测试地区",
        "summary": "摘要",
        "content": "正文",
        "tags": ["接口测试"],
    }
    entry = client.post("/entries", json=entry_payload, headers=auth(new_token))
    assert entry.status_code == 422 and entry.json()["code"] == "class_required"
    work = client.post(
        "/works",
        json={"title": "门槛校验作品", "workType": "image_text", "summary": "摘要", "content": "正文"},
        headers=auth(new_token),
    )
    assert work.status_code == 422 and work.json()["code"] == "class_required"

    # 只有教师可以建班：学生 / 管理员均 403
    assert client.post("/workspace/classes", json={"name": "初一（9）班"}, headers=auth(new_token)).status_code == 403
    assert client.post("/workspace/classes", json={"name": "初一（9）班"}, headers=auth(admin_token)).status_code == 403

    created = client.post("/workspace/classes", json={"name": "初一（9）班"}, headers=auth(teacher_token))
    assert created.status_code == 200
    body = created.json()
    class_id, invite = body["id"], body["inviteCode"]
    assert len(invite) == 8 and invite.isalnum()
    assert Class.objects.filter(id=class_id, school="齐鲁文化职业学院").exists()  # 教师档案学校自动带入

    # 邀请码无效 / 缺失
    bad = client.post("/workspace/classes/join", json={"inviteCode": "ZZZZZZZZ"}, headers=auth(new_token))
    assert bad.status_code == 404 and bad.json()["code"] == "invite_code_invalid"
    missing = client.post("/workspace/classes/join", json={"inviteCode": ""}, headers=auth(new_token))
    assert missing.status_code == 422 and missing.json()["code"] == "invite_code_required"

    # 教师不能走学生入班端点
    assert client.post("/workspace/classes/join", json={"inviteCode": invite}, headers=auth(teacher_token)).status_code == 403

    # 凭码入班：班级与学校回填学生档案
    joined = client.post("/workspace/classes/join", json={"inviteCode": invite}, headers=auth(new_token))
    assert joined.status_code == 200
    assert joined.json()["name"] == "初一（9）班"
    assert joined.json()["school"] == "齐鲁文化职业学院"  # 返回班级归属口径（已同步至学生档案）
    assert ClassStudent.objects.filter(clazz_id=class_id).count() == 1
    # 班级为归属权威：学生档案的学校/班级被回填为班级口径
    me_after = client.get("/users/me", headers=auth(new_token)).json()
    assert me_after["school"] == "齐鲁文化职业学院"
    assert me_after["className"] == "初一（9）班"

    # 重复入班 409
    assert client.post("/workspace/classes/join", json={"inviteCode": invite}, headers=auth(new_token)).status_code == 409

    # 我的班级
    mine = client.get("/workspace/classes/mine", headers=auth(new_token))
    assert mine.status_code == 200 and len(mine.json()) == 1
    assert mine.json()[0]["id"] == class_id

    # 入班后投稿放行（作品 + 条目）
    work_ok = client.post(
        "/works",
        json={"title": "入班后的作品", "workType": "image_text", "summary": "摘要", "content": "正文"},
        headers=auth(new_token),
    )
    assert work_ok.status_code == 200 and work_ok.json()["status"] == "pending"
    entry_ok = client.post("/entries", json=entry_payload, headers=auth(new_token))
    assert entry_ok.status_code == 200 and entry_ok.json()["status"] == "pending"

    # 带班教师重置邀请码：新码可用，旧码失效
    refreshed = client.post(f"/workspace/classes/{class_id}/invite-code/refresh", headers=auth(teacher_token))
    assert refreshed.status_code == 200 and refreshed.json()["inviteCode"] != invite
    other_token = register_student(client, "student_gate_2")
    joined2 = client.post(
        "/workspace/classes/join", json={"inviteCode": refreshed.json()["inviteCode"]}, headers=auth(other_token)
    )
    assert joined2.status_code == 200
    stale = client.post("/workspace/classes/join", json={"inviteCode": invite}, headers=auth(other_token))
    assert stale.status_code == 404
