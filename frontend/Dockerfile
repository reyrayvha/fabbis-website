# Image frontend untuk produksi. Dibangun dari folder akar repo:
#   docker build -f frontend/Dockerfile --build-arg SITE_URL=https://domain-anda .
# Biasanya lewat docker-compose.prod.yml, tidak dijalankan langsung.

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Alamat situs ditanam saat build (tautan pratinjau berbagi). Alamat backend ditanam untuk
# penerusan /api di Next.js (dipakai optimasi gambar); selebihnya Caddy yang meneruskan /api.
ARG SITE_URL=http://localhost
ENV SITE_URL=$SITE_URL \
    API_URL=http://backend:8080 \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    API_URL=http://backend:8080 \
    NEXT_TELEMETRY_DISABLED=1
# Hanya hasil build mandiri (standalone): tanpa node_modules penuh, jadi image kecil.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
