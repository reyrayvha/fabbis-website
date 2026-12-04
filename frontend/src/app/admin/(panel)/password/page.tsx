import type { Metadata } from "next";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Ganti password" };

export default function AdminPasswordPage() {
  return <PasswordForm />;
}
