-- Rilis 2: galeri per kegiatan (lihat docs/API.md, bagian Galeri).
-- Album tampil publik begitu punya minimal satu foto. Foto pertama (sort_order terkecil) = sampul.
-- Kolom event_id ditambahkan di Rilis 3 (docs/rencana-skema/0004_rilis3_event.sql).

CREATE TABLE albums (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title         text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    slug          text NOT NULL UNIQUE,
    activity_date date NOT NULL,
    news_id       bigint REFERENCES news (id) ON DELETE SET NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX albums_per_tanggal ON albums (activity_date DESC, id DESC);

CREATE TABLE album_photos (
    album_id   bigint NOT NULL REFERENCES albums (id) ON DELETE CASCADE,
    media_id   bigint NOT NULL REFERENCES media (id) ON DELETE CASCADE,
    caption    text CHECK (char_length(caption) BETWEEN 1 AND 200),
    sort_order integer NOT NULL DEFAULT 0,
    PRIMARY KEY (album_id, media_id)
);
CREATE INDEX album_photos_urut ON album_photos (album_id, sort_order);
