import type { NextConfig } from "next";

// Alamat backend Axum. Permintaan ke /api/* diteruskan ke sana, jadi browser hanya
// berbicara dengan satu domain (cookie sesi tetap aman), sama seperti di balik Caddy saat produksi.
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8080";

const nextConfig: NextConfig = {
  // Image Docker produksi memakai hasil build mandiri (frontend/Dockerfile); `next start` tidak.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Halaman Atlet diganti Keluarga (2026-12-06), lalu Keluarga menjadi Tim (2026-12-07); lihat docs/DECISIONS.md.
  async redirects() {
    return [
      { source: "/atlet", destination: "/tim", permanent: true },
      { source: "/keluarga", destination: "/tim", permanent: true },
    ];
  },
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
