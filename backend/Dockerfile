# Image backend untuk produksi. Dibangun dari folder akar repo (butuh folder migrations/):
#   docker build -f backend/Dockerfile .
# Biasanya lewat docker-compose.prod.yml, tidak dijalankan langsung.

FROM rust:1-slim-bookworm AS build
WORKDIR /app
# Unduh dan kompilasi dependensi dulu dengan kode kosong, supaya build berikutnya cepat
# bila hanya kode yang berubah.
COPY backend/Cargo.toml backend/Cargo.lock backend/
RUN mkdir backend/src && echo "fn main() {}" > backend/src/main.rs && touch backend/src/lib.rs \
    && cargo build --release --locked --manifest-path backend/Cargo.toml \
    && rm -r backend/src
COPY migrations migrations
COPY backend/build.rs backend/build.rs
COPY backend/src backend/src
# `touch` supaya cargo tahu kode sungguhan menggantikan kode kosong tadi.
RUN touch backend/src/main.rs backend/src/lib.rs \
    && cargo build --release --locked --manifest-path backend/Cargo.toml

FROM debian:bookworm-slim
RUN useradd --system --uid 10001 --no-create-home fabbis \
    && mkdir -p /data/uploads && chown fabbis /data/uploads
COPY --from=build /app/backend/target/release/fabbis-backend /usr/local/bin/fabbis-backend
USER fabbis
ENV BIND_ADDR=0.0.0.0:8080 \
    UPLOAD_DIR=/data/uploads \
    RUST_LOG=fabbis_backend=info,tower_http=info
EXPOSE 8080
CMD ["fabbis-backend"]
