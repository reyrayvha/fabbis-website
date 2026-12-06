-- Ulang tahun anggota (Rilis 2, 2026-12-07; lihat docs/DECISIONS.md).
-- Hanya tanggal dan bulan, tanpa tahun: cukup untuk ucapan, dan umur tidak tersimpan.
-- Keduanya kosong atau keduanya terisi; tanggal harus ada di bulan itu (29 Februari boleh).

ALTER TABLE members
    ADD COLUMN birth_day smallint,
    ADD COLUMN birth_month smallint,
    ADD CONSTRAINT members_ulang_tahun_sah CHECK (
        (birth_day IS NULL AND birth_month IS NULL)
        OR (birth_month BETWEEN 1 AND 12
            AND birth_day BETWEEN 1 AND CASE
                WHEN birth_month = 2 THEN 29
                WHEN birth_month IN (4, 6, 9, 11) THEN 30
                ELSE 31
            END)
    );

ALTER TABLE registrations
    ADD COLUMN birth_day smallint,
    ADD COLUMN birth_month smallint,
    ADD CONSTRAINT registrations_ulang_tahun_sah CHECK (
        (birth_day IS NULL AND birth_month IS NULL)
        OR (birth_month BETWEEN 1 AND 12
            AND birth_day BETWEEN 1 AND CASE
                WHEN birth_month = 2 THEN 29
                WHEN birth_month IN (4, 6, 9, 11) THEN 30
                ELSE 31
            END)
    );

-- Mencari yang berulang tahun hari ini atau dalam waktu dekat.
CREATE INDEX members_ulang_tahun ON members (birth_month, birth_day) WHERE deleted_at IS NULL;
