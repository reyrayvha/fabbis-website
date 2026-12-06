-- Template ulang tahun cukup gambar dari Canva (2026-12-07; lihat docs/DECISIONS.md).
-- Foto, nama, dan tanggal selalu ditaruh di posisi tetap desain bawaan, jadi tata letak tidak disimpan.

ALTER TABLE birthday_templates DROP COLUMN layout;
