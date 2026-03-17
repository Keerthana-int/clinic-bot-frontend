# Stage 1: Install dependencies (including devDependencies for build)
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Stage 2: Build the application
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_* must be passed at build time (--build-arg); Next.js embeds them in the bundle
# Default basePath so production build never emits root-relative URLs even if build-arg is missing
ARG NEXT_PUBLIC_BASE_PATH=/clinic-bot/portal
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WEBSOCKET_URL
ARG NEXT_PUBLIC_OTP_TEST_MODE
ARG NEXT_PUBLIC_LOG_LEVEL

# Set as ENV so Next.js build can read them (runtime env won't override these)
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_WEBSOCKET_URL=$NEXT_PUBLIC_WEBSOCKET_URL \
    NEXT_PUBLIC_OTP_TEST_MODE=$NEXT_PUBLIC_OTP_TEST_MODE \
    NEXT_PUBLIC_LOG_LEVEL=$NEXT_PUBLIC_LOG_LEVEL

# Bust cache so every CI build does a fresh npm run build (no stale .next with wrong basePath)
ARG BUILD_SHA
ENV BUILD_SHA=$BUILD_SHA

# Hardcoded basePath in next.config — no env needed for prefix
ENV NODE_ENV=production
RUN rm -rf .next && npm run build

# Stage 3: Production image (standalone server — fixes basePath root 404 in Docker/production)
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# Standalone: server.js + minimal deps; copy static and public into standalone layout
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
# With basePath /clinic-bot/portal use: http://localhost:3000/clinic-bot/portal
CMD ["node", "server.js"]