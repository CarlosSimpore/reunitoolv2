# ==============================================================================
# REUNItool Production Dockerfile
# Multi-stage build for minimal attack surface & maximum performance
# ==============================================================================

# Stage 1: Build Frontend, Backend Server Bundle, and Chrome Extension
FROM node:22-alpine AS builder

WORKDIR /app

# Install build dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Copy project files
COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
COPY public ./public
COPY server ./server
COPY server.ts ./
COPY scripts ./scripts
COPY chrome-extension ./chrome-extension

# Compile web client, server bundle, and chrome extension
RUN npm run build:all && npx esbuild scripts/migrate.ts --bundle --platform=node --target=node22 --outfile=build/server/migrate.js --format=esm --packages=external

# Stage 2: Production Minimal Runtime
FROM node:22-alpine AS runner

# Install dumb-init for PID 1 signal management and curl for health checks
RUN apk add --no-cache dumb-init curl

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001

# Install only production dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# Copy built assets and database migration definitions
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/build/server ./build/server
COPY db ./db

# Create persistent data directory with non-root ownership
RUN mkdir -p /app/data && chown -R node:node /app/data

# Run as non-root user for ministerial security hardening
USER node

EXPOSE 3001

# Healthcheck checking the public /api/health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3001/api/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "build/server/server.js"]

