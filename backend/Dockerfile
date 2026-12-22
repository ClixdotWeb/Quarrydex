# QuarryDex backend (NestJS + Prisma). Applies migrations and seeds the two companies on start.
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
EXPOSE 4000
# 1) wait for Postgres and bring the database schema up to date (retries for up to ~2 minutes)
# 2) make sure Bita, Kohinoor, chart of accounts and the super admin exist (idempotent: never
#    overwrites data or passwords)  3) start the API.
CMD ["sh", "-c", "n=0; until npx prisma migrate deploy; do n=$((n+1)); [ $n -ge 40 ] && exit 1; echo 'database not ready, retrying in 3s'; sleep 3; done && ERP_SEED_ONLY_SUPERADMIN=1 npm run seed:erp && node dist/main.js"]
