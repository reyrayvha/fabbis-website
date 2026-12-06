-- Rilis 2: permintaan wasit (docs/API.md, "Permintaan wasit").
-- Status memakai enum review_status dari 0005_rilis2_komentar.

CREATE TABLE referee_requests (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    requester_name     text NOT NULL CHECK (char_length(requester_name) BETWEEN 2 AND 60),
    organization       text NOT NULL CHECK (char_length(organization) BETWEEN 2 AND 100),
    whatsapp           text NOT NULL,
    event_name         text NOT NULL CHECK (char_length(event_name) BETWEEN 2 AND 100),
    event_date         date NOT NULL,
    location           text NOT NULL CHECK (char_length(location) BETWEEN 2 AND 150),
    match_count        smallint NOT NULL CHECK (match_count BETWEEN 1 AND 50),
    referees_per_match smallint NOT NULL CHECK (referees_per_match BETWEEN 1 AND 5),
    -- Tarif per wasit untuk satu match, disalin saat pengajuan agar perubahan tarif tidak mengubah data lama.
    fee_per_referee    integer NOT NULL CHECK (fee_per_referee >= 0),
    total_fee          integer GENERATED ALWAYS AS (match_count * referees_per_match * fee_per_referee) STORED,
    notes              text CHECK (char_length(notes) <= 500),
    status             review_status NOT NULL DEFAULT 'menunggu',
    created_at         timestamptz NOT NULL DEFAULT now(),
    reviewed_at        timestamptz
);

CREATE INDEX referee_requests_per_status ON referee_requests (status, created_at DESC);

-- Tarif per wasit untuk satu match, dalam rupiah. Diubah SA, KOMINFO, Pembinaan.
INSERT INTO site_settings (key, value) VALUES ('referee_fee', '35000')
ON CONFLICT (key) DO NOTHING;
