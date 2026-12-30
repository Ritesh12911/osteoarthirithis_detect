"""Admin-managed gait dataset and candidate model training.

Only de-identified, consented, clinician-labelled walking-trial feature rows
are accepted. Candidate models are evaluated and saved separately; this module
never replaces the production inference model.
"""
import csv
import io
import json
import math
import os
import pickle
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, balanced_accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if not __package__:
    import sys
    sys.path.insert(0, os.path.dirname(BASE_DIR))
from backend import storage

DATA_DIR = storage.DATA_DIR or BASE_DIR
DB_PATH = os.path.join(DATA_DIR, "gait_training.db")
MODEL_PATH = os.path.join(DATA_DIR, "gait_candidate.pkl")
FEATURES = [
    "step_symmetry", "cadence_spm", "gyro_range_deg", "flex_angle_deg",
    "accel_rms_x", "accel_rms_y", "accel_rms_z"
]
LABELS = {"normal", "knee_oa", "other_gait"}
REQUIRED = {"participant_id", "label", "consent_confirmed", "clinician_verified", *FEATURES}

@contextmanager
def _conn():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def init_store():
    with _conn() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS gait_samples (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            participant_id TEXT NOT NULL,
            label TEXT NOT NULL,
            consent_confirmed INTEGER NOT NULL,
            clinician_verified INTEGER NOT NULL,
            features_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        )""")

def import_csv(raw_text):
    reader = csv.DictReader(io.StringIO(raw_text))
    if not reader.fieldnames or not REQUIRED.issubset(set(reader.fieldnames)):
        raise ValueError("CSV needs columns: " + ", ".join(sorted(REQUIRED)))
    rows = []
    for line_no, row in enumerate(reader, start=2):
        pid = (row.get("participant_id") or "").strip()
        label = (row.get("label") or "").strip().lower()
        consent = (row.get("consent_confirmed") or "").strip().lower()
        verified = (row.get("clinician_verified") or "").strip().lower()
        if not pid or len(pid) > 80:
            raise ValueError(f"Row {line_no}: use a pseudonymous participant_id (max 80 chars).")
        if label not in LABELS:
            raise ValueError(f"Row {line_no}: label must be one of {', '.join(sorted(LABELS))}.")
        if consent not in {"1", "true", "yes"} or verified not in {"1", "true", "yes"}:
            raise ValueError(f"Row {line_no}: consent_confirmed and clinician_verified must both be true.")
        features = {}
        for key in FEATURES:
            try:
                value = float(row.get(key, ""))
            except (TypeError, ValueError):
                raise ValueError(f"Row {line_no}: {key} must be numeric.")
            if not math.isfinite(value):
                raise ValueError(f"Row {line_no}: {key} must be finite.")
            features[key] = value
        rows.append((pid, label, 1, 1, json.dumps(features), datetime.now(timezone.utc).isoformat()))
    if not rows:
        raise ValueError("The CSV contains no data rows.")
    init_store()
    with _conn() as conn:
        conn.executemany("""INSERT INTO gait_samples
            (participant_id,label,consent_confirmed,clinician_verified,features_json,created_at)
            VALUES (?,?,?,?,?,?)""", rows)
    return len(rows)

def dataset_summary():
    init_store()
    with _conn() as conn:
        rows = conn.execute("SELECT label, COUNT(*) n, COUNT(DISTINCT participant_id) people FROM gait_samples GROUP BY label").fetchall()
        total = conn.execute("SELECT COUNT(*) FROM gait_samples").fetchone()[0]
    return {"total_rows": total, "classes": {r["label"]: {"rows": r["n"], "participants": r["people"]} for r in rows},
            "features": FEATURES, "labels": sorted(LABELS)}

def train_candidate():
    init_store()
    with _conn() as conn:
        rows = conn.execute("SELECT participant_id,label,features_json FROM gait_samples WHERE consent_confirmed=1 AND clinician_verified=1").fetchall()
    if len(rows) < 12:
        raise ValueError("At least 12 labelled walking trials are required before a trial training run.")
    groups = np.array([r["participant_id"] for r in rows])
    y = np.array([r["label"] for r in rows])
    X = np.array([[json.loads(r["features_json"])[f] for f in FEATURES] for r in rows], dtype=float)
    for label in LABELS:
        people = len(set(groups[y == label]))
        if people < 3:
            raise ValueError(f"Need at least 3 different participants labelled '{label}' for a participant-independent train/test evaluation.")
    splitter = GroupShuffleSplit(n_splits=150, test_size=0.25, random_state=42)
    split = None
    for train_idx, test_idx in splitter.split(X, y, groups):
        if set(y[train_idx]) == LABELS and set(y[test_idx]) == LABELS:
            split = (train_idx, test_idx)
            break
    if split is None:
        raise ValueError("Could not create a participant-independent split containing all 3 classes. Add more participants per class.")
    train_idx, test_idx = split
    model = make_pipeline(
        SimpleImputer(strategy="median"),
        StandardScaler(),
        RandomForestClassifier(n_estimators=300, min_samples_leaf=2, class_weight="balanced", random_state=42, n_jobs=-1)
    )
    model.fit(X[train_idx], y[train_idx])
    pred = model.predict(X[test_idx])
    report = classification_report(y[test_idx], pred, labels=sorted(LABELS), output_dict=True, zero_division=0)
    metrics = {
        "rows": len(rows),
        "participants": len(set(groups)),
        "train_participants": len(set(groups[train_idx])),
        "test_participants": len(set(groups[test_idx])),
        "accuracy": float(accuracy_score(y[test_idx], pred)),
        "balanced_accuracy": float(balanced_accuracy_score(y[test_idx], pred)),
        "macro_f1": float(f1_score(y[test_idx], pred, average="macro")),
        "confusion_matrix_labels": sorted(LABELS),
        "confusion_matrix": confusion_matrix(y[test_idx], pred, labels=sorted(LABELS)).tolist(),
        "classification_report": report,
        "features": FEATURES,
        "warning": "Exploratory internal evaluation only; not clinically validated and not used by live screening."
    }
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    with open(MODEL_PATH, "wb") as f:
        pickle.dump({"model": model, "features": FEATURES, "labels": sorted(LABELS), "metrics": metrics,
                     "created_at": datetime.now(timezone.utc).isoformat()}, f)
    return metrics
