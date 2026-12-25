# Build from repository root (pnpm workspace; this package alone is not enough context):
#   docker build -f packages/web/Dockerfile -t dbt-tools-web:local .
# Run:
#   docker run --rm -p 8080:8080 dbt-tools-web:local
#
# pnpm version must match root package.json packageManager (GHSA-288g-9q44-phgg).
# Runtime: nginx official unprivileged image (non-root); satisfies trivy DS-0002.

FROM node:24.22.1-alpine AS builder

RUN corepack enable && corepack prepare pnpm@11.29.1 --activate

WORKDIR /app
RUN chown node:node /app

COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --chown=node:node packages/cli/package.json ./packages/cli/
COPY --chown=node:node packages/core/package.json ./packages/core/
COPY --chown=node:node packages/web/package.json ./packages/web/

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
