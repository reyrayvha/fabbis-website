import type { Metadata } from "next";
import { NewsAdminList } from "./news-admin-list";

export const metadata: Metadata = { title: "Berita" };

export default function AdminBeritaPage() {
  return <NewsAdminList />;
}
