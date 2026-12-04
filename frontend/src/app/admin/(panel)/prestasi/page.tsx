import type { Metadata } from "next";
import { AchievementAdmin } from "./achievement-admin";

export const metadata: Metadata = { title: "Prestasi" };

export default function AdminPrestasiPage() {
  return <AchievementAdmin />;
}
