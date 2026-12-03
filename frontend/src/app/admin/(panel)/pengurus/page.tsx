import type { Metadata } from "next";
import { BoardAdmin } from "./board-admin";

export const metadata: Metadata = { title: "Pengurus" };

export default function AdminPengurusPage() {
  return <BoardAdmin />;
}
