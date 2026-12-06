import type { Metadata } from "next";
import { PasswordForm } from "./password-form";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Ganti password" };

export default function AdminPasswordPage() {
  return <PasswordForm />;
}
