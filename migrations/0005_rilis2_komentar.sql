-- Rilis 2: komentar berita bermoderasi (lihat docs/API.md, bagian Komentar berita).
-- Hanya komentar berstatus 'disetujui' yang tampil di situs. Yang ditolak tetap tersimpan.

-- Dipakai juga oleh permintaan wasit (rancangan docs/rencana-skema/0003_rilis2_konten.sql).
CREATE TYPE review_status AS ENUM ('menunggu', 'disetujui', 'ditolak');

CREATE TABLE comments (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    news_id     bigint NOT NULL REFERENCES news (id) ON DELETE CASCADE,
    author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 2 AND 60),
    body        text NOT NULL CHECK (char_length(body) BETWEEN 2 AND 1000),
    status      review_status NOT NULL DEFAULT 'menunggu',
    created_at  timestamptz NOT NULL DEFAULT now(),
    reviewed_at timestamptz
);
CREATE INDEX comments_per_berita ON comments (news_id, created_at) WHERE status = 'disetujui';
CREATE INDEX comments_per_status ON comments (status, created_at DESC);
