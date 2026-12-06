import type { Metadata } from "next";
import { FunGameAdmin } from "./fun-game-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Fun game" };

export default function AdminFunGamePage() {
  return <FunGameAdmin />;
}
