import type { Metadata } from "next";
import { TemplateAdmin } from "./template-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Template ulang tahun" };

export default function AdminTemplateUlangTahunPage() {
  return <TemplateAdmin />;
}
