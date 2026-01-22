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

# Arguments de build pour toutes les variables nécessaires
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG SUPABASE_SERVICE_ROLE_KEY
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY
ARG VAPID_PRIVATE_KEY
ARG VAPID_SUBJECT
ARG BREVO_API_KEY
ARG BREVO_FROM_EMAIL
ARG BREVO_FROM_NAME
ARG SUPER_PASSWORD

# Build avec optimisations
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV LIGHT_BUILD=false

# Toutes les variables nécessaires au build Next.js
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV SUPABASE_SERVICE_ROLE_KEY=$SUPABASE_SERVICE_ROLE_KEY
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY
ENV VAPID_PRIVATE_KEY=$VAPID_PRIVATE_KEY
ENV VAPID_SUBJECT=$VAPID_SUBJECT
ENV BREVO_API_KEY=$BREVO_API_KEY
ENV BREVO_FROM_EMAIL=$BREVO_FROM_EMAIL
ENV BREVO_FROM_NAME=$BREVO_FROM_NAME
ENV SUPER_PASSWORD=$SUPER_PASSWORD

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
