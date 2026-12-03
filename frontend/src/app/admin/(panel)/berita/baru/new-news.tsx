"use client";

import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { NewsForm } from "@/components/admin/news-form";
import { canAccess } from "@/lib/api";

export function NewNews() {
  const admin = useAdmin();
  return canAccess(admin.role) ? <NewsForm /> : <NoAccess />;
}
