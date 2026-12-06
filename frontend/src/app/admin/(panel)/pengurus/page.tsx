import type { Metadata } from "next";
import { BoardAdmin } from "./board-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Pengurus" };

export default function AdminPengurusPage() {
  return <BoardAdmin />;
}
