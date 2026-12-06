-- Template kartu ulang tahun buatan KOMINFO (Rilis 2, 2026-12-07; lihat docs/DECISIONS.md).
-- Latar adalah gambar yang diunggah lewat media; tata letak (kotak foto, nama, tanggal) disimpan
-- sebagai JSON yang sudah diperiksa server. Template yang dipakai dan teks ucapan ada di
-- site_settings (kunci birthday_template_id dan birthday_greeting); kosong = bawaan.

CREATE TABLE birthday_templates (
    id            bigserial PRIMARY KEY,
    name          text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
    background_id bigint NOT NULL REFERENCES media (id),
    layout        jsonb NOT NULL,
    created_by    bigint REFERENCES admin_users (id) ON DELETE SET NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);
