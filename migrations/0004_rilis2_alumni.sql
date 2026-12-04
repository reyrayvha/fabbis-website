-- Rilis 2: alumni dan demisioner (lihat docs/API.md, bagian Alumni dan demisioner).
-- Urutan status anggota: aktif, demisioner (mantan pengurus yang baru selesai menjabat), alumni.
-- Demisioner tetap di members. Alumni disimpan di tabel sendiri, bisa berasal dari anggota atau
-- ditambahkan langsung untuk alumni lama yang tidak pernah tercatat sebagai anggota.

-- Nilai enum baru tidak dipakai di migrasi ini, jadi aman dijalankan di dalam transaksi.
ALTER TYPE member_status ADD VALUE 'demisioner' BEFORE 'alumni';

CREATE TABLE alumni (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name       text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
    cohort_year     smallint,                       -- angkatan; boleh kosong untuk alumni lama
    major           text,
    graduation_year smallint,
    nim             text,                           -- privat, boleh kosong
    whatsapp        text,                           -- privat, boleh kosong
    member_id       bigint REFERENCES members (id) ON DELETE SET NULL, -- bila berasal dari anggota
    deleted_at      timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    CHECK (graduation_year IS NULL OR cohort_year IS NULL OR graduation_year >= cohort_year)
);
-- Unik hanya di antara alumni yang belum dihapus, supaya data yang dihapus bisa dibuat lagi.
CREATE UNIQUE INDEX alumni_nim_unik ON alumni (nim) WHERE deleted_at IS NULL AND nim IS NOT NULL;
CREATE UNIQUE INDEX alumni_member_unik ON alumni (member_id)
    WHERE deleted_at IS NULL AND member_id IS NOT NULL;
CREATE INDEX alumni_per_angkatan ON alumni (cohort_year DESC NULLS LAST, lower(full_name))
    WHERE deleted_at IS NULL;

-- Anggota yang sudah berstatus alumni sebelum tabel ini ada ikut dicatat sebagai alumni.
INSERT INTO alumni (full_name, cohort_year, major, graduation_year, nim, whatsapp, member_id)
SELECT full_name, cohort_year, major, graduation_year, nim, whatsapp, id
FROM members
WHERE status = 'alumni' AND deleted_at IS NULL;
