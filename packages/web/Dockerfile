# Build from repository root (pnpm workspace; this package alone is not enough context):
#   docker build -f packages/web/Dockerfile -t dbt-tools-web:local .
# Run:
#   docker run --rm -p 8080:8080 dbt-tools-web:local
#
# pnpm comes from the root package.json packageManager field (corepack).
# Runtime: nginx official unprivileged image (non-root); satisfies trivy DS-0002.
#
# Docker Hub has no node:24.24.0 tag yet (library/node stops at 24.23.0).
# The builder starts from that image and replaces Node with the 24.24.0
# release from nodejs.org so the image matches .node-version.

FROM node:24.23.0-bookworm-slim AS builder

# Bash so the checksum pipe fails the build when grep or sha256sum fails.
SHELL ["/bin/bash", "-o", "pipefail", "-c"]

# package.json is copied below; corepack install reads its packageManager pin.
ARG NODE_VERSION=24.24.0
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends ca-certificates curl xz-utils; \
    rm -rf /var/lib/apt/lists/*; \
    dpkgArch="$(dpkg --print-architecture)"; \
    case "${dpkgArch}" in \
      amd64) node_arch='x64' ;; \
      arm64) node_arch='arm64' ;; \
      *) echo "unsupported architecture: ${dpkgArch}" >&2; exit 1 ;; \
    esac; \
    tarball="node-v${NODE_VERSION}-linux-${node_arch}.tar.xz"; \
    curl -fsSLO --compressed "https://nodejs.org/dist/v${NODE_VERSION}/${tarball}"; \
    curl -fsSLO --compressed "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt"; \
    grep " ${tarball}\$" SHASUMS256.txt | sha256sum -c -; \
    tar -xJf "${tarball}" -C /usr/local --strip-components=1 --no-same-owner; \
    rm "${tarball}" SHASUMS256.txt; \
    node --version | grep -qx "v${NODE_VERSION}"; \
    npm --version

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
    CMD ["wget", "-qO-", "http://127.0.0.1:8080/"]
