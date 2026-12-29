# Dockerfile
# Multi-stage build for Next.js Frontend (run with monorepo root build context)

# Builder stage
FROM node:20-slim AS builder

WORKDIR /app/apps/codesense-frontend

# Copy package files
COPY apps/codesense-frontend/package.json apps/codesense-frontend/package-lock.json ./

# Install dependencies
RUN npm install

# Copy shared workspace packages referenced by tsconfig paths
COPY packages/ui/src /app/packages/ui/src
COPY packages/types/src /app/packages/types/src
RUN ln -s /app/apps/codesense-frontend/node_modules /app/node_modules

# Copy frontend source code
COPY apps/codesense-frontend/ ./
RUN mkdir -p public

# Build application
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ARG NEXT_PUBLIC_WEBSOCKET_URL=ws://localhost:8001
ARG API_PROXY_TARGET=http://codesense-api-gateway:8000
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_WEBSOCKET_URL=${NEXT_PUBLIC_WEBSOCKET_URL}
ENV API_PROXY_TARGET=${API_PROXY_TARGET}
RUN npm run build

# Runner stage
FROM node:20-alpine AS runner

WORKDIR /app

# Install curl for health check
RUN apk add --no-cache curl

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

# Copy built application
COPY --from=builder /app/apps/codesense-frontend/.next/standalone ./
COPY --from=builder /app/apps/codesense-frontend/.next/static ./.next/static
COPY --from=builder /app/apps/codesense-frontend/public ./public/

# Change ownership
RUN chown -R nextjs:nodejs /app

USER nextjs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/api/health || exit 1

# Run application
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
CMD ["node", "server.js"]