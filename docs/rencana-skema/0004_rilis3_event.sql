-- TIDAK DIPAKAI (2026-12-06): Rilis 3 ditiadakan, pendaftaran event pindah ke aplikasi terpisah.
-- Disimpan hanya sebagai catatan rancangan.
-- Rilis 3: event KOMPER dan pendaftaran tim.

CREATE TYPE event_level AS ENUM ('kampus', 'sma');
CREATE TYPE team_status AS ENUM ('menunggu', 'diterima', 'perbaikan', 'ditolak');
CREATE TYPE team_role AS ENUM ('pemain', 'official');

CREATE TABLE events (
    id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name                   text NOT NULL,
    slug                   text NOT NULL UNIQUE,
    level                  event_level NOT NULL,
    description            text NOT NULL DEFAULT '',
    requirements           text NOT NULL DEFAULT '',
    payment_info           text NOT NULL DEFAULT '', -- biaya dan cara bayar, bisa diubah kapan saja
    location               text NOT NULL,
    starts_on              date NOT NULL,
    ends_on                date NOT NULL,
    registration_opens_at  timestamptz NOT NULL,
    registration_closes_at timestamptz NOT NULL,
    poster_id              bigint REFERENCES media (id) ON DELETE SET NULL,
    status                 publish_status NOT NULL DEFAULT 'draf',
    CHECK (ends_on >= starts_on),
    CHECK (registration_closes_at > registration_opens_at)
);

CREATE TABLE event_categories (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id    bigint NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    name        text NOT NULL,                      -- contoh: '5on5 Putra'
    quota       smallint NOT NULL CHECK (quota > 0),
    min_players smallint NOT NULL DEFAULT 5,
    max_players smallint NOT NULL DEFAULT 12,
    UNIQUE (event_id, name),
    CHECK (max_players >= min_players)
);

CREATE TABLE teams (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_id       bigint NOT NULL REFERENCES event_categories (id),
    registration_code text NOT NULL UNIQUE,         -- acak, sulit ditebak
    team_name         text NOT NULL,
    institution       text NOT NULL,                -- fakultas atau sekolah
    contact_name      text NOT NULL,
    contact_whatsapp  text NOT NULL,
    status            team_status NOT NULL DEFAULT 'menunggu',
    admin_note        text,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX teams_nama_unik ON teams (category_id, lower(team_name));

CREATE TABLE team_members (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id       bigint NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    full_name     text NOT NULL,
    role          team_role NOT NULL DEFAULT 'pemain',
    jersey_number smallint CHECK (jersey_number BETWEEN 0 AND 99)
);

-- Dokumen persyaratan yang dibuat panitia per event; publik, diunduh tim.
-- Format file (PDF, Word) masih Terbuka; upload Rilis 1 baru menerima gambar.
CREATE TABLE event_forms (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id   bigint NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    media_id   bigint NOT NULL REFERENCES media (id),
    label      text NOT NULL,                       -- contoh: 'Formulir data pemain'
    sort_order smallint NOT NULL DEFAULT 0,
    UNIQUE (event_id, label)
);

-- Soft file yang diisi tim, satu per dokumen persyaratan.
CREATE TABLE team_documents (
    id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id  bigint NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    form_id  bigint NOT NULL REFERENCES event_forms (id),
    media_id bigint NOT NULL REFERENCES media (id),  -- media.is_private harus true
    UNIQUE (team_id, form_id)
);

CREATE TABLE event_results (
    category_id bigint NOT NULL REFERENCES event_categories (id) ON DELETE CASCADE,
    rank        smallint NOT NULL CHECK (rank > 0),
    team_id     bigint NOT NULL REFERENCES teams (id),
    PRIMARY KEY (category_id, rank),
    UNIQUE (category_id, team_id)
);

ALTER TABLE news ADD COLUMN event_id bigint REFERENCES events (id) ON DELETE SET NULL;
ALTER TABLE albums ADD COLUMN event_id bigint REFERENCES events (id) ON DELETE SET NULL;
