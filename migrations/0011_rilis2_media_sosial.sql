-- Media sosial anggota untuk sisi belakang kartu (Rilis 2, 2026-12-06; lihat docs/DECISIONS.md).
-- Disimpan sebagai username huruf kecil tanpa "@"; backend merapikan tautan atau "@" yang ditempel pengurus.
ALTER TABLE members
    ADD COLUMN instagram text CHECK (instagram IS NULL OR instagram ~ '^[a-z0-9._]{1,30}$'),
    ADD COLUMN tiktok text CHECK (tiktok IS NULL OR tiktok ~ '^[a-z0-9._]{2,24}$');
