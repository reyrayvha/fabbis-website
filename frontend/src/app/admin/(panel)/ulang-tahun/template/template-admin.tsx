"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { useFileDrop } from "@/components/admin/file-drop";
import {
  ApiError,
  IMAGE_TYPES,
  MAX_UPLOAD_BYTES,
  adminBirthdays,
  canAccess,
  uploadMedia,
} from "@/lib/api";
import {
  type CardPerson,
  drawBirthdayCard,
  drawBlankBackground,
  saveBlob,
} from "@/lib/birthday-card";
import type { BirthdayTemplate, BirthdayTemplates } from "@/lib/types";

type State =
  | { kind: "loading" }
  | { kind: "ready"; templates: BirthdayTemplates; sample: CardPerson }
  | { kind: "error"; message: string };
type Notice = { ok: boolean; text: string } | null;

const FALLBACK_SAMPLE: CardPerson = {
  full_name: "Nama Contoh",
  photo_url: null,
  birth_day: 17,
  birth_month: 8,
};

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export function TemplateAdmin() {
  const admin = useAdmin();
  if (!canAccess(admin.role)) return <NoAccess />;
  return <TemplatePage />;
}

function TemplatePage() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [notice, setNotice] = useState<Notice>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([adminBirthdays.templates(), adminBirthdays.list()]).then(
        ([templates, birthdays]) => {
          // Contoh hasil memakai anggota sungguhan yang berfoto bila ada, supaya terlihat seperti kartu sebenarnya.
          const p =
            birthdays.data.find((b) => b.photo_url) ?? birthdays.data[0];
          setState({
            kind: "ready",
            templates,
            sample: p
              ? {
                  full_name: p.full_name,
                  photo_url: p.photo_url,
                  birth_day: p.birth_day,
                  birth_month: p.birth_month,
                }
              : FALLBACK_SAMPLE,
          });
        },
        (err) =>
          setState({
            kind: "error",
            message: message(err, "Gagal memuat template."),
          }),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function download(make: () => Promise<Blob>, fileName: string) {
    try {
      saveBlob(await make(), fileName);
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : "Gagal membuat gambar.",
      });
    }
  }

  if (state.kind === "loading")
    return <p className="text-abu">Memuat template…</p>;
  if (state.kind === "error")
    return (
      <div
        role="alert"
        className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5"
      >
        <p className="font-semibold">{state.message}</p>
        <button
          type="button"
          onClick={() => {
            setState({ kind: "loading" });
            load();
          }}
          className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white"
        >
          Coba lagi
        </button>
      </div>
    );

  const { templates, sample } = state;

  async function saveSettings(
    activeId: number | null,
    done: string,
  ) {
    setBusy(true);
    setNotice(null);
    try {
      const saved = await adminBirthdays.saveSettings({
        active_id: activeId,
      });
      setState((s) =>
        s.kind === "ready"
          ? { ...s, templates: { ...s.templates, ...saved } }
          : s,
      );
      setNotice({ ok: true, text: done });
    } catch (err) {
      setNotice({
        ok: false,
        text: message(err, "Gagal menyimpan. Coba lagi."),
      });
    } finally {
      setBusy(false);
    }
  }

  async function remove(t: BirthdayTemplate) {
    if (
      !window.confirm(
        `Hapus template "${t.name}"? ${t.id === templates.active_id ? "Kartu akan kembali memakai Bawaan FABBIS." : ""}`,
      )
    )
      return;
    setBusy(true);
    setNotice(null);
    try {
      await adminBirthdays.removeTemplate(t.id);
      setNotice({ ok: true, text: `Template "${t.name}" dihapus.` });
      await load();
    } catch (err) {
      setNotice({
        ok: false,
        text: message(err, "Gagal menghapus. Coba lagi."),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-[1100px]">
      <p>
        <Link
          href="/admin/ulang-tahun"
          className="font-semibold text-merah underline"
        >
          ← Ulang tahun
        </Link>
      </p>
      <h1 className="display mt-2 text-[44px] sm:text-[48px]">
        Template kartu
      </h1>

      <div aria-live="polite" className="mt-3">
        {notice && (
          <p
            className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}
          >
            {notice.text}
          </p>
        )}
      </div>

      <section aria-labelledby="tpl-daftar" className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="tpl-daftar" className="display text-[30px]">
            Daftar template
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                download(drawBlankBackground, "latar-ulang-tahun-fabbis.png")
              }
              className="min-h-11 rounded-lg border-2 border-arang bg-white px-4 font-semibold transition-colors hover:bg-garis"
            >
              Unduh latar contoh
            </button>
            {!adding && (
              <button
                type="button"
                onClick={() => {
                  setAdding(true);
                  setNotice(null);
                }}
                className="min-h-11 rounded-lg bg-merah px-5 font-semibold text-white transition-colors hover:bg-merah-tua"
              >
                + Unggah template
              </button>
            )}
          </div>
        </div>
        <p className="mt-1 max-w-[70ch] text-[15px] text-abu">
          Gambar di bawah adalah contoh hasil kartunya. Template yang{" "}
          <strong>Dipakai</strong> otomatis dipakai Unduh kartu.
        </p>

        {adding && (
          <UploadForm
            sample={sample}
            onCancel={() => setAdding(false)}
            onSaved={async (t) => {
              setAdding(false);
              setNotice({
                ok: true,
                text: `Template "${t.name}" tersimpan. Klik Pakai supaya otomatis dipakai Unduh kartu.`,
              });
              await load();
            }}
          />
        )}

        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          <li
            className={`flex flex-col rounded-[14px] border-2 p-3 ${templates.active_id === null ? "border-arang shadow-[4px_4px_0_var(--color-arang)]" : "border-garis"}`}
          >
            <CardPreview person={sample} background={null} />
            <p className="mt-2 font-bold">Bawaan FABBIS</p>
            <TemplateActions
              active={templates.active_id === null}
              busy={busy}
              onUse={() =>
                saveSettings(
                  null,
                  "Kartu kembali memakai Bawaan FABBIS.",
                )
              }
            />
          </li>
          {templates.data.map((t) => (
            <li
              key={t.id}
              className={`flex flex-col rounded-[14px] border-2 p-3 ${t.id === templates.active_id ? "border-arang shadow-[4px_4px_0_var(--color-arang)]" : "border-garis"}`}
            >
              <CardPreview person={sample} background={t.background_url} />
              <p className="mt-2 break-words font-bold">{t.name}</p>
              <TemplateActions
                active={t.id === templates.active_id}
                busy={busy}
                onUse={() =>
                  saveSettings(
                    t.id,
                    `Template "${t.name}" sekarang dipakai.`,
                  )
                }
              >
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(t)}
                  className="rounded-lg px-2 py-1.5 text-[14px] font-semibold text-abu hover:text-merah"
                >
                  Hapus
                </button>
              </TemplateActions>
            </li>
          ))}
        </ul>
      </section>

    </div>
  );
}

/** Contoh hasil kartu (digambar di browser seperti Unduh kartu). */
function CardPreview({
  person,
  background,
  label,
}: {
  person: CardPerson;
  background: string | null;
  label?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    drawBirthdayCard(person, background).then(
      (blob) => {
        made = URL.createObjectURL(blob);
        if (alive) setUrl(made);
        else URL.revokeObjectURL(made);
      },
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [person, background]);
  return (
    <div className="relative aspect-[9/16] overflow-hidden rounded-lg bg-garis">
      {url ? (
        // Gambar buatan browser (blob:), tidak lewat optimasi next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={label ?? "Contoh hasil kartu"}
          className="size-full object-cover"
        />
      ) : (
        <p className="grid size-full place-items-center p-3 text-center text-[14px] text-abu">
          {failed ? "Contoh gagal dibuat" : "Membuat contoh…"}
        </p>
      )}
    </div>
  );
}

function TemplateActions({
  active,
  busy,
  onUse,
  children,
}: {
  active: boolean;
  busy: boolean;
  onUse: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {active ? (
        <span className="rounded-md bg-arang px-2.5 py-1 text-[14px] font-bold text-white">
          Dipakai
        </span>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={onUse}
          className="rounded-lg bg-arang px-3 py-1.5 text-[14px] font-semibold text-white transition-colors hover:bg-merah disabled:opacity-60"
        >
          Pakai
        </button>
      )}
      {children}
    </div>
  );
}

/** Unggah gambar dari Canva, lihat contoh hasilnya, beri nama, simpan. */
function UploadForm({
  sample,
  onCancel,
  onSaved,
}: {
  sample: CardPerson;
  onCancel: () => void;
  onSaved: (t: BirthdayTemplate) => void;
}) {
  const id = useId();
  const [name, setName] = useState("");
  const [background, setBackground] = useState<{
    id: number;
    url: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sizeNote, setSizeNote] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.split(",").includes(file.type))
      return setError("Gambar harus PNG, JPG, atau WebP.");
    if (file.size > MAX_UPLOAD_BYTES)
      return setError(
        "Gambar maksimal 5 MB. Di Canva, unduh sebagai JPG supaya lebih kecil.",
      );
    setError(null);
    setSizeNote(null);
    // Ukuran gambar: bukan 9:16 tetap boleh, tapi tepinya akan terpotong.
    const probe = new Image();
    const objectUrl = URL.createObjectURL(file);
    probe.onload = () => {
      if (Math.abs(probe.width / probe.height - 9 / 16) > 0.02)
        setSizeNote(
          `Ukuran gambar ${probe.width}×${probe.height}, bukan 1080×1920. Tepinya akan terpotong; cek contoh hasilnya.`,
        );
      URL.revokeObjectURL(objectUrl);
    };
    probe.src = objectUrl;
    setUploading(true);
    try {
      const up = await uploadMedia(file);
      setBackground({ id: up.id, url: up.url });
      if (!name.trim())
        setName(
          file.name
            .replace(/\.[a-z0-9]+$/i, "")
            .replace(/[-_]+/g, " ")
            .slice(0, 60),
        );
    } catch (err) {
      setError(message(err, "Gagal mengunggah gambar."));
    } finally {
      setUploading(false);
    }
  }
  const drop = useFileDrop((files) => pick(files[0]), uploading);

  async function save() {
    if (!background) return setError("Pilih gambar template dulu.");
    if (!name.trim())
      return setError('Isi nama template, misalnya "Story merah 2027".');
    setSaving(true);
    setError(null);
    try {
      onSaved(
        await adminBirthdays.createTemplate({
          name: name.trim(),
          background_id: background.id,
        }),
      );
    } catch (err) {
      setError(message(err, "Gagal menyimpan template."));
      setSaving(false);
    }
  }

  return (
    <div className="mt-4 grid gap-6 rounded-[14px] border-2 border-arang p-5 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
      <div>
        <p className="mb-1.5 font-semibold">Contoh hasil</p>
        {background ? (
          <CardPreview
            person={sample}
            background={background.url}
            label={`Contoh hasil kartu ${sample.full_name}`}
          />
        ) : (
          <div className="grid aspect-[9/16] place-items-center rounded-lg border-2 border-dashed border-garis p-4 text-center text-[14px] text-abu">
            Pilih gambar untuk melihat contohnya.
          </div>
        )}
      </div>
      <div className="space-y-5">
        <div
          {...drop.props}
          className={`rounded-[14px] border-2 border-dashed p-4 transition-colors ${drop.over ? "border-merah bg-blush" : "border-garis"}`}
        >
          <p className="font-semibold">Gambar dari Canva</p>
          <p className="text-[14px] text-abu">
            PNG atau JPG 1080×1920, maksimal 5 MB.{" "}
            {drop.over ? "Lepas di sini." : "Bisa juga diseret ke sini."}
          </p>
          <input
            ref={fileInput}
            type="file"
            accept={IMAGE_TYPES}
            className="sr-only"
            id={`${id}-gambar`}
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInput.current?.click()}
            className="mt-2 rounded-lg bg-arang px-4 py-2 font-semibold text-white transition-colors hover:bg-merah disabled:opacity-60"
          >
            {uploading
              ? "Mengunggah…"
              : background
                ? "Ganti gambar"
                : "Pilih gambar"}
          </button>
          {sizeNote && (
            <p className="mt-2 text-[14px] font-semibold text-merah">
              {sizeNote}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-nama`} className="font-semibold">
            Nama template
          </label>
          <input
            id={`${id}-nama`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="Story merah 2027"
            className="mt-1.5 block w-full max-w-[420px] rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 outline-none focus:border-arang"
          />
        </div>
        <div aria-live="polite">
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah"
            >
              {error}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={saving || uploading}
            onClick={save}
            className="min-h-11 rounded-lg bg-merah px-5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60"
          >
            {saving ? "Menyimpan…" : "Simpan template"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="min-h-11 rounded-lg px-4 font-semibold text-abu hover:text-arang"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}

