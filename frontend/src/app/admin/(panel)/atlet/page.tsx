import { redirect } from "next/navigation";

// Menu Atlet digabung ke Anggota (bagian Main basket di formulir), lihat docs/DECISIONS.md.
// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export default function AdminAtletPage() {
  redirect("/admin/anggota");
}
