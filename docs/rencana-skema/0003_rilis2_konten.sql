-- Rilis 2: fun game.
-- Galeri, alumni, komentar, prestasi, dan permintaan wasit sudah dipindah ke migrations/ (0003 sampai 0007);
-- enum review_status dibuat di 0005_rilis2_komentar.
-- Rancangan; tiap fitur dipindah ke migrations/ dengan nomor berikutnya saat dikerjakan.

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

-- Satu tautan grup untuk semua fun game (keputusan 2026-12-04): key 'fun_game_group_url',
-- diisi admin; tidak ada kolom tautan di fun_games.
