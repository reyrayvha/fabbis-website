import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Panel admin", template: "%s | Admin FABBIS" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="flex flex-1 flex-col bg-white">{children}</div>;
}
