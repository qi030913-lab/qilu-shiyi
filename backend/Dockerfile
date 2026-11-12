# 齐鲁拾遗后端开发镜像（容器内 Python 3.12，规避宿主 3.14 兼容问题）
# 依赖全部为纯 Python 或提供 manylinux wheel（PyMySQL/Pillow/lxml 等），
# 因此无需 apt 安装任何系统编译库，避免受限网络下的 apt 源问题。
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DEFAULT_TIMEOUT=120

# 国内构建默认走清华源，可用 --build-arg PIP_INDEX_URL= 覆盖
ARG PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple
WORKDIR /app

COPY requirements.txt requirements-dev.txt ./
RUN pip install --retries 3 -r requirements-dev.txt

EXPOSE 8000

CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]
