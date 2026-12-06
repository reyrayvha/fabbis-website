-- Rilis 2: jaringan alumni (lihat docs/API.md, bagian Alumni dan demisioner).
-- Alumni bisa mendaftarkan diri; kirimannya menunggu persetujuan admin sebelum tampil.
-- Kota dan pekerjaan hanya tampil di situs bila alumni mengizinkan (show_details).

ALTER TABLE alumni
    ADD COLUMN domicile       text CHECK (domicile IS NULL OR char_length(domicile) BETWEEN 2 AND 60),
    ADD COLUMN occupation     text CHECK (occupation IS NULL OR char_length(occupation) BETWEEN 2 AND 80),
    ADD COLUMN show_details   boolean NOT NULL DEFAULT false,
    ADD COLUMN status         review_status NOT NULL DEFAULT 'disetujui',
    ADD COLUMN self_submitted boolean NOT NULL DEFAULT false;

CREATE INDEX alumni_menunggu ON alumni (created_at) WHERE status = 'menunggu' AND deleted_at IS NULL;
