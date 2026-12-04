-- Rilis 2: permintaan wasit, fun game.
-- Galeri, alumni, komentar, dan prestasi sudah dipindah ke migrations/ (0003 sampai 0006);
-- enum review_status dibuat di 0005_rilis2_komentar.
-- Rancangan; tiap fitur dipindah ke migrations/ dengan nomor berikutnya saat dikerjakan.

CREATE TABLE referee_requests (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    requester_name text NOT NULL,
    organization   text NOT NULL,                   -- fakultas atau jurusan
    whatsapp       text NOT NULL,
    event_name     text NOT NULL,
    event_date     date NOT NULL,
    location       text NOT NULL,
    match_count    smallint NOT NULL CHECK (match_count > 0),
    referees_per_match smallint NOT NULL CHECK (referees_per_match > 0),
    -- Tarif per wasit untuk satu match, disalin saat pengajuan agar perubahan tarif tidak mengubah data lama.
    fee_per_referee integer NOT NULL CHECK (fee_per_referee >= 0),
    total_fee      integer GENERATED ALWAYS AS (match_count * referees_per_match * fee_per_referee) STORED,
    status         review_status NOT NULL DEFAULT 'menunggu',
    created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE fun_games (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title        text NOT NULL,
    scheduled_at timestamptz NOT NULL,
    location     text NOT NULL,
    is_open      boolean NOT NULL DEFAULT true
);

CREATE TABLE fun_game_participants (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fun_game_id bigint NOT NULL REFERENCES fun_games (id) ON DELETE CASCADE,
    full_name   text NOT NULL,
    whatsapp    text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (fun_game_id, whatsapp)
);

-- Tarif per wasit untuk satu match, dalam rupiah.
-- Satu tautan grup untuk semua fun game (keputusan 2026-12-04): key 'fun_game_group_url',
-- diisi admin; tidak ada kolom tautan di fun_games.
INSERT INTO site_settings (key, value) VALUES ('referee_fee_per_referee', '35000');
