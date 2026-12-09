# =============================================================================
# Stage 1: base -- Node.js + pnpm foundation
# =============================================================================
FROM node:20-alpine AS base

RUN corepack enable && corepack prepare pnpm@9.0.0 --activate

# =============================================================================
# Stage 2: deps -- install all dependencies (layer caching optimisation)
# =============================================================================
FROM base AS deps

WORKDIR /app

# Copy only the files pnpm needs for dependency resolution.
# Source code changes won't invalidate this layer.
COPY pnpm-lock.yaml package.json ./

RUN pnpm install --frozen-lockfile

# =============================================================================
# Stage 3: builder -- generate Prisma client and build Next.js
# =============================================================================
FROM base AS builder

WORKDIR /app

COPY --from=deps /app/ ./
COPY . .

# Prisma config requires a URL while generating; this build-only value is never
# used to connect and is not carried into the runner stage.
ENV DATABASE_URL=postgresql://postgres:postgres@localhost:5432/publisher
RUN npx prisma generate --config prisma.config.ts

# Build-time defaults for NEXT_PUBLIC_* vars (inlined by Next.js)
ENV NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm build

# =============================================================================
# Stage 4: runner -- production image with the custom WebSocket server
# =============================================================================
FROM base AS runner

WORKDIR /app

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# The custom server is not included in Next.js standalone output. Ship the
# built application and its dependencies so production can handle chat upgrades.
COPY --from=builder --chown=nextjs:nodejs /app/ ./

RUN chmod +x ./docker/entrypoint.sh

USER nextjs

EXPOSE 3000

ENTRYPOINT ["./docker/entrypoint.sh"]
