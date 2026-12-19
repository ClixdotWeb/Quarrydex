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
# 1) bring the database schema up to date  2) make sure Bita, Kohinoor, chart of accounts and the
# super admin exist (idempotent: never overwrites data or passwords)  3) start the API.
CMD ["sh", "-c", "npx prisma migrate deploy && ERP_SEED_ONLY_SUPERADMIN=1 npm run seed:erp && node dist/main.js"]
