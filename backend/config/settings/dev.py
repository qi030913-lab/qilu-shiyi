"""本机 / 开发容器配置。"""

from .base import *

DEBUG = True
SECRET_KEY = env("DJANGO_SECRET_KEY", "dev-insecure-secret-key-change-me")

try:
    import dotenv

    dotenv.load_dotenv(BASE_DIR / ".env")
except ImportError:
    pass
