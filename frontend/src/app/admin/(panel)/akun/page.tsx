import type { Metadata } from "next";
import { AccountAdmin } from "./account-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Akun admin" };

export default function AdminAkunPage() {
  return <AccountAdmin />;
}
