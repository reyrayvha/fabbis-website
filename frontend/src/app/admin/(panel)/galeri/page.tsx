import type { Metadata } from "next";
import { GalleryAdmin } from "./gallery-admin";

export const metadata: Metadata = { title: "Galeri" };

export default function AdminGaleriPage() {
  return <GalleryAdmin />;
}
