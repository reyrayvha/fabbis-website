import type { Metadata } from "next";
import { PeriodAdmin } from "./period-admin";

export const metadata: Metadata = { title: "Periode" };

export default function AdminPeriodePage() {
  return <PeriodAdmin />;
}
