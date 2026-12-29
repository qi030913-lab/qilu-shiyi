"""本机开发配置（.env 由 base.py 统一加载）。"""

from .base import *

DEBUG = True
SECRET_KEY = env("DJANGO_SECRET_KEY", "dev-insecure-secret-key-change-me")
