import type { Metadata } from "next";
import { NewNews } from "./new-news";

export const metadata: Metadata = { title: "Tulis berita" };

export default function BeritaBaruPage() {
  return <NewNews />;
}
