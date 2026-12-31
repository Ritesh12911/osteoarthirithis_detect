-- Apply once with the database owner in a single transaction before starting the app.
-- Keep the login used by the web process limited to read/write access.
CREATE SCHEMA IF NOT EXISTS jointsense;
SET LOCAL search_path TO jointsense;
SET LOCAL TIME ZONE 'UTC';

CREATE TABLE IF NOT EXISTS installation (
    version INTEGER PRIMARY KEY,
    store_id UUID NOT NULL DEFAULT gen_random_uuid()
);

-- Keep only counts for the five rating levels per portal topic.
CREATE TABLE IF NOT EXISTS portal_feedback (
    topic    TEXT NOT NULL CHECK(topic IN ('login','register','email','design')),
    rating   INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    votes    INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (topic, rating)
);

CREATE TABLE IF NOT EXISTS reference_profiles (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    profile_type TEXT NOT NULL UNIQUE,
    features     TEXT NOT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS doctors (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
    password_hash TEXT NOT NULL,
    clinic TEXT DEFAULT '',
    registration_number TEXT DEFAULT '',
    email_verified INTEGER NOT NULL DEFAULT 0,
    verification_token_hash TEXT,
    verification_expires_at TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP
);

CREATE TABLE IF NOT EXISTS patients (
    patient_id      TEXT PRIMARY KEY,
    doctor_id       INTEGER NOT NULL REFERENCES doctors(id),
    name            TEXT NOT NULL,
    age             INTEGER,
    gender          TEXT,
    bmi             DOUBLE PRECISION,
    comorbidities   TEXT,   -- comma-separated: diabetes,obesity,prior_injury
    notes           TEXT,
    oa_grade        TEXT DEFAULT 'Unknown', -- KL Grade: 0,1,2,3,4 or Unknown
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id      TEXT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    side            TEXT    DEFAULT 'LEFT',
    timestamp       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    sample_idx      BIGINT DEFAULT 0,

    -- Microphone features
    audio_rms           DOUBLE PRECISION,
    dominant_freq_hz    DOUBLE PRECISION,
    crepitus_score      DOUBLE PRECISION,

    -- Temperature features
    joint_temp_c        DOUBLE PRECISION,
    ambient_temp_c      DOUBLE PRECISION,
    temp_asymmetry      DOUBLE PRECISION,

    -- IMU features
    accel_rms_x         DOUBLE PRECISION,
    accel_rms_y         DOUBLE PRECISION,
    accel_rms_z         DOUBLE PRECISION,
    gyro_range_deg      DOUBLE PRECISION,
    step_symmetry       DOUBLE PRECISION,

    -- Flex sensor features
    flex_angle_deg      DOUBLE PRECISION,
    flex_stiffness      DOUBLE PRECISION,

    -- ML inference results
    risk_score          DOUBLE PRECISION,
    risk_level          TEXT,
    label               TEXT,
    confidence          DOUBLE PRECISION,
    method              TEXT,

    -- Full JSON snapshots
    raw_data            TEXT,
    inference_result    TEXT
);

CREATE TABLE IF NOT EXISTS exercises (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id      TEXT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    protocol_json   TEXT NOT NULL,
    oa_grade        TEXT,
    risk_score      DOUBLE PRECISION,
    generated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Generated PDF clinical reports registry
CREATE TABLE IF NOT EXISTS reports (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id      TEXT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    pdf_path        TEXT,
    pdf_bytes       BYTEA NOT NULL,
    summary_json    TEXT,
    generated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- LLM Clinical Insights chat history
CREATE TABLE IF NOT EXISTS chat_history (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id  TEXT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    role        TEXT NOT NULL,  -- 'user' or 'assistant'
    message     TEXT NOT NULL,
    timestamp   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_timestamp   ON sessions(timestamp);
CREATE INDEX IF NOT EXISTS idx_label       ON sessions(label);
CREATE INDEX IF NOT EXISTS idx_chat_pid    ON chat_history(patient_id);
CREATE INDEX IF NOT EXISTS idx_ex_pid      ON exercises(patient_id);
CREATE INDEX IF NOT EXISTS idx_patients_doctor ON patients(doctor_id);
CREATE INDEX IF NOT EXISTS idx_sessions_latest ON sessions(patient_id, timestamp DESC, id DESC);

CREATE TABLE IF NOT EXISTS gait_samples (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    participant_id TEXT NOT NULL,
    label TEXT NOT NULL,
    consent_confirmed INTEGER NOT NULL,
    clinician_verified INTEGER NOT NULL,
    features_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);

INSERT INTO installation (version) VALUES (1) ON CONFLICT DO NOTHING;
