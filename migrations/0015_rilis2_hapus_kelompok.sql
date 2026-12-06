-- Kelompok atlet (inti/pembinaan) dihapus (Rilis 2, 2026-12-07; lihat docs/DECISIONS.md).
-- Dibuat untuk absensi Rilis 4 yang ditiadakan; tidak tampil di publik dan tidak ada lagi di
-- formulir, jadi nilainya hanya bawaan "pembinaan" yang tidak dipilih siapa pun.

ALTER TABLE athletes DROP COLUMN squad;
DROP TYPE athlete_squad;
