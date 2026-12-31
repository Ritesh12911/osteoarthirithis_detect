"""
=============================================================
 OA Detection System — PostgreSQL and SQLite
 MDoNER
=============================================================
 Tables:
   sessions          ← sensor readings + ML inference results
   reference_profiles← Normal / OA baseline feature vectors
   patients          ← [NEW] patient profiles (demographics)
   exercises         ← [NEW] generated rehab protocols
   reports           ← [NEW] generated PDF report registry
   chat_history      ← [NEW] LLM conversation history
=============================================================
"""

from pathlib import Path
from uuid import uuid4
import json
import os
import shutil
from datetime import datetime, timedelta, timezone

if __package__:
    from . import storage, db_driver
else:
    import storage, db_driver

LEGACY_DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "oa_sessions.db")
DATA_DIR = storage.DATA_DIR or os.path.dirname(LEGACY_DB_PATH)
DB_PATH = os.path.join(DATA_DIR, "oa_sessions.db")
if not db_driver.using_postgres() and DB_PATH != LEGACY_DB_PATH and os.path.exists(LEGACY_DB_PATH) and not os.path.exists(DB_PATH):
    shutil.copy2(LEGACY_DB_PATH, DB_PATH)

SCHEMA = """
-- Keep only counts for the five rating levels per portal topic.
CREATE TABLE IF NOT EXISTS portal_feedback (
    topic    TEXT NOT NULL CHECK(topic IN ('login','register','email','design')),
    rating   INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    votes    INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (topic, rating)
);

CREATE TABLE IF NOT EXISTS sessions (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id      TEXT    NOT NULL,
    side            TEXT    DEFAULT 'LEFT',
    timestamp       DATETIME DEFAULT CURRENT_TIMESTAMP,
    sample_idx      INTEGER DEFAULT 0,

    -- Microphone features
    audio_rms           REAL,
    dominant_freq_hz    REAL,
    crepitus_score      REAL,

    -- Temperature features
    joint_temp_c        REAL,
    ambient_temp_c      REAL,
    temp_asymmetry      REAL,

    -- IMU features
    accel_rms_x         REAL,
    accel_rms_y         REAL,
    accel_rms_z         REAL,
    gyro_range_deg      REAL,
    step_symmetry       REAL,

    -- Flex sensor features
    flex_angle_deg      REAL,
    flex_stiffness      REAL,

    -- ML inference results
    risk_score          REAL,
    risk_level          TEXT,
    label               TEXT,
    confidence          REAL,
    method              TEXT,

    -- Full JSON snapshots
    raw_data            TEXT,
    inference_result    TEXT
);

CREATE TABLE IF NOT EXISTS reference_profiles (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_type TEXT NOT NULL,
    features     TEXT NOT NULL,
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- [NEW] Patient demographic and clinical profile
CREATE TABLE IF NOT EXISTS doctors (id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT NOT NULL, email TEXT NOT NULL COLLATE NOCASE UNIQUE, password_hash TEXT NOT NULL, clinic TEXT DEFAULT '', registration_number TEXT DEFAULT '', email_verified INTEGER NOT NULL DEFAULT 0, verification_token_hash TEXT, verification_expires_at TEXT, is_active INTEGER NOT NULL DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, last_login DATETIME);

CREATE TABLE IF NOT EXISTS patients (
    patient_id      TEXT PRIMARY KEY,
    doctor_id       INTEGER REFERENCES doctors(id),
    name            TEXT NOT NULL,
    age             INTEGER,
    gender          TEXT,
    bmi             REAL,
    comorbidities   TEXT,   -- comma-separated: diabetes,obesity,prior_injury
    notes           TEXT,
    oa_grade        TEXT DEFAULT 'Unknown', -- KL Grade: 0,1,2,3,4 or Unknown
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- [NEW] Generated rehabilitation/exercise protocols
CREATE TABLE IF NOT EXISTS exercises (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id      TEXT NOT NULL,
    protocol_json   TEXT NOT NULL,
    oa_grade        TEXT,
    risk_score      REAL,
    generated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- [NEW] Generated PDF clinical reports registry
CREATE TABLE IF NOT EXISTS reports (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id      TEXT NOT NULL,
    pdf_path        TEXT,
    summary_json    TEXT,
    generated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- [NEW] LLM Clinical Insights chat history
CREATE TABLE IF NOT EXISTS chat_history (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id  TEXT NOT NULL,
    role        TEXT NOT NULL,  -- 'user' or 'assistant'
    message     TEXT NOT NULL,
    timestamp   DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_patient_id  ON sessions(patient_id);
CREATE INDEX IF NOT EXISTS idx_timestamp   ON sessions(timestamp);
CREATE INDEX IF NOT EXISTS idx_label       ON sessions(label);
CREATE INDEX IF NOT EXISTS idx_chat_pid    ON chat_history(patient_id);
CREATE INDEX IF NOT EXISTS idx_ex_pid      ON exercises(patient_id);
"""

# ─── CONNECTION ───────────────────────────────────────────────────────────────

def transaction():
    return db_driver.transaction(DB_PATH)


def init_db():
    global STORE_ID
    with transaction() as conn:
        if db_driver.using_postgres():
            # PostgreSQL DDL is installed separately by the owner. The app only needs DML.
            installed = conn.execute("SELECT store_id FROM installation WHERE version=1").fetchone()
            if not installed:
                raise db_driver.DatabaseUnavailable("Apply the JointSense PostgreSQL migration first.")
            STORE_ID = str(installed["store_id"])
            _seed_reference_profiles(conn)
            return

        conn.executescript(SCHEMA)
        cols = {r["name"] for r in conn.execute("PRAGMA table_info(patients)")}
        if "doctor_id" not in cols:
            conn.execute("ALTER TABLE patients ADD COLUMN doctor_id INTEGER REFERENCES doctors(id)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_patients_doctor ON patients(doctor_id)")
        conn.execute("CREATE TABLE IF NOT EXISTS installation (version INTEGER PRIMARY KEY, store_id TEXT NOT NULL)")
        conn.execute("INSERT OR IGNORE INTO installation VALUES (1, ?)", (str(uuid4()),))
        STORE_ID = conn.execute("SELECT store_id FROM installation WHERE version=1").fetchone()["store_id"]
        if not conn.execute("SELECT 1 FROM reference_profiles LIMIT 1").fetchone():
            _seed_reference_profiles(conn)
        if not conn.execute("SELECT 1 FROM patients LIMIT 1").fetchone():
            _seed_demo_patients(conn)


def check_storage():
    if db_driver.using_postgres():
        with transaction() as conn:
            row = conn.execute("SELECT store_id FROM installation WHERE version=1").fetchone()
            if not row or str(row["store_id"]) != STORE_ID:
                raise db_driver.DatabaseUnavailable("Database identity changed.")
        return "postgresql"
    return "configured" if storage.DATA_DIR else "local"


def _seed_reference_profiles(conn):
    normal_profile = {
        "audio_rms": 0.018, "dominant_freq_hz": 150, "crepitus_score": 0.05,
        "joint_temp_c": 33.2, "temp_asymmetry": 0.1,
        "accel_rms_x": 0.85, "accel_rms_y": 0.90, "accel_rms_z": 9.82,
        "gyro_range_deg": 105, "step_symmetry": 0.92,
        "flex_angle_deg": 112, "flex_stiffness": 0.12
    }
    oa_profile = {
        "audio_rms": 0.09, "dominant_freq_hz": 520, "crepitus_score": 0.65,
        "joint_temp_c": 36.1, "temp_asymmetry": 1.1,
        "accel_rms_x": 1.55, "accel_rms_y": 1.60, "accel_rms_z": 10.0,
        "gyro_range_deg": 52, "step_symmetry": 0.62,
        "flex_angle_deg": 55, "flex_stiffness": 0.67
    }
    conn.execute(
        "INSERT INTO reference_profiles (profile_type, features) VALUES (?,?) ON CONFLICT DO NOTHING",
        ("normal", json.dumps(normal_profile))
    )
    conn.execute(
        "INSERT INTO reference_profiles (profile_type, features) VALUES (?,?) ON CONFLICT DO NOTHING",
        ("oa", json.dumps(oa_profile))
    )


def _seed_demo_patients(conn):
    demo_patients = [
        ("PATIENT_001", "Anita Sharma",   58, "Female", 26.4, "hypertension",        "Left knee pain for 6 months", "1"),
        ("PATIENT_002", "Rajesh Kumar",   65, "Male",   29.8, "diabetes,obesity",    "Bilateral knee stiffness",    "2"),
        ("PATIENT_003", "Meena Devi",     72, "Female", 31.2, "prior_injury",        "Post-fall right knee injury", "3"),
        ("PATIENT_004", "Suresh Nair",    45, "Male",   24.1, "",                    "Preventive screening",        "0"),
        ("PATIENT_005", "Priya Gogoi",    55, "Female", 27.5, "obesity",             "Morning stiffness complaint", "1"),
    ]
    for p in demo_patients:
        conn.execute("""
            INSERT OR IGNORE INTO patients
              (patient_id, name, age, gender, bmi, comorbidities, notes, oa_grade)
            VALUES (?,?,?,?,?,?,?,?)
        """, p)
    print("[DB] Seeded 5 demo patient profiles")


# Fail startup rather than writing to an unexpected store.
init_db()


# ─── SESSIONS ─────────────────────────────────────────────────────────────────

def insert_session(sensor_data: dict, inference_result: dict) -> int:
    with transaction() as conn:
        payload = {
            "patient_id":        sensor_data.get("patient_id", "PATIENT_001"),
            "side":              sensor_data.get("side", "LEFT"),
            "sample_idx":        sensor_data.get("sample_idx", 0),
            "audio_rms":         sensor_data.get("audio_rms", 0.0),
            "dominant_freq_hz":  sensor_data.get("dominant_freq_hz", 180.0),
            "crepitus_score":    sensor_data.get("crepitus_score", 0.0),
            "joint_temp_c":      sensor_data.get("joint_temp_c", 33.0),
            "ambient_temp_c":    sensor_data.get("ambient_temp_c", 28.0),
            "temp_asymmetry":    sensor_data.get("temp_asymmetry", 0.0),
            "accel_rms_x":       sensor_data.get("accel_rms_x", 0.0),
            "accel_rms_y":       sensor_data.get("accel_rms_y", 0.0),
            "accel_rms_z":       sensor_data.get("accel_rms_z", 9.8),
            "gyro_range_deg":    sensor_data.get("gyro_range_deg", sensor_data.get("rom_deg", 0.0)),
            "step_symmetry":     sensor_data.get("step_symmetry", 1.0),
            "flex_angle_deg":    sensor_data.get("flex_angle_deg", sensor_data.get("knee_angle_deg", 0.0)),
            "flex_stiffness":    sensor_data.get("flex_stiffness", 0.0),
            "risk_score":        inference_result.get("risk_score", 0.0),
            "risk_level":        inference_result.get("risk_level", "LOW"),
            "label":             inference_result.get("label", "Unknown"),
            "confidence":        inference_result.get("confidence", 0.0),
            "method":            inference_result.get("method", "unknown"),
            "raw_data":          json.dumps(sensor_data),
            "inference_result":  json.dumps(inference_result),
        }
        cursor = conn.execute("""
            INSERT INTO sessions (
                patient_id, side, sample_idx,
                audio_rms, dominant_freq_hz, crepitus_score,
                joint_temp_c, ambient_temp_c, temp_asymmetry,
                accel_rms_x, accel_rms_y, accel_rms_z,
                gyro_range_deg, step_symmetry,
                flex_angle_deg, flex_stiffness,
                risk_score, risk_level, label, confidence, method,
                raw_data, inference_result
            ) VALUES (
                :patient_id, :side, :sample_idx,
                :audio_rms, :dominant_freq_hz, :crepitus_score,
                :joint_temp_c, :ambient_temp_c, :temp_asymmetry,
                :accel_rms_x, :accel_rms_y, :accel_rms_z,
                :gyro_range_deg, :step_symmetry,
                :flex_angle_deg, :flex_stiffness,
                :risk_score, :risk_level, :label, :confidence, :method,
                :raw_data, :inference_result
            ) RETURNING id
        """, payload)
        return cursor.fetchone()["id"]


def get_history(limit: int = 100, patient_id: str = None, doctor_id=None) -> list:
    with transaction() as conn:
        if doctor_id is not None:
            sql = """SELECT s.* FROM sessions s JOIN patients p ON p.patient_id=s.patient_id
                     WHERE p.doctor_id=?"""
            params = [doctor_id]
            if patient_id and patient_id != "ALL":
                sql += " AND p.patient_id=?"
                params.append(patient_id)
            rows = conn.execute(sql + " ORDER BY s.timestamp DESC, s.id DESC LIMIT ?", (*params, limit)).fetchall()
        elif patient_id and patient_id != "ALL":
            rows = conn.execute("""
                SELECT * FROM sessions WHERE patient_id=? ORDER BY timestamp DESC, id DESC LIMIT ?
            """, (patient_id, limit)).fetchall()
        else:
            rows = conn.execute("""
                SELECT * FROM sessions ORDER BY timestamp DESC, id DESC LIMIT ?
            """, (limit,)).fetchall()
        return [dict(r) for r in rows]


def get_reference_profiles() -> dict:
    with transaction() as conn:
        rows = conn.execute("SELECT profile_type, features FROM reference_profiles").fetchall()
        return {r["profile_type"]: json.loads(r["features"]) for r in rows}


def get_stats(doctor_id=None) -> dict:
    with transaction() as conn:
        row = conn.execute("""
            SELECT COUNT(s.id) AS total_sessions,
                   COUNT(CASE WHEN s.label='Normal' THEN 1 END) AS normal_count,
                   COUNT(CASE WHEN s.label='Early_OA' THEN 1 END) AS oa_count,
                   AVG(s.risk_score) AS avg_risk_score, COUNT(DISTINCT p.patient_id) AS patient_count
            FROM patients p LEFT JOIN sessions s ON p.patient_id=s.patient_id
        """ + (" WHERE p.doctor_id=?" if doctor_id is not None else ""),
            (doctor_id,) if doctor_id is not None else ()).fetchone()
        result = dict(row)
        result["avg_risk_score"] = round(result["avg_risk_score"] or 0, 3)
        return result


def get_time_series(patient_id: str, limit: int = 50) -> list:
    with transaction() as conn:
        rows = conn.execute("""
            SELECT timestamp, risk_score, label, joint_temp_c,
                   crepitus_score, flex_angle_deg, step_symmetry, audio_rms
            FROM sessions WHERE patient_id=?
            ORDER BY timestamp DESC, id DESC LIMIT ?
        """, (patient_id, limit)).fetchall()
        return [dict(r) for r in reversed(rows)]


# ─── PATIENT PROFILES ─────────────────────────────────────────────────────────

def get_all_patients(doctor_id=None) -> list:
    with transaction() as conn:
        # Fetch the latest summary in one query without transferring raw sensor snapshots.
        rows = conn.execute("""
            SELECT p.*, s.risk_score AS latest_risk, COALESCE(s.risk_level, 'NO_DATA') AS latest_level,
                   COALESCE(CAST(s.timestamp AS TEXT), '') AS last_seen
            FROM patients p LEFT JOIN sessions s ON s.id=(
                SELECT h.id FROM sessions h WHERE h.patient_id=p.patient_id
                ORDER BY h.timestamp DESC, h.id DESC LIMIT 1
            )
        """ + (" WHERE p.doctor_id=?" if doctor_id is not None else "") + " ORDER BY p.created_at DESC",
            (doctor_id,) if doctor_id is not None else ()).fetchall()
        return [dict(r) for r in rows]


def get_patient(patient_id: str, doctor_id=None) -> dict:
    with transaction() as conn:
        row = (conn.execute("SELECT * FROM patients WHERE patient_id=? AND doctor_id=?", (patient_id, doctor_id)).fetchone() if doctor_id is not None else conn.execute("SELECT * FROM patients WHERE patient_id=?", (patient_id,)).fetchone())
        return dict(row) if row else {}


def upsert_patient(data: dict, doctor_id=None) -> str:
    with transaction() as conn:
        pid = data.get("patient_id") or f"PATIENT_{uuid4().hex[:16]}"
        cursor = conn.execute("""
            INSERT INTO patients (patient_id, doctor_id, name, age, gender, bmi, comorbidities, notes, oa_grade, updated_at)
            VALUES (:patient_id, :doctor_id, :name, :age, :gender, :bmi, :comorbidities, :notes, :oa_grade, CURRENT_TIMESTAMP)
            ON CONFLICT(patient_id) DO UPDATE SET
                name=excluded.name, age=excluded.age, gender=excluded.gender,
                bmi=excluded.bmi, comorbidities=excluded.comorbidities,
                notes=excluded.notes, oa_grade=excluded.oa_grade,
                updated_at=CURRENT_TIMESTAMP
            WHERE patients.doctor_id=excluded.doctor_id
        """, {
            "patient_id":    pid,
            "doctor_id":     doctor_id,
            "name":          data.get("name", "Unknown"),
            "age":           data.get("age"),
            "gender":        data.get("gender", ""),
            "bmi":           data.get("bmi"),
            "comorbidities": data.get("comorbidities", ""),
            "notes":         data.get("notes", ""),
            "oa_grade":      data.get("oa_grade", "Unknown"),
        })
        return pid if cursor.rowcount else None


def delete_patient(patient_id: str, doctor_id=None) -> bool:
    with transaction() as conn:
        cursor = conn.execute("DELETE FROM patients WHERE patient_id=? AND doctor_id=?", (patient_id, doctor_id))
        return cursor.rowcount == 1


# ─── TREND ANALYSIS ───────────────────────────────────────────────────────────

def get_trend_data(patient_id: str, days: int = 30) -> list:
    """Return daily-averaged risk score + key metrics for a patient over the last N days."""
    with transaction() as conn:
        since = (datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=days)).isoformat(sep=" ")
        rows = conn.execute("""
            SELECT
                DATE(timestamp) as date,
                AVG(risk_score)     as avg_risk,
                MAX(risk_score)     as max_risk,
                AVG(joint_temp_c)   as avg_temp,
                AVG(crepitus_score) as avg_crep,
                AVG(flex_angle_deg) as avg_rom,
                AVG(step_symmetry)  as avg_sym,
                COUNT(*)            as n_readings
            FROM sessions
            WHERE patient_id=? AND timestamp >= ?
            GROUP BY DATE(timestamp)
            ORDER BY date ASC
        """, (patient_id, since)).fetchall()
        result = []
        for r in rows:
            d = dict(r)
            d["avg_risk"]  = round(d["avg_risk"] or 0, 3)
            d["max_risk"]  = round(d["max_risk"] or 0, 3)
            d["avg_temp"]  = round(d["avg_temp"] or 0, 2)
            d["avg_crep"]  = round(d["avg_crep"] or 0, 3)
            d["avg_rom"]   = round(d["avg_rom"]  or 0, 1)
            d["avg_sym"]   = round(d["avg_sym"]  or 0, 3)
            result.append(d)
        return result


# ─── COHORT / MULTI-PATIENT ───────────────────────────────────────────────────

def get_cohort_stats(doctor_id) -> dict:
    """Aggregate stats across all patients for the cohort dashboard."""
    with transaction() as conn:
        # Query from patients table so all registered patients are included
        patient_rows = conn.execute("""
            SELECT
                p.patient_id,
                p.name,
                p.age,
                p.gender,
                p.bmi,
                p.oa_grade,
                p.comorbidities,
                COALESCE(AVG(s.risk_score), 0.15) as avg_risk,
                COALESCE(MAX(s.risk_score), 0.15) as max_risk,
                COALESCE(CAST(MAX(s.timestamp) AS TEXT), '')    as last_seen,
                COUNT(s.id)                       as total_readings,
                COUNT(CASE WHEN s.label='Early_OA' THEN 1 END) as oa_readings,
                COUNT(CASE WHEN s.label='Normal' THEN 1 END) as normal_readings
            FROM patients p
            LEFT JOIN sessions s ON p.patient_id = s.patient_id
            WHERE p.doctor_id=?
            GROUP BY p.patient_id
            ORDER BY avg_risk DESC
        """, (doctor_id,)).fetchall()

        patients_data = []
        for r in patient_rows:
            d = dict(r)
            d["avg_risk"] = round(d["avg_risk"] or 0.15, 3)
            d["max_risk"] = round(d["max_risk"] or 0.15, 3)
            d["risk_level"] = (
                "CRITICAL" if d["avg_risk"] >= 0.75 else
                "HIGH"     if d["avg_risk"] >= 0.55 else
                "MEDIUM"   if d["avg_risk"] >= 0.35 else
                "LOW"
            )
            patients_data.append(d)

        # Population-level counts
        total = sum(p["total_readings"] for p in patients_data)
        normal_ct = sum(p["normal_readings"] for p in patients_data)
        oa_ct = sum(p["oa_readings"] for p in patients_data)
        pt_count     = len(patients_data)
        high_risk_ct = sum(1 for p in patients_data if p["avg_risk"] >= 0.55)

        return {
            "patients":           patients_data,
            "total_patients":     pt_count,
            "high_risk_patients": [p for p in patients_data if p["avg_risk"] >= 0.55],
            "high_risk_count":    high_risk_ct,
            "total_sessions":     total,
            "oa_readings_count":  oa_ct,
            "distribution": {
                "normal":   max(normal_ct, sum(1 for p in patients_data if p["avg_risk"] < 0.35)),
                "early_oa": max(oa_ct, sum(1 for p in patients_data if 0.35 <= p["avg_risk"] < 0.55)),
                "critical": high_risk_ct
            },
            "population": {
                "total_sessions": total,
                "normal_count":   normal_ct,
                "oa_count":       oa_ct,
                "patient_count":  pt_count,
                "high_risk_count": high_risk_ct,
            }
        }


# ─── EXERCISES ────────────────────────────────────────────────────────────────

def save_exercise_protocol(patient_id: str, protocol: dict, risk_score: float, oa_grade: str) -> int:
    with transaction() as conn:
        cursor = conn.execute("""
            INSERT INTO exercises (patient_id, protocol_json, oa_grade, risk_score)
            VALUES (?,?,?,?) RETURNING id
        """, (patient_id, json.dumps(protocol), oa_grade, risk_score))
        return cursor.fetchone()["id"]


def get_latest_exercise(patient_id: str) -> dict:
    with transaction() as conn:
        row = conn.execute("""
            SELECT * FROM exercises WHERE patient_id=? ORDER BY generated_at DESC, id DESC LIMIT 1
        """, (patient_id,)).fetchone()
        if row:
            d = dict(row)
            d["protocol"] = json.loads(d.get("protocol_json", "{}"))
            return d
        return {}


# ─── REPORTS ──────────────────────────────────────────────────────────────────

def save_report(patient_id: str, pdf_path: str, summary: dict) -> int:
    with transaction() as conn:
        if db_driver.using_postgres():
            path = Path(pdf_path)
            return conn.execute("""
                INSERT INTO reports (patient_id, pdf_path, pdf_bytes, summary_json)
                VALUES (?,?,?,?) RETURNING id
            """, (patient_id, path.name, path.read_bytes(), json.dumps(summary))).fetchone()["id"]
        cursor = conn.execute("""
            INSERT INTO reports (patient_id, pdf_path, summary_json)
            VALUES (?,?,?) RETURNING id
        """, (patient_id, pdf_path, json.dumps(summary)))
        return cursor.fetchone()["id"]


def get_reports(patient_id: str) -> list:
    with transaction() as conn:
        rows = conn.execute("""
            SELECT id, patient_id, pdf_path, summary_json, generated_at FROM reports WHERE patient_id=? ORDER BY generated_at DESC, id DESC
        """, (patient_id,)).fetchall()
        return [dict(r) for r in rows]


def report_for_download(doctor_id, *, report_id=None, patient_id=None):
    field = "r.id" if report_id is not None else "r.patient_id"
    content = "r.pdf_bytes" if db_driver.using_postgres() else "NULL"
    with transaction() as conn:
        return conn.execute(f"""
            SELECT r.pdf_path, {content} AS pdf_bytes
            FROM reports r JOIN patients p ON p.patient_id=r.patient_id
            WHERE p.doctor_id=? AND {field}=?
            ORDER BY r.generated_at DESC, r.id DESC LIMIT 1
        """, (doctor_id, report_id if report_id is not None else patient_id)).fetchone()


# ─── CHAT HISTORY ─────────────────────────────────────────────────────────────

def add_chat_message(patient_id: str, role: str, message: str) -> int:
    with transaction() as conn:
        cursor = conn.execute("""
            INSERT INTO chat_history (patient_id, role, message) VALUES (?,?,?) RETURNING id
        """, (patient_id, role, message))
        return cursor.fetchone()["id"]


def get_chat_history(patient_id: str, limit: int = 20) -> list:
    with transaction() as conn:
        rows = conn.execute("""
            SELECT role, message, timestamp FROM chat_history
            WHERE patient_id=? ORDER BY timestamp DESC, id DESC LIMIT ?
        """, (patient_id, limit)).fetchall()
        return [dict(r) for r in reversed(rows)]


def clear_chat_history(patient_id: str):
    with transaction() as conn:
        conn.execute("DELETE FROM chat_history WHERE patient_id=?", (patient_id,))
