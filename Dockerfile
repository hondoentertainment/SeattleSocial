FROM node:22-bookworm-slim AS site
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client ./
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production DB_PATH=/data/seattlesocial.db
WORKDIR /app/api
COPY api/package*.json ./
RUN npm ci --omit=dev
COPY api ./
COPY --from=site /app/client/dist /app/client/dist
RUN mkdir /data && chown node /data
VOLUME /data
USER node
EXPOSE 3001
CMD ["node", "server.js"]
