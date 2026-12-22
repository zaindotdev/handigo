# syntax=docker/dockerfile:1
# Build from the REPO ROOT:
#   docker build -f apps/ws/Dockerfile -t handigo-ws .

FROM oven/bun:1.4.5-slim AS base
WORKDIR /app

# Stage 1: prune the monorepo down to what the "ws" package needs
FROM base AS pruner
COPY . .
RUN bunx turbo prune ws --docker

# Stage 2: install all dependencies and generate the Prisma client
FROM base AS installer
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/bun.lock ./bun.lock
RUN bun install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
# Dummy URL only so prisma.config.ts can load during generate; never used at runtime
RUN cd packages/db && DIRECT_URL="postgresql://localhost:5432/build" bunx prisma generate

# Stage 3: runtime
FROM base AS runner
ENV NODE_ENV=production
COPY --from=installer --chown=bun:bun /app /app
USER bun
WORKDIR /app/apps/ws
EXPOSE 8001
CMD ["bun", "run", "src/index.ts"]
