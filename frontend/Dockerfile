# 齐鲁拾遗前端生产镜像：node 多阶段构建 → nginx 托管静态包并反代后端
# 受限网络下通过 build-arg 切镜像源（compose.prod 已内置本机可用默认值）：
#   docker build --build-arg NODE_IMAGE=docker.1ms.run/library/node:22-alpine .

# 全局 ARG：所有 FROM 的基础镜像名都需在首个 FROM 之前声明
ARG NODE_IMAGE=node:22-alpine
ARG NGINX_IMAGE=nginx:alpine

# ---- 阶段 1：Vite 生产构建 ----
FROM ${NODE_IMAGE} AS builder

WORKDIR /app

# 国内构建默认 npmmirror，可用 --build-arg NPM_REGISTRY= 覆盖
ARG NPM_REGISTRY=https://registry.npmmirror.com
COPY package.json package-lock.json ./
RUN npm ci --registry="${NPM_REGISTRY}"

COPY . .
# .env.production 已固化 VITE_USE_MOCK=false、VITE_API_BASE=/api/v1
RUN npm run build

# ---- 阶段 2：nginx 静态托管 + 反向代理 ----
FROM ${NGINX_IMAGE} AS runtime

# 默认站点配置：SPA 回退、/api 反代、/media 与 /static 走共享卷
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/qilu.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
# 显式 IPv4：busybox wget 会优先解析 localhost 的 ::1，而 nginx 默认只听 IPv4
HEALTHCHECK --interval=10s --timeout=3s --retries=6 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
