import type { Metadata } from "next";
import { NotFoundContent } from "@/components/not-found-content";

export const metadata: Metadata = { title: "Halaman tidak ditemukan", robots: { index: false } };

/** 404 di dalam situs publik: berita yang diarsipkan, kode bidang yang salah. Header dan footer tetap tampil. */
export default function PublicNotFound() {
  return <NotFoundContent logo={false} />;
}
