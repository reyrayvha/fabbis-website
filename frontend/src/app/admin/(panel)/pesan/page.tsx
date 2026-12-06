import type { Metadata } from "next";
import { MessageAdmin } from "./message-admin";

export const metadata: Metadata = { title: "Pesan dan kesan" };

export default function AdminPesanPage() {
  return <MessageAdmin />;
}
