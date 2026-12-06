import type { Metadata } from "next";
import { RefereeAdmin } from "./referee-admin";

export const metadata: Metadata = { title: "Permintaan wasit" };

export default function AdminWasitPage() {
  return <RefereeAdmin />;
}
