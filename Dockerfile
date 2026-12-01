FROM node:24-bookworm-slim

# Knjižnice za Chrome (Remotion render) + pisave z emojiji in zastavicami.
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates libnss3 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libgbm1 libasound2 \
      libxrandr2 libxkbcommon0 libxfixes3 libxcomposite1 libxdamage1 libpango-1.0-0 libcairo2 libcups2 \
      fonts-noto-color-emoji fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
# CUDA različica ONNX ni potrebna (render teče na CPU).
RUN npm ci --omit=dev --onnxruntime-node-install-cuda=skip && npm cache clean --force

COPY . .
RUN npx remotion browser ensure \
    && npx tsx scripts/bundle.ts \
    && mkdir -p /data && chown node:node /data

ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data \
    BUNDLE_DIR=/app/build/bundle

USER node
EXPOSE 3000
CMD ["node", "--import", "tsx", "src/server/index.ts"]
