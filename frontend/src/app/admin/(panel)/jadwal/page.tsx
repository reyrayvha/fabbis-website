import type { Metadata } from "next";
import { ScheduleAdmin } from "./schedule-admin";

export const metadata: Metadata = { title: "Jadwal latihan" };

export default function AdminJadwalPage() {
  return <ScheduleAdmin />;
}
