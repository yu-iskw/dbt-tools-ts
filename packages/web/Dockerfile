# Build from repository root (pnpm workspace; this package alone is not enough context):
#   docker build -f packages/web/Dockerfile -t dbt-tools-web:local .
# Run:
#   docker run --rm -p 8080:8080 dbt-tools-web:local
#
# pnpm comes from the root package.json packageManager field (corepack).
# Runtime: nginx official unprivileged image (non-root); satisfies trivy DS-0002.

FROM node:24.24.0-alpine AS builder

# package.json is copied below; corepack install reads its packageManager pin.

WORKDIR /app
RUN chown node:node /app

COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --chown=node:node packages/cli/package.json ./packages/cli/
COPY --chown=node:node packages/core/package.json ./packages/core/
COPY --chown=node:node packages/web/package.json ./packages/web/

RUN corepack enable && corepack install

USER node

RUN pnpm install --frozen-lockfile

COPY --chown=node:node . .

RUN pnpm --filter @dbt-tools/web build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY packages/web/nginx-docker.conf /etc/nginx/conf.d/default.conf
COPY --from=builder --chown=nginx:nginx /app/packages/web/dist /usr/share/nginx/html

USER nginx

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/ > /dev/null || exit 1
