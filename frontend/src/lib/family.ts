// Keluarga FABBIS: atlet dan pengurus digabung, satu orang satu kartu (dicocokkan lewat id anggota).
import { EX_OFFICIO, badgeOf, isLead } from "./organization";
import { POSITION_LABEL, type Athlete, type Unit } from "./types";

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
  groups: string[];
};

export type FamilyFilter = { key: string; label: string; href: string; linkLabel: string };

type Draft = { id: number; name: string; photo: string | null; roles: string[]; leadBadge?: string; athlete?: Athlete; groups: string[] };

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
        d = { id: p.member_id, name: p.full_name, photo: p.photo_url, roles: [], groups: [] };
        byId.set(p.member_id, d);
        order.push(d);
      }
      const suffix = withUnit && unit.code !== EX_OFFICIO ? ` ${unit.short_name}` : "";
      d.roles.push(`${p.position}${suffix}`);
      if (!d.leadBadge && isLead(p)) d.leadBadge = badgeOf(p.position);
      if (!d.groups.includes(unit.code)) d.groups.push(unit.code);
    }
  }

  for (const a of athletes) {
    let d = byId.get(a.id);
    if (!d) {
      d = { id: a.id, name: a.full_name, photo: a.photo_url, roles: [], groups: [] };
      byId.set(a.id, d);
      order.push(d);
    }
    d.athlete = a;
    d.photo ??= a.photo_url;
    d.roles.push(POSITION_LABEL[a.position]);
    d.groups.push("atlet");
  }

  return order.map((d) => ({
    id: d.id,
    name: d.name,
    photo: d.photo,
    role: d.roles.join(" · "),
    badge: d.leadBadge ?? d.athlete?.position,
    sub: d.athlete?.major,
    number: d.athlete?.jersey_number ?? null,
    groups: d.groups,
  }));
}

/** Tombol saring: Semua, Atlet, lalu unit yang punya orang (urutan sama dengan kartu). */
export function familyFilters(cards: FamilyCard[], units: Unit[]): FamilyFilter[] {
  const has = (key: string) => cards.some((c) => c.groups.includes(key));
  const ordered = [...units.filter((u) => u.code === EX_OFFICIO), ...units.filter((u) => u.code !== EX_OFFICIO)];
  return [
    { key: "semua", label: "Semua", href: "/atlet", linkLabel: "Lihat semua atlet" },
    ...(has("atlet") ? [{ key: "atlet", label: "Atlet", href: "/atlet", linkLabel: "Lihat semua atlet" }] : []),
    ...ordered.filter((u) => has(u.code)).map((u) => ({ key: u.code, label: u.short_name, href: `/pengurus/${u.code}`, linkLabel: u.code === EX_OFFICIO ? "Lihat Ex-officio" : `Lihat bidang ${u.short_name}` })),
  ];
}
