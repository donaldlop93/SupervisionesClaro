FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY deploy/api/main.js ./main.js
COPY supabase/migrations ./migrations
USER node
EXPOSE 3000
CMD ["node", "main.js"]
