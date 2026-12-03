import type { Metadata } from "next";
import { AthleteAdmin } from "./athlete-admin";

export const metadata: Metadata = { title: "Atlet" };

export default function AdminAtletPage() {
  return <AthleteAdmin />;
}
