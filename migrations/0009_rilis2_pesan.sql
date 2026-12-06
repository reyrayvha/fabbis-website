-- Rilis 2: pesan dan kesan (lihat docs/API.md, bagian Pesan dan kesan).
-- Siapa saja boleh menulis; pesan langsung tampil (status 'disetujui') dan bisa disembunyikan ('ditolak').

CREATE TABLE alumni_messages (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name   text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 60),
    cohort_year smallint,
    message     text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 280),
    photo_id    bigint REFERENCES media (id) ON DELETE SET NULL,
    status      review_status NOT NULL DEFAULT 'disetujui',
    created_at  timestamptz NOT NULL DEFAULT now(),
    reviewed_at timestamptz
);
CREATE INDEX alumni_messages_tampil ON alumni_messages (created_at DESC) WHERE status = 'disetujui';
