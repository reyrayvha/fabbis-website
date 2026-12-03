import type { NextConfig } from "next";

// Alamat backend Axum. Permintaan ke /api/* diteruskan ke sana, jadi browser hanya
// berbicara dengan satu domain (cookie sesi tetap aman), sama seperti di balik Caddy saat produksi.
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8080";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
