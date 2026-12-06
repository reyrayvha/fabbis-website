"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, createContext, use, useCallback, useEffect, useState } from "react";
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

const NAV: NavItem[] = [
  { href: "/admin", label: "Beranda" },
  { href: "/admin/berita", label: "Berita", roles: [] },
  { href: "/admin/galeri", label: "Galeri", roles: [] },
  { href: "/admin/komentar", label: "Komentar" },
  { href: "/admin/jadwal", label: "Jadwal", roles: [] },
  { href: "/admin/pendaftaran", label: "Pendaftaran", roles: REGISTRATION_ROLES },
  { href: "/admin/periode", label: "Periode", roles: REGISTRATION_ROLES },
  { href: "/admin/anggota", label: "Anggota", roles: MEMBER_READ_ROLES },
  { href: "/admin/alumni", label: "Alumni", roles: ALUMNI_ROLES },
  { href: "/admin/atlet", label: "Atlet", roles: ATHLETE_ROLES },
  { href: "/admin/prestasi", label: "Prestasi", roles: ACHIEVEMENT_ROLES },
  { href: "/admin/wasit", label: "Wasit", roles: REFEREE_ROLES },
  { href: "/admin/fun-game", label: "Fun game", roles: FUN_GAME_ROLES },
  { href: "/admin/pengurus", label: "Pengurus", roles: [] },
  { href: "/admin/situs", label: "Situs", roles: [] },
  { href: "/admin/akun", label: "Akun", superOnly: true },
];

function visible(item: NavItem, admin: Admin) {
  if (item.superOnly) return admin.role === "super_admin";
  return !item.roles || canAccess(admin.role, item.roles);
}

const navClass =
  "rounded-lg px-3 py-2 text-[15px] font-semibold text-[#cdbfbc] transition-colors hover:text-white aria-[current=page]:bg-arang-2 aria-[current=page]:text-white";

function NavLinks({ items, pathname }: { items: NavItem[]; pathname: string | null }) {
  const isActive = (href: string) =>
    pathname !== null && (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  return items.map((n) => (
    <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={navClass}>
      {n.label}
    </Link>
  ));
}

/** Alamat halaman baru diketahui saat diminta (rute dinamis), jadi dipisah dan dibungkus Suspense. */
function ActiveNavLinks({ items }: { items: NavItem[] }) {
  return <NavLinks items={items} pathname={usePathname()} />;
}

type State = { kind: "loading" } | { kind: "ready"; admin: Admin } | { kind: "error"; message: string };

/** Kerangka panel: cek login, menu sesuai role, tombol keluar. Belum login dikirim ke /admin/login. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [leaving, setLeaving] = useState(false);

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
  const nav = admin ? NAV.filter((n) => visible(n, admin)) : [];

  return (
    <>
      <header className="border-b-[6px] border-merah bg-arang text-white">
        <div className="wrap flex min-h-16 flex-wrap items-center gap-x-6 gap-y-2 py-2">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-white">
              <Image src="/logo-fabbis.png" alt="" width={30} height={30} />
            </span>
            <span className="display text-[22px]">Admin FABBIS</span>
          </Link>
          {admin && (
            <>
              <nav aria-label="Menu admin" className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
                <Suspense fallback={<NavLinks items={nav} pathname={null} />}>
                  <ActiveNavLinks items={nav} />
                </Suspense>
              </nav>
              <div className="ml-auto flex items-center gap-3">
                <Link
                  href="/admin/password"
                  title="Ganti password"
                  className="text-right text-[13px] leading-tight text-[#cdbfbc] underline-offset-2 hover:text-white hover:underline"
                >
                  <span className="hidden md:inline">
                    {admin.full_name}
                    <br />
                    {ROLE_LABEL[admin.role]}
                  </span>
                  <span className="md:hidden">Password</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  disabled={leaving}
                  className="rounded-lg border-2 border-arang-3 px-4 py-2 text-[15px] font-semibold transition-colors hover:border-merah hover:bg-merah disabled:opacity-60"
                >
                  {leaving ? "Keluar…" : "Keluar"}
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      <main id="isi" className="wrap flex-1 py-10">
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
