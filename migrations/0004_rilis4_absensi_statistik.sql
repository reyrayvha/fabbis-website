-- Rilis 4: absensi latihan dan statistik pemain.

CREATE TYPE attendance_status AS ENUM ('hadir', 'izin', 'sakit', 'alpa');
CREATE TYPE match_type AS ENUM ('lomba', 'sparring');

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

CREATE TABLE matches (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    period_id      bigint NOT NULL REFERENCES periods (id),
    type           match_type NOT NULL,
    opponent       text NOT NULL,
    played_on      date NOT NULL,
    our_score      smallint CHECK (our_score >= 0),
    opponent_score smallint CHECK (opponent_score >= 0),
    news_id        bigint REFERENCES news (id) ON DELETE SET NULL
);

CREATE TABLE player_stats (
    match_id  bigint NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    member_id bigint NOT NULL REFERENCES members (id),
    minutes   smallint NOT NULL DEFAULT 0 CHECK (minutes >= 0),
    points    smallint NOT NULL DEFAULT 0 CHECK (points >= 0),
    rebounds  smallint NOT NULL DEFAULT 0 CHECK (rebounds >= 0),
    assists   smallint NOT NULL DEFAULT 0 CHECK (assists >= 0),
    steals    smallint NOT NULL DEFAULT 0 CHECK (steals >= 0),
    blocks    smallint NOT NULL DEFAULT 0 CHECK (blocks >= 0),
    fouls     smallint NOT NULL DEFAULT 0 CHECK (fouls >= 0),
    PRIMARY KEY (match_id, member_id)
);
