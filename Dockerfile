# Stage 1: Dependencies
FROM node:22-alpine AS deps
WORKDIR /app

# Installation des dépendances système pour node-gyp (web-push, nodemailer, etc)
RUN apk add --no-cache libc6-compat python3 make g++

COPY package.json package-lock.json* ./
RUN npm ci --only=production --ignore-scripts

# Stage 2: Builder
FROM node:22-alpine AS builder
WORKDIR /app

RUN apk add --no-cache libc6-compat python3 make g++

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .

# Build avec optimisations
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV LIGHT_BUILD=false

# Build Next.js en mode standalone
RUN npm run build

# Stage 3: Runner
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Installer wget pour le healthcheck
RUN apk add --no-cache wget

# Copier les fichiers publics
COPY --from=builder /app/public ./public

# Copier les fichiers standalone
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3004

ENV PORT=3004
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
