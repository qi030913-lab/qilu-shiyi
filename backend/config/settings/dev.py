"""本机 / 开发容器配置。"""

from .base import *  # noqa: F401,F403

DEBUG = True
SECRET_KEY = env("DJANGO_SECRET_KEY", "dev-insecure-secret-key-change-me")  # noqa: F405

try:
    import dotenv

    dotenv.load_dotenv(BASE_DIR / ".env")  # noqa: F405
except ImportError:
    pass
