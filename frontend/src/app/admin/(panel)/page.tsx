import type { Metadata } from "next";
import { AdminHome } from "./admin-home";

export const metadata: Metadata = { title: "Beranda admin" };

export default function AdminPage() {
  return <AdminHome />;
}
