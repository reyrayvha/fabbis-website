import type { Metadata } from "next";
import { MessageAdmin } from "./message-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Pesan dan kesan" };

export default function AdminPesanPage() {
  return <MessageAdmin />;
}
