FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json ./api/package.json
COPY web/package.json ./web/package.json
RUN npm ci --workspace api --include-workspace-root=false
COPY api ./api
RUN npm run build --workspace api

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY api/package.json ./api/package.json
COPY web/package.json ./web/package.json
RUN npm ci --omit=dev --workspace api --include-workspace-root=false && npm cache clean --force
COPY --from=build /app/api/dist ./api/dist
COPY supabase/migrations ./api/migrations
WORKDIR /app/api
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
