"""项目包初始化：以 PyMySQL 顶替 mysqlclient，免去本机编译依赖。"""

try:
    import pymysql

    pymysql.install_as_MySQLdb()
except ImportError:  # 容器外做静态检查时允许驱动缺失
    pass

# Django 启动即加载 Celery 应用，保证 @shared_task 在所有进程可用
try:
    from .celery_app import app as celery_app

    __all__ = ("celery_app",)
except ImportError:  # 容器外做静态检查时允许 celery 缺失
    pass
