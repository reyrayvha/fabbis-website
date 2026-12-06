"use client";

import Link from "next/link";
import { useAdmin } from "@/components/admin/admin-shell";
import { ACHIEVEMENT_ROLES, ALUMNI_ROLES, ATHLETE_ROLES, FUN_GAME_ROLES, MEMBER_READ_ROLES, REFEREE_ROLES, REGISTRATION_ROLES, ROLE_LABEL, canAccess } from "@/lib/api";

type Tile = { href: string; title: string; text: string; dark?: boolean };

export function AdminHome() {
  const admin = useAdmin();
  const tiles: Tile[] = [
    { href: "/admin/komentar", title: "Komentar", text: "Setujui atau tolak komentar berita. Komentar baru tampil di situs setelah disetujui." },
  ];
  if (canAccess(admin.role)) {
    tiles.push(
      { href: "/admin/berita", title: "Berita", text: "Tulis, terbitkan, dan arsipkan berita beserta foto sampulnya.", dark: true },
      { href: "/admin/berita/baru", title: "Tulis berita", text: "Langsung buka formulir berita baru." },
      { href: "/admin/galeri", title: "Galeri", text: "Album foto per kegiatan. Foto terbaru tampil di coverflow Beranda.", dark: true },
      { href: "/admin/situs", title: "Profil situs", text: "Kenalan, visi, cerita Tentang, alamat, Instagram, dan TikTok." },
      { href: "/admin/jadwal", title: "Jadwal latihan", text: "Atur hari, jam, dan tempat latihan yang tampil di Beranda.", dark: true },
      { href: "/admin/pengurus", title: "Pengurus", text: "Tentang tiap bidang, jabatan, dan siapa pengurusnya periode ini." },
    );
  }
  if (canAccess(admin.role, REGISTRATION_ROLES)) {
    const dark = tiles.length % 2 === 0;
    tiles.push(
      { href: "/admin/pendaftaran", title: "Pendaftaran", text: "Lihat pendaftar, tandai hadir Tour and Exhibition, jadikan anggota.", dark },
      { href: "/admin/periode", title: "Periode", text: "Buat periode, atur tanggal buka dan tutup pendaftaran.", dark: !dark },
    );
  }
  if (canAccess(admin.role, MEMBER_READ_ROLES)) {
    tiles.push({ href: "/admin/anggota", title: "Anggota", text: "Data anggota beserta fotonya; ubah status ke demisioner atau jadikan alumni.", dark: tiles.length % 2 === 0 });
  }
  if (canAccess(admin.role, ALUMNI_ROLES)) {
    tiles.push({ href: "/admin/alumni", title: "Alumni", text: "Daftar alumni, termasuk alumni lama. Situs hanya menampilkan nama dan angkatan.", dark: tiles.length % 2 === 0 });
  }
  if (canAccess(admin.role, ATHLETE_ROLES)) {
    tiles.push({ href: "/admin/atlet", title: "Atlet", text: "Tetapkan atlet periode aktif: posisi, kelompok, nomor punggung.", dark: tiles.length % 2 === 0 });
  }
  if (canAccess(admin.role, ACHIEVEMENT_ROLES)) {
    tiles.push({ href: "/admin/prestasi", title: "Prestasi", text: "Catat kejuaraan yang diraih FABBIS. Tiga terbaru tampil di Beranda.", dark: tiles.length % 2 === 0 });
  }
  if (canAccess(admin.role, REFEREE_ROLES)) {
    tiles.push({ href: "/admin/wasit", title: "Permintaan wasit", text: "Setujui atau tolak permintaan wasit, hubungi pemohon lewat WhatsApp, atur tarif.", dark: tiles.length % 2 === 0 });
  }
  if (canAccess(admin.role, FUN_GAME_ROLES)) {
    tiles.push({ href: "/admin/fun-game", title: "Fun game", text: "Buat acara fun game, lihat pesertanya, dan atur tautan grup WhatsApp.", dark: tiles.length % 2 === 0 });
  }
  if (admin.role === "super_admin") {
    tiles.push({ href: "/admin/akun", title: "Akun admin", text: "Buat akun pengurus, atur role, reset password, nonaktifkan.", dark: tiles.length % 2 === 0 });
  }
  tiles.push({ href: "/admin/password", title: "Ganti password", text: "Ganti password akunmu sendiri.", dark: tiles.length % 2 === 0 });

  return (
    <>
      <h1 className="display text-[48px] sm:text-[64px]">Halo, {admin.full_name}</h1>
      <p className="mt-3 text-abu">
        Masuk sebagai <span className="font-semibold text-arang">{ROLE_LABEL[admin.role]}</span> ({admin.email}).
      </p>

      {tiles.length > 0 && (
        <ul className="mt-10 grid max-w-[880px] gap-4 sm:grid-cols-2">
          {tiles.map((t) => (
            <li key={t.href}>
              <Link
                href={t.href}
                className={`flex min-h-[140px] flex-col justify-between rounded-[14px] p-6 transition-colors ${t.dark ? "bg-arang text-white hover:bg-merah" : "border-2 border-arang hover:bg-blush"}`}
              >
                <span className="display text-[36px]">{t.title}</span>
                <span className={`text-[15px] ${t.dark ? "text-[#e9dcda]" : "text-abu"}`}>{t.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
