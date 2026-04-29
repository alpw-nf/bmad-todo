# syntax=docker/dockerfile:1.7

# --- Stage 1: Build the client (Vite production build) ---
FROM node:20-alpine AS client-builder
WORKDIR /repo
# Manifests first (better layer caching: re-runs only if a manifest changes).
COPY package.json package-lock.json ./
COPY client/package.json ./client/
COPY server/package.json ./server/
RUN npm ci --workspaces --include-workspace-root --no-audit --no-fund
# Source for the client build.
COPY tsconfig.base.json ./
COPY client ./client
RUN npm run build -w client
# Output: /repo/client/dist (index.html + assets/)

# --- Stage 2: Build the server (tsc → dist) ---
FROM node:20-alpine AS server-builder
WORKDIR /repo
COPY package.json package-lock.json ./
COPY client/package.json ./client/
COPY server/package.json ./server/
RUN npm ci --workspaces --include-workspace-root --no-audit --no-fund
COPY tsconfig.base.json ./
COPY server ./server
RUN npm run build -w server
# Output: /repo/server/dist (*.js + *.d.ts)

# --- Stage 3: Slim runtime ---
FROM node:20-alpine AS runtime
# Tini for proper signal handling (PID 1) — alpine package, ~250 KB.
RUN apk add --no-cache tini
WORKDIR /app
# Production-only deps for the server workspace.
COPY package.json package-lock.json ./
COPY server/package.json ./server/
# --omit=dev drops vitest/tsx/supertest/types — saves ~80 MB.
RUN npm ci --workspace=server --include-workspace-root --omit=dev --no-audit --no-fund
# Copy compiled outputs from prior stages.
COPY --from=server-builder /repo/server/dist ./server/dist
COPY --from=client-builder /repo/client/dist ./client/dist
# Pre-create the data directory with permissions for the non-root user.
# The named volume mount at /app/data inherits this owner on first attach.
RUN mkdir -p /app/data && chown -R node:node /app
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --quiet --spider http://localhost:3001/api/health || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "server/dist/index.js"]
