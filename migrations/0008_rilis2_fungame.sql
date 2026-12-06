-- Rilis 2: fun game (docs/API.md, "Fun game").
-- Satu tautan grup untuk semua fun game: site_settings kunci 'fun_game_group_url', diisi admin.

CREATE TABLE fun_games (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title        text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 100),
    scheduled_at timestamptz NOT NULL,
    location     text NOT NULL CHECK (char_length(location) BETWEEN 2 AND 150),
    description  text CHECK (char_length(description) <= 1000),
    quota        smallint CHECK (quota BETWEEN 1 AND 500),            -- NULL = tanpa batas
    is_open      boolean NOT NULL DEFAULT true,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX fun_games_per_waktu ON fun_games (scheduled_at);

CREATE TABLE fun_game_participants (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fun_game_id bigint NOT NULL REFERENCES fun_games (id) ON DELETE CASCADE,
    full_name   text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 60),
    whatsapp    text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (fun_game_id, whatsapp)
);
