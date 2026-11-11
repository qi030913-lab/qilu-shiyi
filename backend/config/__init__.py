"""项目包初始化：以 PyMySQL 顶替 mysqlclient，免去本机编译依赖。"""

try:
    import pymysql

    pymysql.install_as_MySQLdb()
except ImportError:  # 容器外做静态检查时允许驱动缺失
    pass
