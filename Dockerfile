# Runs the API (apps/api). The mobile app is not part of this image.
#
# On start it brings the database up to date and then serves requests, so a
# deploy whose migration fails never replaces the version already running.
FROM node:24-slim

# Prisma's migration engine needs OpenSSL, which the slim image leaves out.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN npm install --global pnpm@12.4.1
WORKDIR /repo

# Install dependencies first, from the manifests alone, so this slow step is
# reused until a package.json or the lockfile changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/mobile/package.json apps/mobile/
# The API's install step generates the Prisma client, which needs the schema.
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/
# Only the API and what it depends on; none of the mobile app's packages.
RUN pnpm install --frozen-lockfile --filter "@repo/api..."

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @repo/api build

WORKDIR /repo/apps/api
ENV NODE_ENV=production
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/index.js"]
