-- Rilis 1: akun admin, organisasi, atlet, pendaftaran, jadwal, berita.
-- Database: PostgreSQL 16. Kolom updated_at diisi oleh aplikasi saat data diubah.

CREATE TYPE admin_role AS ENUM ('super_admin', 'kominfo', 'pao', 'komper', 'manajerial', 'pembinaan');
CREATE TYPE member_status AS ENUM ('aktif', 'alumni');
CREATE TYPE basket_position AS ENUM ('PG', 'SG', 'SF', 'PF', 'C');
CREATE TYPE athlete_squad AS ENUM ('inti', 'pembinaan');
CREATE TYPE registration_status AS ENUM ('terdaftar', 'hadir_te', 'anggota');
CREATE TYPE news_type AS ENUM ('umum', 'lomba', 'sparring');
CREATE TYPE activity_status AS ENUM ('direncanakan', 'berlangsung', 'selesai');
CREATE TYPE publish_status AS ENUM ('draf', 'terbit', 'arsip');

-- Akun dan sesi login ---------------------------------------------------------

CREATE TABLE admin_users (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name     text NOT NULL,
    email         text NOT NULL,
    password_hash text NOT NULL,                    -- Argon2, bukan password asli
    role          admin_role NOT NULL,
    is_active     boolean NOT NULL DEFAULT true,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX admin_users_email_unik ON admin_users (lower(email));

CREATE TABLE sessions (
    token_hash bytea PRIMARY KEY,                   -- hash token cookie
    admin_id   bigint NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- File dan konten situs -------------------------------------------------------

CREATE TABLE media (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    file_path   text NOT NULL UNIQUE,
    mime_type   text NOT NULL,
    size_bytes  integer NOT NULL CHECK (size_bytes > 0),
    is_private  boolean NOT NULL DEFAULT false,     -- true: hanya admin yang boleh membuka
    uploaded_by bigint REFERENCES admin_users (id) ON DELETE SET NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE site_pages (
    slug       text PRIMARY KEY,                    -- contoh: 'tentang'
    title      text NOT NULL,
    body       text NOT NULL DEFAULT '',
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE site_settings (
    key        text PRIMARY KEY,                    -- contoh: 'instagram_url'
    value      text NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Organisasi ------------------------------------------------------------------

CREATE TABLE periods (
    id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name                   text NOT NULL UNIQUE,    -- contoh: '2027'
    registration_opens_at  timestamptz,
    registration_closes_at timestamptz,
    is_active              boolean NOT NULL DEFAULT false,
    created_at             timestamptz NOT NULL DEFAULT now(),
    CHECK (registration_closes_at > registration_opens_at)
);
-- Paling banyak satu periode yang aktif.
CREATE UNIQUE INDEX periods_satu_aktif ON periods (is_active) WHERE is_active;

CREATE TABLE units (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code        text NOT NULL UNIQUE,
    name        text NOT NULL,
    description text NOT NULL DEFAULT '',
    sort_order  smallint NOT NULL
);

CREATE TABLE positions (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    unit_id    bigint NOT NULL REFERENCES units (id),
    name       text NOT NULL,
    sort_order smallint NOT NULL DEFAULT 0,
    UNIQUE (unit_id, name)
);

CREATE TABLE members (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nim             text UNIQUE,                    -- boleh kosong untuk alumni lama
    full_name       text NOT NULL,
    major           text NOT NULL,
    cohort_year     smallint,
    whatsapp        text,                           -- privat
    photo_id        bigint REFERENCES media (id) ON DELETE SET NULL,
    status          member_status NOT NULL DEFAULT 'aktif',
    graduation_year smallint,
    deleted_at      timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE board_assignments (
    period_id   bigint NOT NULL REFERENCES periods (id),
    position_id bigint NOT NULL REFERENCES positions (id),
    member_id   bigint NOT NULL REFERENCES members (id),
    PRIMARY KEY (period_id, position_id, member_id)
);

CREATE TABLE athletes (
    period_id     bigint NOT NULL REFERENCES periods (id),
    member_id     bigint NOT NULL REFERENCES members (id),
    position      basket_position NOT NULL,
    squad         athlete_squad NOT NULL DEFAULT 'pembinaan',
    jersey_number smallint CHECK (jersey_number BETWEEN 0 AND 99),
    PRIMARY KEY (period_id, member_id)
);

-- Pendaftaran anggota ---------------------------------------------------------

CREATE TABLE registrations (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    period_id          bigint NOT NULL REFERENCES periods (id),
    nim                text NOT NULL,
    full_name          text NOT NULL,
    major              text NOT NULL,
    cohort_year        smallint NOT NULL,
    whatsapp           text NOT NULL,
    preferred_position basket_position,
    experience         text,
    status             registration_status NOT NULL DEFAULT 'terdaftar',
    member_id          bigint REFERENCES members (id),
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),
    UNIQUE (period_id, nim),                        -- satu NIM sekali per periode
    CHECK (status <> 'anggota' OR member_id IS NOT NULL)
);

-- Jadwal latihan --------------------------------------------------------------

CREATE TABLE training_schedules (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),  -- 1 = Senin
    starts_at   time NOT NULL,
    ends_at     time NOT NULL,
    location    text NOT NULL,
    note        text,
    is_active   boolean NOT NULL DEFAULT true,
    CHECK (ends_at > starts_at)
);

-- Berita ----------------------------------------------------------------------

CREATE TABLE news (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title           text NOT NULL,
    slug            text NOT NULL UNIQUE,
    body            text NOT NULL,
    type            news_type NOT NULL DEFAULT 'umum',
    activity_status activity_status,
    status          publish_status NOT NULL DEFAULT 'draf',
    cover_id        bigint REFERENCES media (id) ON DELETE SET NULL,
    author_id       bigint NOT NULL REFERENCES admin_users (id),
    published_at    timestamptz,
    deleted_at      timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    -- Lomba dan sparring wajib punya status kegiatan; berita umum tidak.
    CHECK ((type = 'umum') = (activity_status IS NULL)),
    CHECK (status <> 'terbit' OR published_at IS NOT NULL)
);
CREATE INDEX news_daftar_publik ON news (published_at DESC)
    WHERE status = 'terbit' AND deleted_at IS NULL;

-- Data awal -------------------------------------------------------------------

INSERT INTO units (code, name, sort_order) VALUES
    ('EXOFFICIO',  'Ex-officio', 0),
    ('PAO',        'Pengembangan Aparatur dan Organisasi', 1),
    ('KOMPER',     'Kompetisi dan Pertandingan', 2),
    ('KOMINFO',    'Komunikasi dan Informasi', 3),
    ('MANAJERIAL', 'Manajerial', 4),
    ('STIKMAS',    'Logistik dan Manajemen Aset', 5),
    ('MIKATIF',    'Ekonomi Kreatif', 6),
    ('PEMBINAAN',  'Pembinaan', 7);

INSERT INTO positions (unit_id, name, sort_order)
SELECT u.id, p.name, p.sort_order
FROM units u
CROSS JOIN (VALUES ('Ketua Umum', 1), ('Sekretaris Umum', 2), ('Bendahara Umum', 3)) AS p (name, sort_order)
WHERE u.code = 'EXOFFICIO';
