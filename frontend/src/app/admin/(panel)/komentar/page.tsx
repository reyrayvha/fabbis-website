import type { Metadata } from "next";
import { CommentAdmin } from "./comment-admin";

export const metadata: Metadata = { title: "Komentar" };

export default function AdminKomentarPage() {
  return <CommentAdmin />;
}
