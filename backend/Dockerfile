# 齐鲁拾遗后端开发镜像（本机 Python 3.14 与依赖兼容性未知，统一走容器 3.12）
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

# 国内构建默认走清华源，可用 --build-arg PIP_INDEX_URL= 覆盖
ARG PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl default-libmysqlclient-dev pkg-config \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-dev.txt ./
RUN pip install -r requirements-dev.txt

EXPOSE 8000

CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]
