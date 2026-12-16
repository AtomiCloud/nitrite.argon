# syntax=docker/dockerfile:1.7
# SnatcherSeal web (argon, Next.js standalone) for k8s/EKS.
# Build: docker build -t nitrite-argon .   Run: docker run -p 3000:3000 --env-file .env.local nitrite-argon
# All settings are runtime env vars (see .env.example); nothing secret is baked in.

ARG NODE_VERSION=22-alpine

FROM mirror.gcr.io/library/node:${NODE_VERSION} AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile

FROM mirror.gcr.io/library/node:${NODE_VERSION} AS build
WORKDIR /app
RUN corepack enable
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

FROM mirror.gcr.io/library/node:${NODE_VERSION} AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 app && adduser -S -u 1001 -G app app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
# Required at runtime, no defaults: ERROR_PORTAL_URL, LANDSCAPE (see docs/contributor/03-development),
# plus the Logto and zinc variables in .env.example. The server fails at start without them.
USER 1001
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "server.js"]
