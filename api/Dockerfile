FROM node:24-alpine AS build
ENV NODE_OPTIONS=--dns-result-order=ipv4first
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json ./api/package.json
COPY web/package.json ./web/package.json
RUN npm ci --workspace api --include-workspace-root=false --no-audit --no-fund --fetch-retries=5 --fetch-retry-mintimeout=5000 --fetch-retry-maxtimeout=30000 --fetch-timeout=120000
COPY api ./api
RUN npm run build --workspace api

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY api/package.json ./api/package.json
COPY web/package.json ./web/package.json
RUN npm ci --omit=dev --workspace api --include-workspace-root=false --no-audit --no-fund --fetch-retries=5 --fetch-retry-mintimeout=5000 --fetch-retry-maxtimeout=30000 --fetch-timeout=120000 && npm cache clean --force
COPY --from=build /app/api/dist ./api/dist
COPY supabase/migrations ./api/migrations
WORKDIR /app/api
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
