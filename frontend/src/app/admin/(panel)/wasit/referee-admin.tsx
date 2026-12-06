"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ApiError, REFEREE_ROLES, adminReferees, canAccess } from "@/lib/api";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { REVIEW_STATUS_LABEL, type AdminRefereePage, type AdminRefereeRequest, type ReviewStatus } from "@/lib/types";

const TABS: (ReviewStatus | null)[] = ["menunggu", "disetujui", "ditolak", null];

type List = { kind: "loading" } | { kind: "ready"; result: AdminRefereePage } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

const EMPTY: Record<string, string> = {
  menunggu: "Tidak ada permintaan yang menunggu.",
  disetujui: "Belum ada permintaan yang disetujui.",
  ditolak: "Tidak ada permintaan yang ditolak.",
  semua: "Belum ada permintaan wasit.",
};

/** Pesan WhatsApp siap kirim, sesuai status permintaan. */
function waMessage(r: AdminRefereeRequest) {
  const acara = `${r.event_name} (${formatDate(r.event_date)}, ${r.location})`;
  const rincian = `${r.match_count} match × ${r.referees_per_match} wasit × ${formatRupiah(r.fee_per_referee)} = ${formatRupiah(r.total_fee)}`;
  if (r.status === "disetujui") {
    return `Halo ${r.requester_name}, permintaan wasit FABBIS untuk ${acara} kami setujui. Biaya: ${rincian}. Kami kabari cara pembayarannya di sini. Terima kasih.`;
  }
  if (r.status === "ditolak") {
    return `Halo ${r.requester_name}, mohon maaf, permintaan wasit FABBIS untuk ${acara} belum bisa kami penuhi. Terima kasih sudah menghubungi FABBIS.`;
  }
  return `Halo ${r.requester_name}, kami pengurus FABBIS. Kami sedang memeriksa permintaan wasit untuk ${acara} (${rincian}).`;
}

export function RefereeAdmin() {
  const admin = useAdmin();
  if (!canAccess(admin.role, REFEREE_ROLES)) return <NoAccess />;
  return (
    <div className="max-w-[960px]">
      <h1 className="display text-[48px]">Permintaan wasit</h1>
      <p className="max-w-[62ch] text-abu">
        Permintaan dari halaman Minta wasit. Setelah disetujui atau ditolak, kabari pemohon lewat tombol WhatsApp. Pembayaran di luar situs.
      </p>
      <FeeBox />
      <RequestList />
    </div>
  );
}

function FeeBox() {
  const id = useId();
  const [fee, setFee] = useState<number | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    adminReferees.fee().then(
      (f) => {
        setFee(f.fee_per_referee);
        setValue(String(f.fee_per_referee));
      },
      (err) => setNotice({ ok: false, text: message(err, "Gagal memuat tarif.") }),
    );
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(value.replace(/\D/g, ""));
    if (!Number.isInteger(n) || n < 1000 || n > 1_000_000) {
      setNotice({ ok: false, text: "Tarif Rp1.000–Rp1.000.000." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const saved = await adminReferees.saveFee(n);
      setFee(saved.fee_per_referee);
      setValue(String(saved.fee_per_referee));
      setNotice({ ok: true, text: `Tarif menjadi ${formatRupiah(saved.fee_per_referee)} per wasit per match. Berlaku untuk permintaan baru.` });
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan tarif.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="mt-6 max-w-[520px] rounded-[14px] border-2 border-arang p-5">
      <label htmlFor={`${id}-tarif`} className="font-semibold">
        Tarif per wasit untuk satu match
      </label>
      <p className="text-[14px] text-abu">Sekarang {fee === null ? "…" : formatRupiah(fee)}. Permintaan lama tetap memakai tarif saat diajukan.</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <span className="font-semibold">Rp</span>
        <input
          id={`${id}-tarif`}
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 7))}
          className="w-40 rounded-lg border-2 border-garis bg-white px-3.5 py-2 text-[16px] outline-none focus:border-arang"
        />
        <button type="submit" disabled={busy || fee === null} className="rounded-lg bg-arang px-4 py-2 font-semibold text-white disabled:opacity-60">
          {busy ? "Menyimpan…" : "Simpan tarif"}
        </button>
      </div>
      <div aria-live="polite">
        {notice && <p className={`mt-3 rounded-lg px-4 py-2.5 text-[15px] font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
      </div>
    </form>
  );
}

function RequestList() {
  const [status, setStatus] = useState<ReviewStatus | null>("menunggu");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List>({ kind: "loading" });
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    () =>
      adminReferees.list(status, page).then(
        (result) => setList({ kind: "ready", result }),
        (err) => setList({ kind: "error", message: message(err, "Gagal memuat permintaan wasit.") }),
      ),
    [status, page],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function act(r: AdminRefereeRequest, next: ReviewStatus, text: string) {
    setBusy(r.id);
    setNotice(null);
    try {
      await adminReferees.setStatus(r.id, next);
      setNotice({ ok: true, text });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  async function remove(r: AdminRefereeRequest) {
    if (!window.confirm(`Hapus permanen permintaan ${r.event_name} dari ${r.requester_name}? Tindakan ini tidak bisa dibatalkan.`)) return;
    setBusy(r.id);
    setNotice(null);
    try {
      await adminReferees.remove(r.id);
      setNotice({ ok: true, text: `Permintaan ${r.event_name} dihapus permanen.` });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menghapus. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  const counts = list.kind === "ready" ? list.result.counts : null;
  const pages = list.kind === "ready" ? Math.max(1, Math.ceil(list.result.total / list.result.per_page)) : 1;

  return (
    <>
      <div role="group" aria-label="Saring status" className="mt-8 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t ?? "semua"}
            type="button"
            aria-pressed={status === t}
            onClick={() => {
              setStatus(t);
              setPage(1);
              setList({ kind: "loading" });
              setNotice(null);
            }}
            className="min-h-11 rounded-full border-2 border-garis px-4 text-[15px] font-semibold transition-colors hover:border-arang aria-pressed:border-arang aria-pressed:bg-arang aria-pressed:text-white"
          >
            {t ? REVIEW_STATUS_LABEL[t] : "Semua"}
            {t && counts ? ` (${counts[t]})` : ""}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4">
        {notice && <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
      </div>

      <div className="mt-4">
        {list.kind === "loading" && <p className="text-abu">Memuat permintaan…</p>}
        {list.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{list.message}</p>
            <button type="button" onClick={() => { setList({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {list.kind === "ready" && list.result.total === 0 && (
          <p className="rounded-[14px] border-2 border-dashed border-garis p-8 font-semibold">{EMPTY[status ?? "semua"]}</p>
        )}
        {list.kind === "ready" && list.result.total > 0 && (
          <>
            <ul className="divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {list.result.data.map((r) => (
                <li key={r.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-[19px] font-bold">{r.event_name}</span>
                    <span className="font-semibold">{formatDate(r.event_date)}</span>
                    {status === null && <span className="rounded-md bg-garis px-2 py-0.5 text-[13px] font-semibold">{REVIEW_STATUS_LABEL[r.status]}</span>}
                  </div>
                  <p className="text-[15px] text-abu">{r.location}</p>
                  <dl className="mt-3 grid gap-x-6 gap-y-1 text-[15px] sm:grid-cols-2">
                    <div>
                      <dt className="inline text-abu">Pemohon: </dt>
                      <dd className="inline font-semibold">
                        {r.requester_name}, {r.organization}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-abu">WhatsApp: </dt>
                      <dd className="inline font-semibold">+{r.whatsapp}</dd>
                    </div>
                    <div>
                      <dt className="inline text-abu">Wasit: </dt>
                      <dd className="inline font-semibold">
                        {r.match_count} match × {r.referees_per_match} wasit × {formatRupiah(r.fee_per_referee)}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-abu">Total: </dt>
                      <dd className="inline text-[17px] font-bold text-merah">{formatRupiah(r.total_fee)}</dd>
                    </div>
                  </dl>
                  {r.notes && <p className="mt-2 max-w-[70ch] whitespace-pre-line break-words rounded-lg bg-blush px-3 py-2 text-[15px]">{r.notes}</p>}
                  <p className="mt-2 text-[13px] text-abu">Diajukan {formatDateTime(r.created_at)}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {r.status !== "disetujui" && (
                      <button type="button" disabled={busy !== null} onClick={() => act(r, "disetujui", `Permintaan ${r.event_name} disetujui. Kabari pemohon lewat WhatsApp.`)} className="rounded-lg bg-merah px-4 py-1.5 text-[15px] font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
                        Setujui
                      </button>
                    )}
                    {r.status !== "ditolak" && (
                      <button type="button" disabled={busy !== null} onClick={() => act(r, "ditolak", `Permintaan ${r.event_name} ditolak. Kabari pemohon lewat WhatsApp.`)} className="rounded-lg border-2 border-arang px-4 py-1.5 text-[15px] font-semibold transition-colors hover:bg-blush disabled:opacity-60">
                        Tolak
                      </button>
                    )}
                    <a
                      href={`https://wa.me/${r.whatsapp}?text=${encodeURIComponent(waMessage(r))}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border-2 border-[#1d5b2a] px-4 py-1.5 text-[15px] font-semibold text-[#1d5b2a] transition-colors hover:bg-[#eaf6ec]"
                    >
                      Hubungi lewat WhatsApp
                    </a>
                    {r.status !== "menunggu" && (
                      <button type="button" disabled={busy !== null} onClick={() => act(r, "menunggu", `Permintaan ${r.event_name} dikembalikan ke antrean.`)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-arang disabled:opacity-60">
                        Kembalikan ke antrean
                      </button>
                    )}
                    <button type="button" disabled={busy !== null} onClick={() => remove(r)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
                      {busy === r.id ? "Memproses…" : "Hapus"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <nav aria-label="Halaman" className="mt-5 flex items-center gap-4">
                <button type="button" disabled={page <= 1} onClick={() => { setList({ kind: "loading" }); setPage((p) => p - 1); }} className="rounded-lg border-2 border-garis px-4 py-2 font-semibold disabled:opacity-50">
                  Sebelumnya
                </button>
                <span className="text-[15px] text-abu">
                  Halaman {page} dari {pages}
                </span>
                <button type="button" disabled={page >= pages} onClick={() => { setList({ kind: "loading" }); setPage((p) => p + 1); }} className="rounded-lg border-2 border-garis px-4 py-2 font-semibold disabled:opacity-50">
                  Berikutnya
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </>
  );
}
