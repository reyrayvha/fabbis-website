import type { Metadata } from "next";
import { FunGameAdmin } from "./fun-game-admin";

export const metadata: Metadata = { title: "Fun game" };

export default function AdminFunGamePage() {
  return <FunGameAdmin />;
}
