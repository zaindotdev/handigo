FROM oven/bun:1.4.5-slim AS base
WORKDIR /app

FROM base AS pruner
COPY . .
RUN bunx turbo prune http --docker

FROM base AS installer
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/bun.lock ./bun.lock
RUN bun install --frozen-lockfile
COPY --from=pruner /app/out/full/ .

RUN cd packages/db && DIRECT_URL="postgresql://localhost:5432/build" bunx prisma generate

FROM base AS runner
ENV NODE_ENV=production
COPY --from=installer --chown=bun:bun /app /app
# A new named volume copies this folder's owner, so the non-root user can write
RUN mkdir -p /app/apps/http/tmp/uploads && chown -R bun:bun /app/apps/http/tmp
USER bun
EXPOSE 8000
WORKDIR /app/apps/http
CMD ["bun", "run", "src/index.ts"]
