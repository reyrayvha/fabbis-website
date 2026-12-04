import type { Metadata } from "next";
import { AlumniAdmin } from "./alumni-admin";

export const metadata: Metadata = { title: "Alumni" };

export default function AdminAlumniPage() {
  return <AlumniAdmin />;
}
