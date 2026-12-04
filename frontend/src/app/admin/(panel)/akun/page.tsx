import type { Metadata } from "next";
import { AccountAdmin } from "./account-admin";

export const metadata: Metadata = { title: "Akun admin" };

export default function AdminAkunPage() {
  return <AccountAdmin />;
}
