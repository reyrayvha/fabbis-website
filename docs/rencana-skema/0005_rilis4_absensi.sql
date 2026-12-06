-- TIDAK DIPAKAI (2026-12-06): Rilis 4 ditiadakan, absensi pindah ke aplikasi terpisah.
-- Disimpan hanya sebagai catatan rancangan.
-- Rilis 4: absensi latihan. Statistik pemain ditiadakan (2026-12-04).

CREATE TYPE attendance_status AS ENUM ('hadir', 'izin', 'sakit', 'alpa');

CREATE TABLE training_sessions (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    period_id    bigint NOT NULL REFERENCES periods (id),
    schedule_id  bigint REFERENCES training_schedules (id) ON DELETE SET NULL,
    session_date date NOT NULL,
    squad        athlete_squad NOT NULL,            -- menentukan role yang mencatat
    UNIQUE (session_date, squad, schedule_id)
);

CREATE TABLE attendances (
    session_id bigint NOT NULL REFERENCES training_sessions (id) ON DELETE CASCADE,
    member_id  bigint NOT NULL REFERENCES members (id),
    status     attendance_status NOT NULL,
    PRIMARY KEY (session_id, member_id)
);
