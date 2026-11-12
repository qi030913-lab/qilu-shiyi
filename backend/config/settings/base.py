"""基础配置：所有环境共享，环境变量优先，内置本机开发默认值。"""

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent


def env(key: str, default: str | None = None) -> str | None:
    return os.environ.get(key, default)


SECRET_KEY = env("DJANGO_SECRET_KEY", "dev-insecure-secret-key-change-me")
DEBUG = False
ALLOWED_HOSTS = ["*"]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # 本地应用
    "apps.common",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# MySQL 8.4 LTS / utf8mb4
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.mysql",
        "NAME": env("MYSQL_DATABASE", "qilu_shiyi"),
        "USER": env("MYSQL_USER", "root"),
        "PASSWORD": env("MYSQL_ROOT_PASSWORD", "root"),
        "HOST": env("DB_HOST", "127.0.0.1"),
        "PORT": env("DB_PORT", "3306"),
        "OPTIONS": {"charset": "utf8mb4"},
        "TEST": {
            "CHARSET": "utf8mb4",
            "COLLATION": "utf8mb4_0900_ai_ci",
        },
    }
}

# 注意：阶段 4 首次 migrate 之前必须在此声明 AUTH_USER_MODEL = "accounts.User"，
# 项目上线后不可再更换用户模型。

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "zh-hans"
TIME_ZONE = "Asia/Shanghai"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ---- 业务基础设施（阶段 4 起启用）----
# 文件存储：local=本地文件系统（MVP 默认）；minio=对象存储（部署期切换）
STORAGE_BACKEND = env("STORAGE_BACKEND", "local")
REDIS_URL = env("REDIS_URL", "redis://127.0.0.1:6379/0")
CELERY_BROKER_URL = REDIS_URL
CELERY_RESULT_BACKEND = REDIS_URL

MINIO_ENDPOINT = env("MINIO_ENDPOINT", "127.0.0.1:9000")
MINIO_ACCESS_KEY = env("MINIO_ROOT_USER", "minioadmin")
MINIO_SECRET_KEY = env("MINIO_ROOT_PASSWORD", "minioadmin")
MINIO_BUCKET = env("MINIO_BUCKET", "qilu-media")
MINIO_SECURE = env("MINIO_SECURE", "false") == "true"
MINIO_EXTERNAL_URL = env("MINIO_EXTERNAL_URL", "http://127.0.0.1:9000")

# AI：一期只做 mock，拿到 Key 后仅改环境变量即可切真实模型（OpenAI 兼容协议）
LLM_BASE_URL = env("LLM_BASE_URL", "")
LLM_API_KEY = env("LLM_API_KEY", "")
LLM_MODEL = env("LLM_MODEL", "deepseek-chat")
EMBEDDING_MODEL = env("EMBEDDING_MODEL", "BAAI/bge-m3")
