# CLIENT TRADE BOT — один контейнер Railway (API + Bot + Mini App)
FROM node:22-bookworm-slim
RUN apt-get update -y && apt-get install -y openssl curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/bot/package.json apps/bot/
COPY apps/collector/package.json apps/collector/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/

RUN npm install --ignore-scripts

COPY packages/shared packages/shared
COPY apps/api apps/api
COPY apps/bot apps/bot
COPY apps/collector apps/collector
COPY apps/web apps/web
COPY scripts/start-railway.sh scripts/start-railway.sh
COPY railway.toml railway.toml

RUN npm run db:generate -w @trade-app/api \
  && npm run build -w @trade-app/shared \
  && npm run build -w @trade-app/api \
  && npm run build -w @trade-app/bot \
  && npm run build -w @trade-app/collector \
  && npm run build -w @trade-app/web \
  && test -f /app/apps/web/dist/index.html \
  && cd apps/api && DATABASE_URL="file:./prod.db" npx prisma db push --accept-data-loss

ENV NODE_ENV=production
ENV SERVE_WEB=true
ENV WEBAPP_URL=http://127.0.0.1:3101
ENV WEB_DIST_PATH=/app/apps/web/dist
ENV DATABASE_URL=file:./prod.db
ENV MARKET_DATA_MODE=platform
ENV PLATFORM_SYNTHETIC_FALLBACK=false
ENV BRIDGE_ANCHORED_PULSE=true
ENV COLLECTOR_ENABLED=true
ENV APP_VERSION=1.6.0-collector-24-7
ENV COLLECTOR_PUSH_INTERVAL_MS=100
ENV OTC_STREAM_MS=250
ENV SIGNAL_PRICE_WAIT_MS=3000
ENV PO_WS_URL=wss://api-eu.po.market/socket.io/?EIO=4&transport=websocket
EXPOSE 3101
CMD ["npm", "run", "start:railway"]
