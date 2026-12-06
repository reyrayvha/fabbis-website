import type { Metadata } from "next";
import { CommentAdmin } from "./comment-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Komentar" };

export default function AdminKomentarPage() {
  return <CommentAdmin />;
}
