import type { Metadata } from "next";
import { SiteAdmin } from "./site-admin";

export const metadata: Metadata = { title: "Profil situs" };

export default function AdminSitusPage() {
  return <SiteAdmin />;
}
