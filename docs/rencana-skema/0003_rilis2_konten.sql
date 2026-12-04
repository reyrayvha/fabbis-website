-- Rilis 2: komentar, kejuaraan, galeri, alumni, permintaan wasit, fun game.

CREATE TYPE review_status AS ENUM ('menunggu', 'disetujui', 'ditolak');

CREATE TABLE comments (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    news_id     bigint NOT NULL REFERENCES news (id) ON DELETE CASCADE,
    author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 2 AND 60),
    body        text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
    status      review_status NOT NULL DEFAULT 'menunggu',
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX comments_per_berita ON comments (news_id, status, created_at);

CREATE TABLE achievements (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title       text NOT NULL,                      -- contoh: 'Juara 1'
    competition text NOT NULL,
    level       text NOT NULL,
    achieved_on date NOT NULL,
    description text,
    photo_id    bigint REFERENCES media (id) ON DELETE SET NULL
);

CREATE TABLE achievement_members (
    achievement_id bigint NOT NULL REFERENCES achievements (id) ON DELETE CASCADE,
    member_id      bigint NOT NULL REFERENCES members (id),
    PRIMARY KEY (achievement_id, member_id)
);

CREATE TABLE albums (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title         text NOT NULL,
    slug          text NOT NULL UNIQUE,
    activity_date date NOT NULL,
    news_id       bigint REFERENCES news (id) ON DELETE SET NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE album_photos (
    album_id   bigint NOT NULL REFERENCES albums (id) ON DELETE CASCADE,
    media_id   bigint NOT NULL REFERENCES media (id) ON DELETE CASCADE,
    caption    text,
    sort_order integer NOT NULL DEFAULT 0,
    PRIMARY KEY (album_id, media_id)
);

-- Alumni di tabel sendiri (keputusan 2026-12-04). Kolom masih Usulan.
-- Publik hanya full_name dan cohort_year; nim dan whatsapp hanya admin.
CREATE TABLE alumni (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name       text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
    cohort_year     smallint NOT NULL,              -- angkatan
    major           text,
    graduation_year smallint,
    nim             text UNIQUE,                    -- privat, boleh kosong
    whatsapp        text,                           -- privat, boleh kosong
    member_id       bigint UNIQUE REFERENCES members (id) ON DELETE SET NULL, -- bila berasal dari anggota
    deleted_at      timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX alumni_per_angkatan ON alumni (cohort_year, full_name) WHERE deleted_at IS NULL;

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
