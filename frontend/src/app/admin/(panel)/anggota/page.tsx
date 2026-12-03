import type { Metadata } from "next";
import { MemberAdmin } from "./member-admin";

export const metadata: Metadata = { title: "Anggota" };

export default function AdminAnggotaPage() {
  return <MemberAdmin />;
}
