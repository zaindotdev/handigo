# syntax=docker/dockerfile:1
# Build from the REPO ROOT. Every NEXT_PUBLIC_* value is baked into the bundle at build time:
#   docker build -f apps/web/Dockerfile -t handigo-web \
#     --build-arg NEXT_PUBLIC_BASE_URL=https://api.handigo.me/api/v1 \
#     --build-arg NEXT_PUBLIC_API_URL=https://api.handigo.me/api/v1 \
#     --build-arg NEXT_PUBLIC_WS_URL=https://ws.handigo.me \
#     --build-arg NEXT_PUBLIC_SITE_URL=https://handigo.me .
# Only pass what your code needs; unset args stay empty.

FROM oven/bun:1-slim AS base
WORKDIR /app

# Stage 1: prune the monorepo down to what the "web" package needs
FROM base AS pruner
COPY . .
RUN bunx turbo prune web --docker

# Stage 2: install ALL dependencies (next build needs devDependencies) and build
FROM base AS builder
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/bun.lock ./bun.lock
RUN bun install --frozen-lockfile
COPY --from=pruner /app/out/full/ .

# NEXT_PUBLIC_* values are public by definition: never put a secret in one.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_VERSION
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_BUSINESS_LEGAL_NAME
ARG NEXT_PUBLIC_BUSINESS_REGISTERED_ADDRESS
ARG NEXT_PUBLIC_BUSINESS_REGISTRATION_NUMBER
ARG NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY
ARG NEXT_PUBLIC_WS_URL

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
  NEXT_PUBLIC_APP_VERSION=$NEXT_PUBLIC_APP_VERSION \
  NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
  NEXT_PUBLIC_BUSINESS_LEGAL_NAME=$NEXT_PUBLIC_BUSINESS_LEGAL_NAME \
  NEXT_PUBLIC_BUSINESS_REGISTERED_ADDRESS=$NEXT_PUBLIC_BUSINESS_REGISTERED_ADDRESS \
  NEXT_PUBLIC_BUSINESS_REGISTRATION_NUMBER=$NEXT_PUBLIC_BUSINESS_REGISTRATION_NUMBER \
  NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN \
  NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE=$NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE \
  NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
  NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY \
  NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL \
  NEXT_TELEMETRY_DISABLED=1

RUN cd apps/web && bun run build

# Stage 3: minimal runtime using the Next.js standalone output
# (needs output: "standalone" and outputFileTracingRoot in apps/web/next.config)
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

RUN groupadd --system app && useradd --system --gid app app

COPY --from=builder --chown=app:app /app/apps/web/.next/standalone ./
COPY --from=builder --chown=app:app /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=app:app /app/apps/web/public ./apps/web/public

USER app
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
