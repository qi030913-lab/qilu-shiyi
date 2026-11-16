"""API 测试共享夹具：一次性铺好 166 条目 + 演示账号，供两个 API 测试模块复用。"""

import pytest
from django.core.management import call_command
from django.test import override_settings
from ninja.testing import TestClient

from apps.common.api import api


@pytest.fixture(scope="session")
def api_world(django_db_setup, django_db_blocker, tmp_path_factory):
    """会话级数据：行政区/分类种子 → docx 导入 → 演示工厂。"""
    media_dir = tmp_path_factory.mktemp("api_media")
    with django_db_blocker.unblock():
        call_command("seed_regions", verbosity=0)
        call_command("seed_taxonomy", verbosity=0)
        with override_settings(MEDIA_ROOT=str(media_dir), IMPORT_REPORT_DIR=str(media_dir / "reports")):
            call_command("import_docx", verbosity=0)
        call_command("seed_demo", verbosity=0)
    yield
    # 会话结束清库，保证 --reuse-db 时后续模块（如 docx 导入回归）仍有空库前提
    with django_db_blocker.unblock():
        call_command("flush", interactive=False, verbosity=0)


@pytest.fixture()
def client(api_world):
    return TestClient(api)


@pytest.fixture()
def student_token(client):
    resp = client.post(
        "/auth/login", json={"username": "demo_student_01", "password": "demo123456"}
    )
    assert resp.status_code == 200
    return resp.json()["token"]


@pytest.fixture()
def teacher_token(client):
    resp = client.post(
        "/auth/login", json={"username": "demo_teacher_1", "password": "demo123456"}
    )
    assert resp.status_code == 200
    return resp.json()["token"]


@pytest.fixture()
def admin_token(client):
    resp = client.post(
        "/auth/login", json={"username": "demo_admin", "password": "demo123456"}
    )
    assert resp.status_code == 200
    return resp.json()["token"]
