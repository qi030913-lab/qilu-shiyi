"""投稿图片上传 + 投稿带图主链路回归。

复用 conftest 的 api_world（166 条目 + 演示账号）。上传落盘指向临时
MEDIA_ROOT，不污染仓库 media/ 目录。
"""

import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.entries.models import Entry
from apps.media.models import EntryMedia, Media
from apps.reviews.models import ReviewTask

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def jpeg_bytes(color=(120, 60, 30), size=(800, 450)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="JPEG")
    return buf.getvalue()


def bmp_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (200, 200), (10, 90, 140)).save(buf, format="BMP")
    return buf.getvalue()


@pytest.fixture()
def isolated_media_root(settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)
    return tmp_path


def _upload(client, token, *, name="田野照片.jpg", blob=None, content_type="image/jpeg"):
    blob = blob if blob is not None else jpeg_bytes()
    # Ninja 测试客户端把 data 放入 request.POST，文件字段必须经 FILES  kwarg 注入
    # request.FILES（真实 HTTP multipart 请求由 Django 正常解析，无此区别）
    return client.post(
        "/media/uploads",
        FILES={"file": SimpleUploadedFile(name, blob, content_type=content_type)},
        headers=auth(token),
    )


# ---------- 上传端点 ----------
def test_upload_requires_login(client):
    resp = client.post(
        "/media/uploads",
        FILES={"file": SimpleUploadedFile("x.jpg", jpeg_bytes(), content_type="image/jpeg")},
    )
    assert resp.status_code == 401


def test_student_upload_jpeg_creates_media(client, student_token, isolated_media_root):
    before = Media.objects.count()
    resp = _upload(client, student_token)

    assert resp.status_code == 200
    body = resp.json()
    assert body["type"] == "image"
    assert body["url"].startswith("/media/")
    assert body["originalName"] == "田野照片.jpg"
    assert body["width"] == 800 and body["height"] == 450
    assert body["isLowQuality"] is False
    assert Media.objects.count() == before + 1

    media = Media.objects.get(id=body["id"])
    assert media.uploader and media.uploader.username == "demo_student_01"
    # 落盘路径遵循哈希分目录约定 entries/{hash[:2]}/{hash}.jpg
    assert media.file.name.startswith("entries/") and media.file.name.endswith(".jpg")
    assert (isolated_media_root / media.file.name).is_file()


def test_upload_dedup_same_bytes_then_new_bytes(client, student_token, isolated_media_root):
    first = _upload(client, student_token, blob=jpeg_bytes((1, 2, 3))).json()
    second = _upload(client, student_token, blob=jpeg_bytes((1, 2, 3))).json()
    other = _upload(client, student_token, blob=jpeg_bytes((4, 5, 6))).json()

    assert first["id"] == second["id"]  # 同字节内容 sha256 去重
    assert other["id"] != first["id"]


def test_upload_rejects_fake_and_disallowed_images(client, student_token, isolated_media_root):
    # 伪装成 jpg 的纯文本：扩展名白名单放行后由 Pillow 解码拦截
    fake = _upload(client, student_token, name="假图.jpg", blob=b"not an image at all")
    assert fake.status_code == 422
    assert fake.json()["code"] == "invalid_image"

    # BMP 是 Pillow 可解但不在业务白名单的格式：后缀与格式双重拦截
    bad_ext = _upload(client, student_token, name="note.txt", blob=jpeg_bytes())
    assert bad_ext.status_code == 422
    assert bad_ext.json()["code"] == "unsupported_media_type"

    disguised_bmp = _upload(client, student_token, name="hidden.bmp", blob=bmp_bytes())
    assert disguised_bmp.status_code == 422
    assert disguised_bmp.json()["code"] == "unsupported_media_type"


def test_upload_size_guard(client, student_token, settings, isolated_media_root):
    settings.MEDIA_UPLOAD_MAX_BYTES = 128
    resp = _upload(client, student_token)  # 真实 JPEG 远大于 128B
    assert resp.status_code == 413
    assert resp.json()["code"] == "file_too_large"


def test_low_quality_image_is_flagged(client, student_token, isolated_media_root):
    small = jpeg_bytes(size=(320, 240))
    resp = _upload(client, student_token, blob=small)
    assert resp.status_code == 200
    assert resp.json()["isLowQuality"] is True


# ---------- 投稿带图挂载 ----------
def _submit_entry(client, token, media_ids, title="冒烟-带图投稿"):
    region = Entry.objects.values_list("region_id", flat=True).first()
    return client.post(
        "/entries",
        json={
            "title": title,
            "categoryKey": "legend",
            "adcode": region,
            "regionName": "测试地区",
            "summary": "带图投稿摘要，覆盖上传到挂载的完整链路",
            "content": "带图投稿正文，记录田野观察与素材出处，满足二十字下限。",
            "tags": ["上传链路"],
            "mediaIds": media_ids,
        },
        headers=auth(token),
    )


def test_submit_entry_attaches_own_media_with_cover_rule(
    client, student_token, isolated_media_root
):
    # 先传一张低清图，再传一张正常图
    low = _upload(client, student_token, name="低清.jpg", blob=jpeg_bytes(size=(320, 240))).json()
    good = _upload(client, student_token, name="正片.jpg", blob=jpeg_bytes((7, 8, 9))).json()

    resp = _submit_entry(client, student_token, [low["id"], good["id"]])
    assert resp.status_code == 200
    entry_id = resp.json()["id"]

    links = EntryMedia.objects.filter(entry_id=entry_id).order_by("sort_order")
    assert [m.media_id for m in links] == [low["id"], good["id"]]
    # 低清禁作封面：封面落在第二张非低清图上
    assert [m.is_cover for m in links] == [False, True]
    # 审核任务同步建立，投稿仍是待审态
    assert ReviewTask.objects.filter(target_id=entry_id).count() == 1
    assert Entry.objects.get(id=entry_id).status == "pending"


def test_submit_entry_rejects_unknown_and_foreign_media(
    client, student_token, teacher_token, isolated_media_root
):
    before = Entry.objects.count()

    # 不存在的媒体 id：显式 422，且事务回滚不留孤儿条目
    resp = _submit_entry(client, student_token, [999999], title="冒烟-未知媒体")
    assert resp.status_code == 422
    assert resp.json()["code"] == "media_not_found"
    assert Entry.objects.count() == before

    # 教师上传的图，学生不得挂载：403 media_not_owned
    teacher_media = _upload(client, teacher_token, blob=jpeg_bytes((20, 30, 40))).json()
    resp = _submit_entry(client, student_token, [teacher_media["id"]], title="冒烟-他人媒体")
    assert resp.status_code == 403
    assert resp.json()["code"] == "media_not_owned"
    assert Entry.objects.count() == before


def test_submit_entry_media_count_cap(client, student_token, isolated_media_root):
    ids = [
        _upload(client, student_token, blob=jpeg_bytes((i, i + 1, i + 2))).json()["id"]
        for i in range(7)
    ]
    resp = _submit_entry(client, student_token, ids, title="冒烟-超量媒体")
    assert resp.status_code == 422
    assert resp.json()["code"] == "too_many_media"
