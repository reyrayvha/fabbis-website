-- Rilis 2: kejuaraan dan prestasi (lihat docs/API.md, bagian Kejuaraan dan prestasi).
-- Tanpa profil atlet: anggota yang ikut meraih hanya ditampilkan namanya.

CREATE TYPE achievement_level AS ENUM ('kampus', 'kota', 'provinsi', 'nasional', 'internasional');

CREATE TABLE achievements (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title       text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 80),      -- contoh: 'Juara 1'
    competition text NOT NULL CHECK (char_length(competition) BETWEEN 2 AND 120),
    level       achievement_level NOT NULL,
    achieved_on date NOT NULL,
    description text CHECK (char_length(description) <= 1000),
    photo_id    bigint REFERENCES media (id) ON DELETE SET NULL,
    news_id     bigint REFERENCES news (id) ON DELETE SET NULL,
    album_id    bigint REFERENCES albums (id) ON DELETE SET NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX achievements_per_tanggal ON achievements (achieved_on DESC, id DESC);

CREATE TABLE achievement_members (
    achievement_id bigint NOT NULL REFERENCES achievements (id) ON DELETE CASCADE,
    member_id      bigint NOT NULL REFERENCES members (id),
    PRIMARY KEY (achievement_id, member_id)
);
