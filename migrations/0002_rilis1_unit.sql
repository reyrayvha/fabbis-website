-- Rilis 1: data unit untuk halaman tiap bidang (lihat docs/DECISIONS.md).
-- short_name: nama pendek di judul ("PAO"); name tetap kepanjangannya.
-- main_duty: tugas utama, tampil sebagai label di halaman bidang.
-- Kode unit dijadikan huruf kecil supaya sama dengan alamat /pengurus/{code}.

ALTER TABLE units
    ADD COLUMN short_name text,
    ADD COLUMN main_duty  text NOT NULL DEFAULT '';

UPDATE units AS u SET code = v.code, short_name = v.short_name, name = v.name, main_duty = v.main_duty
FROM (VALUES
    ('EXOFFICIO',  'ex-officio', 'Ex-officio', 'Pimpinan inti',                         'Memimpin organisasi'),
    ('PAO',        'pao',        'PAO',        'Pengembangan Aparatur dan Organisasi',  'Tour and Exhibition, rapat kerja, pleno tengah, Musyag'),
    ('KOMPER',     'komper',     'KOMPER',     'Kompetisi dan Pertandingan',            'Event 5on5 antar fakultas dan antar SMA'),
    ('KOMINFO',    'kominfo',    'KOMINFO',    'Komunikasi dan Informasi',              'Konten dan publikasi'),
    ('MANAJERIAL', 'manajerial', 'Manajerial', 'Manajerial',                            'Manajer atlet'),
    ('STIKMAS',    'stikmas',    'STIKMAS',    'Logistik dan Manajemen Aset',           'Aset dan logistik'),
    ('MIKATIF',    'mikatif',    'MIKATIF',    'Ekonomi Kreatif',                       'Sponsor dan penjualan'),
    ('PEMBINAAN',  'pembinaan',  'Pembinaan',  'Pembinaan',                             'Latihan atlet non-inti, pembinaan wasit, fun game')
) AS v (old_code, code, short_name, name, main_duty)
WHERE u.code = v.old_code;

-- Unit yang mungkin ditambah manual sebelum migrasi ini tetap punya nama pendek.
UPDATE units SET short_name = name WHERE short_name IS NULL;
ALTER TABLE units ALTER COLUMN short_name SET NOT NULL;

-- Jabatan awal tiap bidang (Ex-officio sudah punya jabatannya sendiri dari 0001).
INSERT INTO positions (unit_id, name, sort_order)
SELECT u.id, p.name, p.sort_order
FROM units u
CROSS JOIN (VALUES ('Kepala bidang', 1), ('Sekretaris bidang', 2), ('Anggota', 3)) AS p (name, sort_order)
WHERE u.code <> 'ex-officio'
ON CONFLICT (unit_id, name) DO NOTHING;
