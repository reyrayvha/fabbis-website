"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, createContext, use, useCallback, useEffect, useRef, useState } from "react";
import { type Admin, type AdminRole, ACHIEVEMENT_ROLES, ALUMNI_ROLES, ATHLETE_ROLES, ApiError, FUN_GAME_ROLES, MEMBER_READ_ROLES, REFEREE_ROLES, REGISTRATION_ROLES, ROLE_LABEL, auth, canAccess } from "@/lib/api";

const AdminContext = createContext<Admin | null>(null);

/** Admin yang sedang login. Hanya dipakai di dalam halaman panel (selalu sudah login). */
export function useAdmin(): Admin {
  const admin = use(AdminContext);
  if (!admin) throw new Error("useAdmin dipakai di luar AdminShell");
  return admin;
}

/** `roles` kosong: SA dan KOMINFO. `superOnly`: hanya super admin. Tanpa keduanya: semua admin. */
type NavItem = { href: string; label: string; roles?: AdminRole[]; superOnly?: boolean };
type NavGroup = { title: string | null; items: NavItem[] };

const NAV: NavGroup[] = [
  { title: null, items: [{ href: "/admin", label: "Beranda" }] },
  {
    title: "Konten",
    items: [
      { href: "/admin/berita", label: "Berita", roles: [] },
      { href: "/admin/galeri", label: "Galeri", roles: [] },
      { href: "/admin/prestasi", label: "Prestasi", roles: ACHIEVEMENT_ROLES },
      { href: "/admin/komentar", label: "Komentar" },
    ],
  },
  {
    title: "Orang",
    items: [
      { href: "/admin/anggota", label: "Anggota", roles: MEMBER_READ_ROLES },
      { href: "/admin/atlet", label: "Atlet", roles: ATHLETE_ROLES },
      { href: "/admin/pengurus", label: "Pengurus", roles: [] },
      { href: "/admin/alumni", label: "Alumni", roles: ALUMNI_ROLES },
      { href: "/admin/pesan", label: "Pesan dan kesan", roles: ALUMNI_ROLES },
    ],
  },
  {
    title: "Pendaftaran",
    items: [
      { href: "/admin/pendaftaran", label: "Pendaftar", roles: REGISTRATION_ROLES },
      { href: "/admin/periode", label: "Periode", roles: REGISTRATION_ROLES },
    ],
  },
  {
    title: "Kegiatan",
    items: [
      { href: "/admin/jadwal", label: "Jadwal", roles: [] },
      { href: "/admin/fun-game", label: "Fun game", roles: FUN_GAME_ROLES },
      { href: "/admin/wasit", label: "Wasit", roles: REFEREE_ROLES },
    ],
  },
  {
    title: "Pengaturan",
    items: [
      { href: "/admin/situs", label: "Situs", roles: [] },
      { href: "/admin/akun", label: "Akun", superOnly: true },
    ],
  },
];

function visible(item: NavItem, admin: Admin) {
  if (item.superOnly) return admin.role === "super_admin";
  return !item.roles || canAccess(admin.role, item.roles);
}

/** Menu yang boleh dibuka role ini; kelompok kosong dibuang. */
function navFor(admin: Admin): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => visible(i, admin)) })).filter((g) => g.items.length > 0);
}

const linkClass =
  "flex min-h-10 items-center rounded-lg px-3 lg:min-h-8 text-[15px] font-semibold text-[#cdbfbc] transition-colors hover:bg-arang-2 hover:text-white aria-[current=page]:bg-merah aria-[current=page]:text-white";

function NavLinks({ groups, pathname, onNavigate }: { groups: NavGroup[]; pathname: string | null; onNavigate?: () => void }) {
  const isActive = (href: string) => pathname !== null && (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  return groups.map((g) => (
    <div key={g.title ?? "utama"} className="mt-3 first:mt-0">
      {g.title && <p className="px-3 pb-1 text-[12px] font-bold tracking-[0.14em] text-[#9d8f8c] uppercase">{g.title}</p>}
      <ul className="grid gap-0.5">
        {g.items.map((n) => (
          <li key={n.href}>
            <Link href={n.href} onClick={onNavigate} aria-current={isActive(n.href) ? "page" : undefined} className={linkClass}>
              {n.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  ));
}

/** Alamat halaman baru diketahui saat diminta (rute dinamis), jadi dipisah dan dibungkus Suspense. */
function ActiveNavLinks(props: { groups: NavGroup[]; onNavigate?: () => void }) {
  return <NavLinks {...props} pathname={usePathname()} />;
}

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white">
        <Image src="/logo-fabbis.png" alt="" width={30} height={30} />
      </span>
      <span className="display text-[22px]">Admin FABBIS</span>
    </Link>
  );
}

/** Isi menu: kelompok menu, lalu akun (nama, role, password, lihat situs, keluar). Dipakai di samping dan di laci. */
function MenuBody({ admin, groups, onNavigate, onLogout, leaving }: { admin: Admin; groups: NavGroup[]; onNavigate?: () => void; onLogout: () => void; leaving: boolean }) {
  return (
    <div className="flex flex-1 flex-col overflow-y-auto">
      <nav aria-label="Menu admin" className="px-3 py-3">
        <Suspense fallback={<NavLinks groups={groups} pathname={null} />}>
          <ActiveNavLinks groups={groups} onNavigate={onNavigate} />
        </Suspense>
      </nav>
      <div className="mt-auto border-t border-arang-3 px-5 py-3">
        <p className="truncate text-[14px] font-semibold">
          {admin.full_name} <span className="font-normal text-[#cdbfbc]">· {ROLE_LABEL[admin.role]}</span>
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-[#cdbfbc]">
          <Link href="/admin/password" onClick={onNavigate} className="underline-offset-2 hover:text-white hover:underline">
            Password
          </Link>
          <a href="/" target="_blank" rel="noopener" className="underline-offset-2 hover:text-white hover:underline">
            Lihat situs ↗
          </a>
          <button
            type="button"
            onClick={onLogout}
            disabled={leaving}
            className="ml-auto min-h-9 rounded-lg border-2 border-arang-3 px-3 font-semibold text-white transition-colors hover:border-merah hover:bg-merah disabled:opacity-60"
          >
            {leaving ? "Keluar…" : "Keluar"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Laci menu untuk ponsel dan tablet. Tutup dengan tombol, Escape, klik latar, atau memilih menu. */
function MenuDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-arang/60" />
      <div id="menu-admin" role="dialog" aria-modal="true" aria-label="Menu admin" className="absolute inset-y-0 left-0 flex w-[min(300px,86vw)] flex-col bg-arang text-white">
        <div className="flex min-h-16 items-center justify-between border-b-[6px] border-merah px-5">
          <Brand />
          <button ref={closeRef} type="button" onClick={onClose} className="grid size-10 place-items-center rounded-lg text-[24px] hover:bg-arang-2" aria-label="Tutup menu">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

type State = { kind: "loading" } | { kind: "ready"; admin: Admin } | { kind: "error"; message: string };

/** Kerangka panel: cek login, menu berkelompok sesuai role, tombol keluar. Belum login dikirim ke /admin/login. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [leaving, setLeaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const fetchMe = useCallback(
    () =>
      auth.me().then(
        (admin) => setState({ kind: "ready", admin }),
        (err) => {
          if (err instanceof ApiError && err.status === 401) router.replace("/admin/login");
          else setState({ kind: "error", message: err instanceof ApiError ? err.message : "Gagal memuat data." });
        },
      ),
    [router],
  );

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  async function logout() {
    setLeaving(true);
    try {
      await auth.logout();
    } finally {
      router.replace("/admin/login");
    }
  }

  const admin = state.kind === "ready" ? state.admin : null;
  const groups = admin ? navFor(admin) : [];

  return (
    <>
      {/* Bilah atas di ponsel dan tablet. */}
      <header className="sticky top-0 z-40 border-b-[6px] border-merah bg-arang text-white lg:hidden">
        <div className="flex min-h-16 items-center justify-between gap-4 px-5">
          <Brand />
          {admin && (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-controls="menu-admin"
              className="flex min-h-10 items-center gap-2 rounded-lg border-2 border-arang-3 px-3.5 text-[15px] font-semibold hover:border-white"
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              Menu
            </button>
          )}
        </div>
      </header>

      {admin && (
        <>
          {/* Menu samping di layar lebar. */}
          <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r-[6px] border-merah bg-arang text-white lg:flex">
            <div className="flex min-h-16 items-center border-b border-arang-3 px-5">
              <Brand />
            </div>
            <MenuBody admin={admin} groups={groups} onLogout={logout} leaving={leaving} />
          </aside>
          <MenuDrawer open={menuOpen} onClose={closeMenu}>
            <MenuBody admin={admin} groups={groups} onNavigate={closeMenu} onLogout={logout} leaving={leaving} />
          </MenuDrawer>
        </>
      )}

      <main id="isi" className={`flex-1 px-5 py-8 sm:px-8 lg:px-10 lg:py-10 ${admin ? "lg:ml-60" : ""}`}>
        <div className="mx-auto max-w-[1200px]">
          {state.kind === "loading" && <p className="text-abu">Memuat…</p>}
          {state.kind === "error" && (
            <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-6">
              <p className="font-semibold">{state.message}</p>
              <button
                type="button"
                onClick={() => {
                  setState({ kind: "loading" });
                  fetchMe();
                }}
                className="mt-4 rounded-lg bg-arang px-4 py-2 font-semibold text-white"
              >
                Coba lagi
              </button>
            </div>
          )}
          {admin && <AdminContext value={admin}>{children}</AdminContext>}
        </div>
      </main>
    </>
  );
}

/** Pesan untuk halaman yang tidak boleh dibuka role ini. */
export function NoAccess() {
  return (
    <div role="alert" className="max-w-[560px] rounded-[14px] border-2 border-garis p-6">
      <h1 className="display text-[36px]">Tidak ada akses</h1>
      <p className="mt-2 text-abu">Akun kamu tidak punya akses ke bagian ini. Minta super admin atau KOMINFO bila perlu.</p>
      <Link href="/admin" className="mt-4 inline-block font-semibold text-merah underline">
        Kembali ke beranda admin
      </Link>
    </div>
  );
}
