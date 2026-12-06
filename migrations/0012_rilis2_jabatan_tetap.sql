-- Jabatan tetap (docs/DECISIONS.md, "Jabatan tetap", 2026-12-06).
-- Tiap bidang: Kepala bidang, Sekretaris bidang, Staff ahli, Anggota. Ex-officio: Ketua Umum, Sekretaris Umum, Bendahara Umum.
-- max_holders 1 = paling banyak satu orang per periode; NULL = tanpa batas. Aturan dijaga di backend.
-- Data lama dirapikan: jabatan bernama lain dipindah ke jabatan tetap, kelebihan pemegang jabatan tunggal ke Anggota,
-- dan orang berjabatan ganda di satu bidang disisakan jabatan tertingginya.

ALTER TABLE positions
    ADD COLUMN max_holders smallint CHECK (max_holders IS NULL OR max_holders >= 1);

CREATE TEMPORARY TABLE jabatan_tetap (ex_officio boolean, name text, sort_order smallint, max_holders smallint)
ON COMMIT DROP;
INSERT INTO jabatan_tetap VALUES
    (false, 'Kepala bidang', 1, 1),
    (false, 'Sekretaris bidang', 2, 1),
    (false, 'Staff ahli', 3, NULL),
    (false, 'Anggota', 4, NULL),
    (true, 'Ketua Umum', 1, 1),
    (true, 'Sekretaris Umum', 2, 1),
    (true, 'Bendahara Umum', 3, 1);

-- 1. Pasang jabatan tetap di tiap unit.
INSERT INTO positions (unit_id, name, sort_order, max_holders)
SELECT u.id, j.name, j.sort_order, j.max_holders
FROM units u
JOIN jabatan_tetap j ON j.ex_officio = (u.code = 'ex-officio')
ON CONFLICT (unit_id, name) DO UPDATE
SET sort_order = EXCLUDED.sort_order, max_holders = EXCLUDED.max_holders;

-- 2. Pindahkan pengurus dari jabatan lain.
CREATE TEMPORARY TABLE jabatan_lain ON COMMIT DROP AS
SELECT p.id, p.unit_id, u.code = 'ex-officio' AS ex_officio,
       (SELECT t.id FROM positions t
        WHERE t.unit_id = p.unit_id AND lower(t.name) = lower(p.name) AND t.name <> p.name
          AND EXISTS (SELECT 1 FROM jabatan_tetap j WHERE j.name = t.name)) AS same_name,
       (SELECT t.id FROM positions t WHERE t.unit_id = p.unit_id AND t.name = 'Anggota') AS anggota
FROM positions p
JOIN units u ON u.id = p.unit_id
WHERE NOT EXISTS (
    SELECT 1 FROM jabatan_tetap j WHERE j.name = p.name AND j.ex_officio = (u.code = 'ex-officio')
);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM jabatan_lain l JOIN board_assignments b ON b.position_id = l.id
        WHERE l.ex_officio AND l.same_name IS NULL
    ) THEN
        RAISE EXCEPTION 'Ada pengurus Ex-officio di jabatan selain Ketua Umum, Sekretaris Umum, Bendahara Umum. Pindahkan dulu secara manual.';
    END IF;
END $$;

-- Ke jabatan tetap bernama sama; bila jabatan itu tunggal dan sudah terisi di periode itu, ke Anggota.
INSERT INTO board_assignments (period_id, position_id, member_id)
SELECT b.period_id,
       CASE
           WHEN l.same_name IS NOT NULL AND NOT EXISTS (
               SELECT 1 FROM board_assignments x JOIN positions t ON t.id = x.position_id
               WHERE x.position_id = l.same_name AND x.period_id = b.period_id AND t.max_holders = 1
           ) THEN l.same_name
           ELSE coalesce(l.anggota, l.same_name)
       END,
       b.member_id
FROM board_assignments b
JOIN jabatan_lain l ON l.id = b.position_id
ON CONFLICT DO NOTHING;

DELETE FROM board_assignments WHERE position_id IN (SELECT id FROM jabatan_lain);
DELETE FROM positions WHERE id IN (SELECT id FROM jabatan_lain);

-- 3. Satu orang satu jabatan per bidang per periode: sisakan jabatan tertinggi (sort_order terkecil).
DELETE FROM board_assignments b
USING positions p
WHERE p.id = b.position_id
  AND EXISTS (
      SELECT 1 FROM board_assignments x JOIN positions q ON q.id = x.position_id
      WHERE x.period_id = b.period_id AND x.member_id = b.member_id
        AND q.unit_id = p.unit_id AND q.sort_order < p.sort_order
  );

-- 4. Jabatan tunggal yang terisi lebih dari satu orang: sisakan id anggota terkecil, sisanya ke Anggota.
CREATE TEMPORARY TABLE kelebihan ON COMMIT DROP AS
SELECT b.period_id, b.position_id, b.member_id, p.unit_id
FROM board_assignments b
JOIN positions p ON p.id = b.position_id
WHERE p.max_holders = 1
  AND EXISTS (
      SELECT 1 FROM board_assignments x
      WHERE x.period_id = b.period_id AND x.position_id = b.position_id AND x.member_id < b.member_id
  );

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM kelebihan k
        WHERE NOT EXISTS (SELECT 1 FROM positions a WHERE a.unit_id = k.unit_id AND a.name = 'Anggota')
    ) THEN
        RAISE EXCEPTION 'Ada jabatan Ex-officio yang dipegang lebih dari satu orang. Lepas dulu secara manual.';
    END IF;
END $$;

DELETE FROM board_assignments b
USING kelebihan k
WHERE b.period_id = k.period_id AND b.position_id = k.position_id AND b.member_id = k.member_id;

INSERT INTO board_assignments (period_id, position_id, member_id)
SELECT k.period_id, a.id, k.member_id
FROM kelebihan k
JOIN positions a ON a.unit_id = k.unit_id AND a.name = 'Anggota'
ON CONFLICT DO NOTHING;
