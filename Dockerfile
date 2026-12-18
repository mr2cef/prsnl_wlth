# syntax=docker/dockerfile:1
# Debian, not Alpine: better-sqlite3 and the Prisma schema engine need glibc.
ARG NODE_IMAGE=node:24-slim

FROM ${NODE_IMAGE} AS base
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Dependencies. The build tools are a fallback for when no better-sqlite3
# prebuild matches; postinstall runs `prisma generate`, so the schema comes along.
FROM base AS deps
RUN apt-get update -y && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

# Migration tooling only: the Prisma CLI in the version from the lockfile. The
# allowScripts list lets npm 12+ run the engine download.
FROM deps AS migrate
RUN mkdir /migrate && cd /migrate \
  && node -e "const {allowScripts}=require('/app/package.json');require('fs').writeFileSync('package.json',JSON.stringify({private:true,allowScripts}))" \
  && npm install --no-audit --no-fund --omit=dev \
     "prisma@$(node -p "require('/app/node_modules/prisma/package.json').version")" \
     "dotenv@$(node -p "require('/app/node_modules/dotenv/package.json').version")"

FROM deps AS builder
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:/data/depot.db
RUN mkdir /data && chown node:node /data

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=migrate --chown=node:node /migrate /migrate
COPY --chown=node:node prisma.config.ts /migrate/
COPY --chown=node:node prisma /migrate/prisma
COPY --chown=node:node docker/entrypoint.sh /entrypoint.sh

USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
ENTRYPOINT ["/entrypoint.sh"]
