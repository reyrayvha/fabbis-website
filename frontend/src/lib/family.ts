// Keluarga FABBIS: atlet dan pengurus digabung, satu orang satu kartu (dicocokkan lewat id anggota).
import { EX_OFFICIO, badgeOf, isLead } from "./organization";
import { POSITION_LABEL, type Athlete, type Socials, type Unit } from "./types";

/** Kelompok saringan: "atlet" atau kode unit. */
export type FamilyCard = {
  id: number;
  name: string;
  photo: string | null;
  /** Peran digabung, misalnya "Ketua Umum · Point guard". */
  role: string;
  /** Teks ledakan kartu: jabatan pimpinan, atau posisi atlet. */
  badge?: string;
  sub?: string;
  number: number | null;
  /** Media sosial untuk sisi belakang kartu. */
  socials: Socials;
};

type Draft = { id: number; name: string; photo: string | null; roles: string[]; leadBadge?: string; athlete?: Athlete; socials: Socials };

/**
 * Urutan: Ex-officio, lalu bidang menurut urutan unit (pimpinan dulu, sesuai urutan API), lalu atlet lainnya.
 * `withUnit`: tulis nama pendek unit di belakang jabatan bidang ("Kepala bidang PAO"); di halaman bidang tidak perlu.
 */
export function buildFamily(athletes: Athlete[], units: Unit[], withUnit = true): FamilyCard[] {
  const byId = new Map<number, Draft>();
  const order: Draft[] = [];
  const ordered = [...units.filter((u) => u.code === EX_OFFICIO), ...units.filter((u) => u.code !== EX_OFFICIO)];

  for (const unit of ordered) {
    for (const p of unit.board) {
      let d = byId.get(p.member_id);
      if (!d) {
        d = { id: p.member_id, name: p.full_name, photo: p.photo_url, roles: [], socials: { instagram: p.instagram, tiktok: p.tiktok } };
        byId.set(p.member_id, d);
        order.push(d);
      }
      const suffix = withUnit && unit.code !== EX_OFFICIO ? ` ${unit.short_name}` : "";
      d.roles.push(`${p.position}${suffix}`);
      if (!d.leadBadge && isLead(p)) d.leadBadge = badgeOf(p.position);
    }
  }

  for (const a of athletes) {
    let d = byId.get(a.id);
    if (!d) {
      d = { id: a.id, name: a.full_name, photo: a.photo_url, roles: [], socials: { instagram: a.instagram, tiktok: a.tiktok } };
      byId.set(a.id, d);
      order.push(d);
    }
    d.athlete = a;
    d.photo ??= a.photo_url;
    d.roles.push(POSITION_LABEL[a.position]);
  }

  return order.map((d) => ({
    id: d.id,
    name: d.name,
    photo: d.photo,
    role: d.roles.join(" · "),
    badge: d.leadBadge ?? d.athlete?.position,
    sub: d.athlete?.major,
    number: d.athlete?.jersey_number ?? null,
    socials: d.socials,
  }));
}
