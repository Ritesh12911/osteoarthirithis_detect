"""
=============================================================
 OA Detection System — Flask Backend Server
 MDoNER
=============================================================

 Core Endpoints:
   POST /api/data            ← ESP32 sends sensor readings
   GET  /api/history         ← Dashboard fetches past sessions
   GET  /api/reference       ← Normal + OA reference profiles
   GET  /api/stats           ← Summary stats
   GET  /api/timeseries      ← Time-series for a patient
   GET  /api/compare         ← Side-by-side comparison data
   GET  /api/model_info      ← ML model metadata
   POST /api/simulate        ← Simulate sensor data (demo mode)

 NEW Endpoints (Feature Expansion):
   GET/POST /api/patients            ← Patient profile CRUD
   GET/PUT  /api/patients/<id>       ← Single patient detail / update
   DELETE   /api/patients/<id>       ← Delete patient
   GET      /api/trend               ← Risk trend over time
   GET      /api/cohort              ← Multi-patient cohort stats
   POST     /api/report/generate     ← Generate PDF clinical report
   GET      /api/report/<report_id>  ← Download generated PDF
   POST     /api/chat                ← LLM Clinical Insights Q&A
   GET      /api/chat/history        ← Chat conversation history
   DELETE   /api/chat/clear          ← Clear chat history
   GET      /api/exercises           ← Get exercise protocol
   POST     /api/exercises/generate  ← Generate new exercise plan
   GET      /api/diet                ← Get diet plan
   GET      /api/llm/status          ← LLM service status

 WebSocket Events:
   Server → Client: 'live_data'   (every new reading)
   Server → Client: 'alert'       (high OA risk detected)
   Client → Server: 'subscribe'   (patient_id to watch)

 Run:
   pip install -r requirements.txt
   python app.py
=============================================================
"""

import os
import sys

# Ensure UTF-8 output on Windows console
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

import json
import time
import random
import threading
from functools import wraps
from datetime import datetime, timedelta

import numpy as np
from flask import Flask, request, jsonify, send_from_directory, send_file, session
from flask_socketio import SocketIO, emit, join_room
from flask_cors import CORS
from werkzeug.security import check_password_hash

# ─── LOCAL IMPORTS ────────────────────────────────────────────────────────────
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from backend import database as db
from backend import inference as inf
from backend import llm_service as llm
from backend import report_generator as rpt
from backend import storage, verification_email
from ml import gait_training

# ─── APP SETUP ────────────────────────────────────────────────────────────────
app = Flask(__name__, static_folder=None)
app.config['SECRET_KEY'] = os.environ.get('FLASK_SECRET_KEY') or os.urandom(32)
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_COOKIE_SECURE'] = os.environ.get('COOKIE_SECURE', '1').lower() in ('1', 'true', 'yes')
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(hours=8)
CORS(app, origins="*")
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

DASHBOARD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dashboard")


# Doctor accounts use verified email and per-doctor patient ownership.
import hashlib, secrets, re
from contextlib import closing
from werkzeug.security import generate_password_hash

AUTH_PUBLIC = {"/api/health", "/api/portal-feedback", "/api/auth/register", "/api/auth/resend", "/api/auth/verify", "/api/auth/login", "/api/auth/logout", "/api/auth/me", "/api/reference", "/api/model_info", "/api/ml/model-info", "/api/llm/status"}

def doctor_id():
    return session.get("doctor_id")

def owns_patient(pid):
    return bool(pid and pid != "ALL" and db.get_patient(str(pid), doctor_id=doctor_id()))

@app.before_request
def doctor_workspace_guard():
    if not request.path.startswith("/api/") or request.path in AUTH_PUBLIC or request.path.startswith("/api/admin/"):
        return None
    if not doctor_id():
        return jsonify({"error":"Verified doctor login required."}),401
    body=request.get_json(silent=True) or {}
    pid=request.args.get("patient_id") or body.get("patient_id")
    if request.path in ("/api/data", "/api/screening", "/api/chat", "/api/chat/history", "/api/chat/clear", "/api/exercises", "/api/exercises/generate", "/api/diet", "/api/report/generate", "/api/compare", "/api/trend", "/api/report/download_latest") and not pid:
        return jsonify({"error":"A patient_id belonging to your workspace is required."}),400
    if pid and pid != "ALL" and not owns_patient(pid):
        return jsonify({"error":"Patient not found in your workspace."}),404
    if request.path in ("/api/compare", "/api/trend", "/api/report/download_latest") and not pid:
        return jsonify({"error":"A patient_id belonging to your workspace is required."}),400
    if request.path.startswith("/api/patients/"):
        if not owns_patient(request.path.rsplit("/",1)[-1]):
            return jsonify({"error":"Patient not found in your workspace."}),404
    return None

@app.route("/api/auth/register", methods=["POST"])
@app.route("/api/auth/resend", methods=["POST"])
def auth_register():
    resend = request.path == "/api/auth/resend"
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        return jsonify(error="Enter your registration details."), 400
    name = str(b.get("full_name", "")).strip()
    email = str(b.get("email", "")).strip().lower()
    password = b.get("password")
    if (not resend and (not name or len(name) > 120)) or not isinstance(password, str) or len(password) < 12:
        return jsonify(error="Enter your details and a password of at least 12 characters."), 400
    if len(email) > 254 or not re.fullmatch(r'[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]+', email):
        return jsonify(error="Enter one valid email address."), 400

    try:
        config = verification_email.configuration()
    except verification_email.MailConfigurationError as exc:
        app.logger.warning("Verification email unavailable. %s", exc)
        return jsonify(error="Email setup is incomplete. No email was sent. Contact the JointSense administrator."), 503

    token = secrets.token_urlsafe(32)
    digest = hashlib.sha256(token.encode()).hexdigest()
    with closing(db.get_conn()) as conn, conn:
        if resend:
            previous = conn.execute(
                "SELECT id, password_hash, verification_token_hash, verification_expires_at "
                "FROM doctors WHERE email=? AND email_verified=0 AND is_active=1", (email,)
            ).fetchone()
            if not previous or not check_password_hash(previous["password_hash"], password):
                return jsonify(error="Check your login details or register if you haven't created an account."), 400
            changed = conn.execute("""
                UPDATE doctors SET verification_token_hash=?, verification_expires_at=datetime('now','+30 minutes')
                WHERE id=? AND email_verified=0 AND is_active=1
                AND (verification_expires_at IS NULL OR verification_expires_at <= datetime('now','+29 minutes'))
            """, (digest, previous["id"]))
            if not changed.rowcount:
                return jsonify(error="Wait a minute before requesting another verification email."), 429
        else:
            inserted = conn.execute("""
                INSERT INTO doctors(full_name, email, password_hash, clinic, registration_number,
                                    verification_token_hash, verification_expires_at)
                VALUES(?,?,?,?,?,?,datetime('now','+30 minutes')) ON CONFLICT(email) DO NOTHING
            """, (name, email, generate_password_hash(password), str(b.get("clinic", ""))[:160],
                  str(b.get("registration_number", ""))[:80], digest))
            if not inserted.rowcount:
                return jsonify(error="This email is registered. Use Login to sign in or resend verification."), 409

    try:
        verification_email.send_verification(config, email, token)
    except Exception as exc:
        # Provider responses may contain email addresses or credentials.
        reason = str(exc) if isinstance(exc, verification_email.DeliveryError) else type(exc).__name__
        app.logger.error("Verification email failed (%s). %s", config[1], reason)
        with closing(db.get_conn()) as conn, conn:
            if resend:
                conn.execute("""
                    UPDATE doctors SET verification_token_hash=?, verification_expires_at=?
                    WHERE id=? AND email_verified=0 AND verification_token_hash=?
                """, (previous["verification_token_hash"], previous["verification_expires_at"],
                      previous["id"], digest))
            else:
                conn.execute("DELETE FROM doctors WHERE email=? AND email_verified=0 AND verification_token_hash=?",
                             (email, digest))
        if config[1] == "resend" and not os.getenv("RESEND_FROM", "").strip():
            return jsonify(error="Email delivery failed. In test mode, use your Resend account email and check the sender setup."), 503
        return jsonify(error="Verification email could not be sent. Please try again later."), 503

    return jsonify(status="pending_verification",
                   message="Check your inbox and spam folder. The newest verification link expires in 30 minutes."), 200 if resend else 201


@app.route("/api/auth/verify")
def auth_verify():
    token=request.args.get("token","")
    digest=hashlib.sha256(token.encode()).hexdigest()
    conn=db.get_conn(); cur=conn.execute("UPDATE doctors SET email_verified=1,verification_token_hash=NULL,verification_expires_at=NULL WHERE verification_token_hash=? AND email_verified=0 AND verification_expires_at>datetime('now')",(digest,)); conn.commit(); ok=cur.rowcount==1; conn.close()
    return ("Email verified. You can now sign in.",200) if ok else ("Verification link invalid or expired.",400)

@app.route("/api/auth/login",methods=["POST"])
def auth_login():
    b=request.get_json(silent=True) or {}; email=str(b.get("email","")).strip().lower(); password=str(b.get("password",""))
    conn=db.get_conn(); row=conn.execute("SELECT * FROM doctors WHERE email=? AND is_active=1",(email,)).fetchone()
    if not row or not check_password_hash(row["password_hash"],password):
        conn.close(); return jsonify({"error":"Invalid email or password."}),401
    if not row["email_verified"]:
        conn.close(); return jsonify({"error":"Please verify your email before signing in."}),403
    conn.execute("UPDATE doctors SET last_login=CURRENT_TIMESTAMP WHERE id=?",(row["id"],)); conn.commit(); conn.close()
    session.clear(); session["doctor_id"]=row["id"]; session["doctor_name"]=row["full_name"]; session.permanent=True
    return jsonify({"status":"ok","doctor":{"id":row["id"],"full_name":row["full_name"],"email":row["email"]}})

@app.route("/api/auth/logout",methods=["POST"])
def auth_logout():
    session.clear(); return jsonify({"status":"ok"})

@app.route("/api/auth/me")
def auth_me():
    did=doctor_id()
    if not did:return jsonify({"authenticated":False}),401
    conn=db.get_conn(); row=conn.execute("SELECT id,full_name,email,clinic FROM doctors WHERE id=? AND is_active=1",(did,)).fetchone(); conn.close()
    return jsonify({"authenticated":bool(row),"doctor":dict(row) if row else None}) if row else (jsonify({"authenticated":False}),401)


# ─── LIVE BUFFER ──────────────────────────────────────────────────────────────
_live_buffer = {}   # patient_id → list of recent readings
_subscribers  = {}  # socket_id → patient_id


# ─── STATIC SERVING ───────────────────────────────────────────────────────────

@app.route("/")
def index():
    return send_from_directory(DASHBOARD_DIR, "index.html")

@app.route("/<path:filename>")
def static_files(filename):
    return send_from_directory(DASHBOARD_DIR, filename)

@app.after_request
def add_header(response):
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    response.headers['Pragma'] = 'no-cache'
    response.headers['Expires'] = '-1'
    return response

# ─── ADMIN-ONLY GAIT TRAINING ────────────────────────────────────────────────

def admin_required(fn):
    @wraps(fn)
    def wrapped(*args, **kwargs):
        if not session.get("jointsense_admin"):
            return jsonify({"error": "Admin authentication required"}), 401
        return fn(*args, **kwargs)
    return wrapped

@app.route("/api/admin/status", methods=["GET"])
def admin_status():
    configured = bool(os.environ.get("ADMIN_USERNAME") and os.environ.get("ADMIN_PASSWORD_HASH") and os.environ.get("FLASK_SECRET_KEY"))
    return jsonify({"configured": configured, "authenticated": bool(session.get("jointsense_admin"))})

@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    body = request.get_json(silent=True) or {}
    username = os.environ.get("ADMIN_USERNAME", "")
    password_hash = os.environ.get("ADMIN_PASSWORD_HASH", "")
    if not username or not password_hash or not os.environ.get("FLASK_SECRET_KEY"):
        return jsonify({"error": "Admin access is not configured on the server."}), 503
    supplied_user = str(body.get("username", ""))
    supplied_password = str(body.get("password", ""))
    import hmac
    if hmac.compare_digest(supplied_user, username) and check_password_hash(password_hash, supplied_password):
        session.clear()
        session["jointsense_admin"] = True
        session.permanent = True
        return jsonify({"status": "ok", "authenticated": True})
    return jsonify({"error": "Invalid admin credentials."}), 401

@app.route("/api/admin/logout", methods=["POST"])
def admin_logout():
    session.clear()
    return jsonify({"status": "ok", "authenticated": False})

@app.route("/api/portal-feedback", methods=["POST"])
def portal_feedback():
    # Only fixed choices are accepted on the signed-out page.
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or set(body) != {"rating", "topic"}:
        return jsonify(error="Choose a rating and a topic."), 400
    rating, topic = body["rating"], body["topic"]
    if type(rating) is not int or not 1 <= rating <= 5 or topic not in ("login", "register", "email", "design"):
        return jsonify(error="Choose a rating from 1 to 5 and a listed topic."), 400

    now = time.time()
    if now - session.get("portal_feedback_at", 0) < 60:
        return jsonify(error="Please wait a minute before rating again."), 429
    with closing(db.get_conn()) as conn, conn:
        conn.execute("""
            INSERT INTO portal_feedback (topic, rating) VALUES (?, ?)
            ON CONFLICT(topic, rating) DO UPDATE SET votes = votes + 1
        """, (topic, rating))
    session["portal_feedback_at"] = now
    return jsonify(status="ok"), 201


@app.route("/api/admin/portal-feedback", methods=["GET"])
@admin_required
def portal_feedback_summary():
    with closing(db.get_conn()) as conn:
        rows = conn.execute("""
            SELECT topic, SUM(votes) AS total,
                   ROUND(1.0 * SUM(votes * rating) / SUM(votes), 1) AS average
            FROM portal_feedback GROUP BY topic ORDER BY topic
        """).fetchall()
    return jsonify(ratings=[dict(row) for row in rows])


@app.route("/api/admin/gait/summary", methods=["GET"])
@admin_required
def admin_gait_summary():
    return jsonify({"status": "ok", "data": gait_training.dataset_summary()})

@app.route("/api/admin/gait/upload", methods=["POST"])
@admin_required
def admin_gait_upload():
    upload = request.files.get("file")
    if not upload or not upload.filename.lower().endswith(".csv"):
        return jsonify({"error": "Upload a CSV file."}), 400
    try:
        raw = upload.read(5 * 1024 * 1024 + 1)
        if len(raw) > 5 * 1024 * 1024:
            return jsonify({"error": "CSV must be 5 MB or smaller."}), 413
        count = gait_training.import_csv(raw.decode("utf-8-sig"))
        return jsonify({"status": "ok", "imported_rows": count, "data": gait_training.dataset_summary()})
    except (UnicodeDecodeError, ValueError) as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        app.logger.exception("Gait CSV import failed")
        return jsonify({"error": "Could not import CSV."}), 500

@app.route("/api/admin/gait/train", methods=["POST"])
@admin_required
def admin_gait_train():
    try:
        metrics = gait_training.train_candidate()
        return jsonify({"status": "candidate_trained", "metrics": metrics,
                        "message": "Candidate saved separately. It has NOT been activated for clinical screening."})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception:
        app.logger.exception("Gait candidate training failed")
        return jsonify({"error": "Training failed. Check server logs."}), 500


@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({
        "status": "healthy",
        "service": "oa-detection-backend",
        "version": "2.1.0",
        "revision": os.environ.get("RENDER_GIT_COMMIT", "")[:12] or None,
        "storage": "configured" if storage.DATA_DIR else "local",
        "email_configured": verification_email.configured(),
        "timestamp": datetime.now().isoformat()
    })


# ─── SENSOR DATA ──────────────────────────────────────────────────────────────

@app.route("/api/data", methods=["POST"])
def receive_data():
    """ESP32 posts sensor JSON here every 500ms."""
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({"error": "No JSON received"}), 400

        data.setdefault("patient_id",     "PATIENT_001")
        data.setdefault("side",           "LEFT")
        data.setdefault("sample_idx",      0)
        data.setdefault("ambient_temp_c", 28.0)
        data.setdefault("fw",             "4.0")
        if "knee_angle_deg" in data and "flex_angle_deg" not in data:
            data["flex_angle_deg"] = data["knee_angle_deg"]
        elif "flex_angle_deg" in data and "knee_angle_deg" not in data:
            data["knee_angle_deg"] = data["flex_angle_deg"]

        result = inf.predict(data)
        row_id = db.insert_session(data, result)

        payload = _build_payload(row_id, data, result)
        socketio.emit("live_data", payload, room="doctor_" + str(doctor_id()))

        if result.get("risk_level") in ("HIGH", "CRITICAL"):
            socketio.emit("alert", {
                "patient_id": data["patient_id"],
                "risk_score": result["risk_score"],
                "risk_level": result["risk_level"],
                "message":    f"⚠️ OA Risk Alert for {data['patient_id']}: "
                              f"{result['risk_level']} ({result['risk_score']*100:.0f}%)"
            }, room="doctor_" + str(doctor_id()))

        return jsonify({
            "status":            "ok",
            "row_id":            row_id,
            "risk_score":        result["risk_score"],
            "risk_level":        result["risk_level"],
            "kl_grade":          result.get("kl_grade", 0),
            "kl_grade_label":    result.get("kl_grade_label", "Grade 0 (Normal)"),
            "implant_candidacy": result.get("implant_candidacy", "Non-Surgical"),
            "treatment_pathway": result.get("treatment_pathway", ""),
            "abnormalities":     result.get("abnormalities", {}),
            "label":             result["label"],
            "confidence":        result["confidence"]
        }), 200

    except Exception as e:
        print(f"[ERR] /api/data: {e}")
        return jsonify({"error": str(e)}), 500


# ─── ACTIVE CLINICAL SCREENING SESSION (AGGREGATE ML + LLM) ───────────────────

@app.route("/api/screening", methods=["POST"])
def complete_screening():
    """
    Evaluates an active knee movement screening session (e.g. 15-60s of wearing & moving).
    Runs multi-task ML inference on aggregated time-series biomarkers and synthesizes
    an accurate, non-constant OA risk score and Kellgren-Lawrence (KL) clinical stage with LLM insights.
    """
    try:
        body = request.get_json(force=True) or {}
        samples = body.get("samples", [])
        patient_id = body.get("patient_id")
        duration_s = body.get("duration_s", 30)

        if not samples:
            return jsonify({"error": "No sensor samples provided for screening"}), 400

        # Retrieve registered patient metadata if available
        patient_record = db.get_patient(patient_id, doctor_id=doctor_id()) or {
            "patient_id": patient_id,
            "name": patient_id,
            "age": 55,
            "gender": "Unknown"
        }

        # Multi-task ML Aggregate Prediction
        screening_result = inf.aggregate_predict(samples, patient_record)

        # Generate LLM Clinical Diagnostic Synthesis
        llm_summary = ""
        try:
            llm_summary = llm.get_clinical_summary(
                patient_id=patient_id,
                patient_data=patient_record,
                latest_reading=screening_result,
                trend={"direction": "active_test", "sessions_count": len(samples)}
            )
        except Exception as llm_err:
            print(f"[LLM] Screening summary note: {llm_err}")
            llm_summary = (
                f"Active movement screening completed across {len(samples)} sensor epochs ({duration_s}s). "
                f"Assessed OA Risk: {screening_result['risk_score']*100:.1f}% ({screening_result['risk_level']}). "
                f"KL Grade: {screening_result['kl_grade_label']}. "
                f"Peak dynamic ROM reached {screening_result.get('aggregated_metrics', {}).get('active_rom_deg', '--')}°."
            )

        screening_result["llm_summary"] = llm_summary
        screening_result["patient_id"] = patient_id

        # Insert representative session record into DB for patient history
        rep_sample = dict(samples[-1])
        rep_sample["patient_id"] = patient_id
        rep_sample["flex_angle_deg"] = screening_result.get("aggregated_metrics", {}).get("active_rom_deg", 90.0)
        rep_sample["crepitus_score"] = screening_result.get("aggregated_metrics", {}).get("crepitus_score", 0.0)
        rep_sample["joint_temp_c"] = screening_result.get("aggregated_metrics", {}).get("joint_temp_c", 33.2)
        rep_sample["_screening_samples"] = samples
        rep_sample["_screening_meta"] = {
            "duration_s": duration_s, "sample_count": len(samples),
            "source": "completed_movement_screening",
            "completed_at": datetime.utcnow().isoformat() + "Z"
        }
        screening_session_id = None
        try:
            screening_session_id = db.insert_session(rep_sample, screening_result)
        except Exception as db_err:
            print(f"[DB] Session insert notice: {db_err}")

        # Broadcast completed screening event to dashboard clients
        socketio.emit("screening_complete", screening_result, room="doctor_" + str(doctor_id()))

        return jsonify({
            "status": "ok",
            "patient_id": patient_id,
            "duration_s": duration_s,
            "sample_count": len(samples),
            "session_id": screening_session_id,
            "result": screening_result
        }), 200

    except Exception as e:
        print(f"[ERR] /api/screening: {e}")
        return jsonify({"error": str(e)}), 500


def _build_payload(row_id, data, result):
    knee_ang = data.get("knee_angle_deg", data.get("flex_angle_deg", 0))
    return {
        "row_id":     row_id,
        "patient_id": data["patient_id"],
        "side":       data["side"],
        "timestamp":  datetime.utcnow().isoformat() + "Z",
        "fw":         data.get("fw", "4.1"),
        "angle_ref":  data.get("angle_ref", 180 if knee_ang > 142 else 0),
        "sensors": {
            "microphone": {
                "audio_rms":        data.get("audio_rms", 0),
                "audio_dbfs":       data.get("audio_dbfs", -85),
                "dominant_freq_hz": data.get("dominant_freq_hz", 0),
                "crepitus_score":   data.get("crepitus_score", 0),
                "crepitus_events":  data.get("crepitus_events", 0),
                "total_cracks":     data.get("total_cracks", 0),
                "mic_ok":           bool(data.get("mic_ok", 1)),
            },
            "temperature": {
                "joint_temp_c":   data.get("joint_temp_c", 0),
                "ambient_temp_c": data.get("ambient_temp_c", 0),
                "temp_asymmetry": data.get("temp_asymmetry", 0),
            },
            "imu": {
                "accel_rms_x":     data.get("accel_rms_x", 0),
                "accel_rms_y":     data.get("accel_rms_y", 0),
                "accel_rms_z":     data.get("accel_rms_z", 0),
                "gyro_range_deg":  data.get("gyro_range_deg", 0),
                "step_symmetry":   data.get("step_symmetry", 0),
                "cadence_spm":     data.get("cadence_spm", 0),
                "pitch":           data.get("pitch", 0),
                "roll":            data.get("roll",  0),
                "yaw":             data.get("yaw",   0),
                "thigh_pitch":     data.get("thigh_pitch", data.get("pitch", 0)),
                "thigh_roll":      data.get("thigh_roll",  data.get("roll",  0)),
                "thigh_yaw":       data.get("thigh_yaw",   data.get("yaw",   0)),
                "shank_pitch":     data.get("shank_pitch", None),
                "shank_roll":      data.get("shank_roll",  None),
                "shank_yaw":       data.get("shank_yaw",   None),
                "thigh_angle_deg": data.get("thigh_angle_deg", 0),
                "shank_angle_deg": data.get("shank_angle_deg", 0),
                "knee_angle_deg":  knee_ang,
                "imu_pair_ok":     data.get("imu_pair_ok", 1),
                "imu_thigh_ok":    data.get("imu_thigh_ok", 1),
                "imu_shank_ok":    data.get("imu_shank_ok", 1),
            },
            "flex": {
                "flex_angle_deg":  knee_ang,
                "knee_bend_deg":   data.get("knee_bend_deg", max(0.0, 180.0 - knee_ang) if knee_ang > 142 else knee_ang),
                "angle_ref":       data.get("angle_ref", 180 if knee_ang > 142 else 0),
                "flex_stiffness":  data.get("flex_stiffness", 0),
                "flex_calibrated": data.get("flex_calibrated", 1),
            }
        },
        "inference": result
    }


# ─── EXISTING ENDPOINTS ───────────────────────────────────────────────────────

@app.route("/api/history")
def get_history():
    limit      = int(request.args.get("limit", 100))
    patient_id = request.args.get("patient_id")
    rows       = db.get_history(limit=limit, patient_id=patient_id)
    if not patient_id or patient_id == "ALL":
        owned = {p["patient_id"] for p in db.get_all_patients(doctor_id=doctor_id())}
        rows = [r for r in rows if r.get("patient_id") in owned]
    return jsonify({"status": "ok", "data": rows, "count": len(rows)})


@app.route("/api/reference")
def get_reference():
    return jsonify({"status": "ok", "data": db.get_reference_profiles()})


@app.route("/api/stats")
def get_stats():
    owned = {p["patient_id"] for p in db.get_all_patients(doctor_id=doctor_id())}
    rows = [r for r in db.get_history(limit=100000) if r.get("patient_id") in owned]
    normal = sum(1 for r in rows if r.get("label") == "Normal")
    oa = sum(1 for r in rows if r.get("label") == "Early_OA")
    avg = sum(float(r.get("risk_score") or 0) for r in rows) / len(rows) if rows else 0
    return jsonify({"status":"ok","data":{"total_sessions":len(rows),"normal_count":normal,"oa_count":oa,"avg_risk_score":round(avg,3),"patient_count":len(owned)}})


@app.route("/api/timeseries")
def get_timeseries():
    patient_id = request.args.get("patient_id")
    if not patient_id: return jsonify({"error":"patient_id is required"}),400
    limit      = int(request.args.get("limit", 50))
    rows       = db.get_time_series(patient_id=patient_id, limit=limit)
    return jsonify({"status": "ok", "data": rows})


@app.route("/api/compare")
def get_compare():
    patient_id = request.args.get("patient_id")
    if not patient_id: return jsonify({"error":"patient_id is required"}),400
    history    = db.get_history(limit=1, patient_id=patient_id)
    references = db.get_reference_profiles()
    current = {}
    if history:
        current = {k: history[0].get(k, 0) for k in [
            "audio_rms","dominant_freq_hz","crepitus_score","joint_temp_c",
            "temp_asymmetry","accel_rms_x","gyro_range_deg","step_symmetry",
            "flex_angle_deg","flex_stiffness","risk_score","label"
        ]}
    return jsonify({"status": "ok", "data": {
        "current": current,
        "normal":  references.get("normal", {}),
        "oa":      references.get("oa", {}),
    }})


@app.route("/api/model_info")
@app.route("/api/ml/model-info")
def get_model_info():
    info = inf.get_engine().get_model_info()
    return jsonify({"status": "ok", "data": info})


@app.route("/api/ml/plots/<path:filename>")
def get_ml_plot(filename):
    plots_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ml", "plots")
    return send_from_directory(plots_dir, filename)


# ─── PATIENT PROFILES ─────────────────────────────────────────────────────────

@app.route("/api/patients", methods=["GET", "POST"])
def patients():
    if request.method == "GET":
        patients_list = db.get_all_patients(doctor_id=doctor_id())
        # Enrich with latest risk score from sessions
        for p in patients_list:
            hist = db.get_history(limit=1, patient_id=p["patient_id"])
            if hist:
                p["latest_risk"]  = hist[0].get("risk_score", 0)
                p["latest_level"] = hist[0].get("risk_level", "UNKNOWN")
                p["last_seen"]    = hist[0].get("timestamp", "")
            else:
                p["latest_risk"]  = None
                p["latest_level"] = "NO_DATA"
                p["last_seen"]    = ""
        return jsonify({"status": "ok", "patients": patients_list, "data": patients_list, "count": len(patients_list)})

    elif request.method == "POST":
        data = request.get_json(force=True) or {}
        data.pop('doctor_id',None)
        pid  = db.upsert_patient(data, doctor_id=doctor_id())
        return jsonify({"status": "ok", "patient_id": pid, "message": "Patient saved"})


@app.route("/api/patients/<patient_id>", methods=["GET", "PUT", "DELETE"])
def patient_detail(patient_id):
    if request.method == "GET":
        p = db.get_patient(patient_id, doctor_id=doctor_id())
        if not p:
            return jsonify({"error": "Patient not found"}), 404
        hist = db.get_history(limit=5, patient_id=patient_id)
        p["recent_sessions"] = hist
        return jsonify({"status": "ok", "data": p})

    elif request.method == "PUT":
        data = request.get_json(force=True) or {}
        data["patient_id"] = patient_id
        db.upsert_patient(data, doctor_id=doctor_id())
        return jsonify({"status": "ok", "message": "Patient updated"})

    elif request.method == "DELETE":
        db.delete_patient(patient_id, doctor_id=doctor_id())
        return jsonify({"status": "ok", "message": f"Patient {patient_id} deleted"})


# ─── TREND ANALYSIS ───────────────────────────────────────────────────────────

@app.route("/api/trend")
def get_trend():
    patient_id = request.args.get("patient_id")
    if not patient_id: return jsonify({"error":"patient_id is required"}),400
    days       = int(request.args.get("days", 30))
    trend_data = db.get_trend_data(patient_id=patient_id, days=days)

    # Compute trend direction from linear regression slope
    direction = "stable"
    slope     = 0.0
    if len(trend_data) >= 3:
        risks = [d["avg_risk"] for d in trend_data]
        n     = len(risks)
        xs    = list(range(n))
        mean_x = sum(xs) / n
        mean_y = sum(risks) / n
        num = sum((xs[i] - mean_x) * (risks[i] - mean_y) for i in range(n))
        den = sum((xs[i] - mean_x) ** 2 for i in range(n))
        slope = num / den if den != 0 else 0
        if slope > 0.005:
            direction = "worsening"
        elif slope < -0.005:
            direction = "improving"
        else:
            direction = "stable"

    return jsonify({
        "status": "ok",
        "data": trend_data,
        "trend": {
            "direction": direction,
            "slope":     round(slope, 6),
            "days":      days,
            "patient_id": patient_id,
        }
    })


# ─── COHORT DASHBOARD ─────────────────────────────────────────────────────────

@app.route("/api/cohort")
def get_cohort():
    data = db.get_cohort_stats()
    owned_ids = {p['patient_id'] for p in db.get_all_patients(doctor_id=doctor_id())}
    data['patients'] = [p for p in data.get('patients',[]) if p.get('patient_id') in owned_ids]
    data['high_risk_patients'] = [p for p in data.get('high_risk_patients',[]) if p.get('patient_id') in owned_ids]
    data['total_patients'] = len(data['patients']); data['high_risk_count'] = len(data['high_risk_patients'])
    return jsonify({"status": "ok", "data": data, **data})


# ─── PDF REPORT GENERATION ────────────────────────────────────────────────────

@app.route("/api/report/generate", methods=["POST"])
def generate_report():
    """Build a PDF from exact completed test samples or a selected stored session."""
    try:
        body = request.get_json(force=True) or {}
        patient_id = str(body.get("patient_id") or "")
        if patient_id == "ALL":
            return jsonify({"error": "Select an individual patient before generating a report."}), 400
        patient = db.get_patient(patient_id) or {"patient_id": patient_id, "name": patient_id}
        supplied_samples = body.get("samples") or []
        selected_session_id = body.get("session_id")
        session_context, readings, inference_result = {}, [], {}

        if supplied_samples and selected_session_id is not None:
            # Reuse the exact persisted screening record when available; this
            # prevents duplicate history rows each time the PDF is downloaded.
            conn = db.get_conn()
            try:
                stored_row = conn.execute(
                    "SELECT * FROM sessions WHERE id=? AND patient_id=?",
                    (int(selected_session_id), patient_id)
                ).fetchone()
            finally:
                conn.close()
            if stored_row:
                try:
                    stored_raw = json.loads(dict(stored_row).get("raw_data") or "{}")
                    persisted_samples = stored_raw.get("_screening_samples") or []
                    if persisted_samples:
                        supplied_samples = persisted_samples
                except (TypeError, ValueError):
                    pass
            else:
                selected_session_id = None

        if supplied_samples:
            if not isinstance(supplied_samples, list) or len(supplied_samples) < 3:
                return jsonify({"error": "Too few raw samples for a reliable session report."}), 422
            # Server-side inference is recomputed from the test's raw epochs.
            inference_result = inf.aggregate_predict(supplied_samples, patient)
            duration_s = float(body.get("duration_s") or 0)
            inference_result["patient_id"] = patient_id
            rep_sample = dict(supplied_samples[-1])
            rep_sample["patient_id"] = patient_id
            agg = inference_result.get("aggregated_metrics", {})
            for key, metric in (("flex_angle_deg", "active_rom_deg"), ("crepitus_score", "crepitus_score"), ("joint_temp_c", "joint_temp_c")):
                if agg.get(metric) is not None:
                    rep_sample[key] = agg[metric]
            rep_sample["_screening_samples"] = supplied_samples
            rep_sample["_screening_meta"] = {
                "duration_s": duration_s, "sample_count": len(supplied_samples),
                "source": "completed_movement_screening",
                "completed_at": datetime.utcnow().isoformat() + "Z"
            }
            if selected_session_id is None:
                selected_session_id = db.insert_session(rep_sample, inference_result)
            session_context = {
                "session_id": selected_session_id, "source": "Completed movement screening",
                "duration_s": duration_s, "sample_count": len(supplied_samples),
                "samples": supplied_samples, "inference": inference_result,
                "timestamp": rep_sample.get("timestamp") or datetime.utcnow().isoformat() + "Z"
            }
            readings = [{**rep_sample, "risk_score": inference_result.get("risk_score"),
                         "risk_level": inference_result.get("risk_level"),
                         "label": inference_result.get("label"), "method": inference_result.get("method")}]
        else:
            conn = db.get_conn()
            try:
                if selected_session_id is not None:
                    row = conn.execute("SELECT * FROM sessions WHERE id=? AND patient_id=?",
                                       (int(selected_session_id), patient_id)).fetchone()
                else:
                    row = conn.execute("SELECT * FROM sessions WHERE patient_id=? ORDER BY timestamp DESC, id DESC LIMIT 1",
                                       (patient_id,)).fetchone()
            finally:
                conn.close()
            if not row:
                return jsonify({"error": "No saved sensor session found. Connect the device and complete a test first."}), 409
            selected = dict(row)
            try:
                raw = json.loads(selected.get("raw_data") or "{}")
            except (TypeError, ValueError):
                raw = {}
            try:
                inference_result = json.loads(selected.get("inference_result") or "{}")
            except (TypeError, ValueError):
                inference_result = {}
            meta = raw.get("_screening_meta") or {}
            samples = raw.get("_screening_samples") or []
            session_context = {
                "session_id": selected.get("id"),
                "source": meta.get("source", "Latest stored telemetry snapshot"),
                "duration_s": meta.get("duration_s"),
                "sample_count": meta.get("sample_count", len(samples) or 1),
                "samples": samples, "inference": inference_result,
                "timestamp": selected.get("timestamp")
            }
            if samples:
                session_context["source"] = "Completed movement screening"
            readings = [selected]

        if not readings:
            return jsonify({"error": "No valid sensor readings found."}), 409
        latest = readings[0]
        if inference_result.get("risk_score") is not None:
            latest["risk_score"] = inference_result["risk_score"]
            latest["risk_level"] = inference_result.get("risk_level")
            latest["method"] = inference_result.get("method", latest.get("method"))

        trend = db.get_trend_data(patient_id=patient_id, days=30)
        trend_dir, trend_slope = "stable", 0.0
        if len(trend) >= 3:
            vals = [float(x.get("avg_risk") or 0) for x in trend]
            n = len(vals)
            xs = list(range(n))
            mx, my = sum(xs)/n, sum(vals)/n
            den = sum((x-mx)**2 for x in xs)
            trend_slope = sum((xs[k]-mx)*(vals[k]-my) for k in range(n))/den if den else 0.0
            trend_dir = "worsening" if trend_slope > .005 else "improving" if trend_slope < -.005 else "stable"

        try:
            clinical_summary = llm.get_clinical_summary(
                patient_id=patient_id, patient_data=patient,
                latest_reading={**latest, **inference_result},
                trend={"direction": trend_dir, "slope": trend_slope})
        except Exception as err:
            print(f"[REPORT] Summary fallback: {err}")
            clinical_summary = (
                f"Source: {session_context.get('source')}. Server inference: "
                f"{inference_result.get('risk_level', 'Unavailable')} risk; "
                f"score {inference_result.get('risk_score', 'Unavailable')}; "
                f"KL stage {inference_result.get('kl_grade_label', 'Not determined')}. "
                "Screening results require clinician interpretation."
            )

        risk_score = inference_result.get("risk_score")
        diet_plan, exercises = {}, []
        if risk_score is not None:
            try:
                diet_plan = llm.generate_diet_plan({**patient, "risk_score": risk_score,
                    "risk_level": inference_result.get("risk_level", "Unavailable")}) or {}
            except Exception as err:
                print(f"[REPORT] Diet plan unavailable: {err}")
            exercise_row = db.get_latest_exercise(patient_id)
            exercises = exercise_row.get("protocol", []) if exercise_row else []
            if not exercises:
                try:
                    agg = inference_result.get("aggregated_metrics", {})
                    exercises = llm.generate_exercise_protocol(
                        risk_score=risk_score,
                        rom_deg=agg.get("active_rom_deg", latest.get("flex_angle_deg")),
                        gait_symmetry=agg.get("step_symmetry", latest.get("step_symmetry"))) or []
                except Exception as err:
                    print(f"[REPORT] Exercise plan unavailable: {err}")

        pdf_path = rpt.generate_report(
            patient_id=patient_id, patient=patient, readings=readings,
            trend=trend, clinical_summary=clinical_summary, diet_plan=diet_plan,
            exercises=exercises, session_context=session_context)
        summary = {"patient_id": patient_id, "session_id": selected_session_id,
                   "risk_score": risk_score, "sample_count": session_context.get("sample_count", 1),
                   "source": session_context.get("source"), "trend": trend_dir}
        report_id = db.save_report(patient_id, pdf_path, summary)
        return jsonify({"status": "ok", "report_id": report_id, "session_id": selected_session_id,
                        "sample_count": session_context.get("sample_count", 1),
                        "filename": os.path.basename(pdf_path),
                        "message": "Session-synchronised clinical report generated successfully"})
    except Exception as e:
        print(f"[ERR] Report generation: {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/report/<int:report_id>")
def download_report(report_id):
    """Download a generated PDF report."""
    conn_reports = db.get_conn()
    try:
        row = conn_reports.execute(
            "SELECT r.pdf_path FROM reports r JOIN patients p ON p.patient_id=r.patient_id WHERE r.id=? AND p.doctor_id=?", (report_id, doctor_id())
        ).fetchone()
    finally:
        conn_reports.close()

    if not row or not row["pdf_path"]:
        return jsonify({"error": "Report not found"}), 404

    pdf_path = row["pdf_path"]
    if not os.path.exists(pdf_path):
        return jsonify({"error": "Report file not found on disk"}), 404

    return send_file(
        pdf_path,
        as_attachment=True,
        download_name=os.path.basename(pdf_path),
        mimetype="application/pdf"
    )


@app.route("/api/report/download_latest")
def download_latest_report():
    """Download the latest report for a patient — returns the file directly."""
    patient_id = request.args.get("patient_id")
    reports    = db.get_reports(patient_id)
    if not reports:
        return jsonify({"error": "No reports found for this patient"}), 404
    latest = reports[0]
    pdf_path = latest.get("pdf_path", "")
    if not pdf_path or not os.path.exists(pdf_path):
        return jsonify({"error": "Report file missing — please regenerate"}), 404
    return send_file(
        pdf_path, as_attachment=True,
        download_name=os.path.basename(pdf_path),
        mimetype="application/pdf"
    )


# ─── LLM CLINICAL INSIGHTS ────────────────────────────────────────────────────

@app.route("/api/chat", methods=["POST"])
def chat():
    """LLM-powered clinical Q&A."""
    body       = request.get_json(force=True) or {}
    patient_id = body.get("patient_id")
    message    = body.get("message", "")

    if not message.strip():
        return jsonify({"error": "Empty message"}), 400

    # Build patient context
    patient        = db.get_patient(patient_id, doctor_id=doctor_id()) or {}
    latest_reading = (db.get_history(limit=1, patient_id=patient_id) or [{}])[0]
    trend_data     = db.get_trend_data(patient_id=patient_id, days=7)

    trend_dir, trend_slope = "stable", 0.0
    if len(trend_data) >= 3:
        risks = [d["avg_risk"] for d in trend_data]
        n, xs = len(risks), list(range(len(risks)))
        mx, my = sum(xs)/n, sum(risks)/n
        num = sum((xs[i]-mx)*(risks[i]-my) for i in range(n))
        den = sum((xs[i]-mx)**2 for i in range(n))
        trend_slope = num/den if den else 0
        trend_dir = "worsening" if trend_slope > 0.005 else "improving" if trend_slope < -0.005 else "stable"

    patient_context = {
        "patient":        patient,
        "latest_reading": latest_reading,
        "trend_summary":  {"direction": trend_dir, "slope": trend_slope},
    }

    # Save user message
    db.add_chat_message(patient_id, "user", message)

    # Get AI response
    response_text = llm.chat(patient_id, message, patient_context)

    # Save assistant response
    db.add_chat_message(patient_id, "assistant", response_text)

    return jsonify({
        "status":   "ok",
        "response": response_text,
        "mode":     llm.is_available()["mode"],
    })


@app.route("/api/chat/history")
def get_chat_history():
    patient_id = request.args.get("patient_id")
    limit      = int(request.args.get("limit", 20))
    history    = db.get_chat_history(patient_id=patient_id, limit=limit)
    return jsonify({"status": "ok", "data": history})


@app.route("/api/chat/clear", methods=["DELETE"])
def clear_chat():
    patient_id = request.args.get("patient_id")
    db.clear_chat_history(patient_id)
    return jsonify({"status": "ok", "message": "Chat history cleared"})


# ─── EXERCISES ────────────────────────────────────────────────────────────────

@app.route("/api/exercises")
def get_exercises():
    patient_id = request.args.get("patient_id")
    row        = db.get_latest_exercise(patient_id)
    if not row:
        return jsonify({"status": "ok", "exercises": [], "data": [], "message": "No exercise protocol yet. Generate one."})
    return jsonify({"status": "ok", "exercises": row.get("protocol", []), "data": row.get("protocol", []), "meta": {
        "generated_at": row.get("generated_at", ""),
        "risk_score":   row.get("risk_score", 0),
        "oa_grade":     row.get("oa_grade", "Unknown"),
    }})


@app.route("/api/exercises/generate", methods=["POST"])
def generate_exercises():
    body       = request.get_json(force=True) or {}
    patient_id = body.get("patient_id")
    patient    = db.get_patient(patient_id) or {}
    latest     = (db.get_history(limit=1, patient_id=patient_id) or [{}])[0]

    risk_score = latest.get("risk_score", 0)
    rom_deg    = latest.get("flex_angle_deg", 90)
    gait_sym   = latest.get("step_symmetry", 0.9)

    protocol = llm.generate_exercise_protocol(risk_score, rom_deg, gait_sym)

    row_id = db.save_exercise_protocol(
        patient_id = patient_id,
        protocol   = {"exercises": protocol},
        risk_score = risk_score,
        oa_grade   = patient.get("oa_grade", "Unknown"),
    )

    return jsonify({
        "status":      "ok",
        "exercises":   protocol,
        "data":        protocol,
        "protocol_id": row_id,
        "message":     f"Generated {len(protocol)} exercises for {patient_id}",
    })


# ─── DIET PLAN ────────────────────────────────────────────────────────────────

@app.route("/api/diet")
def get_diet():
    patient_id = request.args.get("patient_id")
    patient    = db.get_patient(patient_id) or {}
    latest     = (db.get_history(limit=1, patient_id=patient_id) or [{}])[0]

    diet = llm.generate_diet_plan({
        **patient,
        "risk_score": latest.get("risk_score", 0),
        "risk_level": latest.get("risk_level", "LOW"),
    })
    return jsonify({"status": "ok", "diet": diet, "data": diet})


# ─── LLM STATUS ───────────────────────────────────────────────────────────────

@app.route("/api/llm/status")
def llm_status():
    return jsonify({"status": "ok", "data": llm.is_available()})


# ─── SIMULATE ─────────────────────────────────────────────────────────────────

@app.route("/api/simulate", methods=["POST"])
def simulate():
    body    = request.get_json(force=True) or {}
    mode    = body.get("mode", "random")
    patient = body.get("patient_id", "DEMO_PATIENT")
    data    = (_generate_oa_sample(patient) if mode == "oa"
               else _generate_normal_sample(patient) if mode == "normal"
               else random.choice([_generate_normal_sample, _generate_oa_sample])(patient))
    with app.test_client() as c:
        resp = c.post("/api/data", data=json.dumps(data), content_type="application/json")
        return resp.data, resp.status_code, resp.headers


# ─── DEMO MODE (DISABLED — PRODUCTION PURE LIVE HARDWARE ONLY) ────────────────
_demo_mode   = False
_demo_thread = None


def _demo_loop():
    pass


@app.route("/api/demo/start", methods=["POST"])
def start_demo():
    return jsonify({"status": "disabled", "message": "Demo mode is disabled — live hardware stream only"}), 200


@app.route("/api/demo/stop", methods=["POST"])
def stop_demo():
    return jsonify({"status": "ok", "message": "Demo mode stopped"}), 200


# ─── SAMPLE GENERATORS ────────────────────────────────────────────────────────

def _generate_normal_sample(patient_id: str) -> dict:
    return {
        "patient_id":       patient_id, "side": "LEFT", "sample_idx": int(time.time()),
        "audio_rms":        round(random.gauss(0.018, 0.005), 4),
        "dominant_freq_hz": round(random.gauss(150, 40), 1),
        "crepitus_score":   round(max(0, random.gauss(0.05, 0.03)), 3),
        "joint_temp_c":     round(random.gauss(33.2, 0.5), 2),
        "ambient_temp_c":   round(random.gauss(28.0, 1.0), 2),
        "temp_asymmetry":   round(abs(random.gauss(0.1, 0.07)), 3),
        "accel_rms_x":      round(random.gauss(0.85, 0.12), 3),
        "accel_rms_y":      round(random.gauss(0.90, 0.10), 3),
        "accel_rms_z":      round(random.gauss(9.82, 0.18), 3),
        "gyro_range_deg":   round(random.gauss(105, 12), 1),
        "step_symmetry":    round(min(1.0, max(0, random.gauss(0.92, 0.04))), 3),
        "flex_angle_deg":   round(random.gauss(112, 10), 1),
        "flex_stiffness":   round(max(0, random.gauss(0.12, 0.04)), 3),
    }


def _generate_oa_sample(patient_id: str) -> dict:
    sev = random.uniform(0.4, 1.0)
    return {
        "patient_id":       patient_id, "side": "LEFT", "sample_idx": int(time.time()),
        "audio_rms":        round(max(0.03, 0.06 + sev*0.08 + random.gauss(0, 0.01)), 4),
        "dominant_freq_hz": round(max(280, 350 + sev*300 + random.gauss(0, 30)), 1),
        "crepitus_score":   round(min(1.0, 0.45 + sev*0.45 + random.gauss(0, 0.04)), 3),
        "joint_temp_c":     round(35.5 + sev*1.5 + random.gauss(0, 0.3), 2),
        "ambient_temp_c":   round(random.gauss(28.0, 1.0), 2),
        "temp_asymmetry":   round(max(0.3, 0.7 + sev*1.2 + random.gauss(0, 0.1)), 3),
        "accel_rms_x":      round(1.3 + sev*0.6 + random.gauss(0, 0.12), 3),
        "accel_rms_y":      round(1.35 + sev*0.5 + random.gauss(0, 0.12), 3),
        "accel_rms_z":      round(9.82 + sev*0.35 + random.gauss(0, 0.25), 3),
        "gyro_range_deg":   round(max(15, 75 - sev*40 + random.gauss(0, 8)), 1),
        "step_symmetry":    round(min(1.0, max(0, 0.72 - sev*0.20 + random.gauss(0, 0.04))), 3),
        "flex_angle_deg":   round(max(15, 75 - sev*38 + random.gauss(0, 7)), 1),
        "flex_stiffness":   round(min(1.0, 0.52 + sev*0.35 + random.gauss(0, 0.04)), 3),
    }


# ─── WEBSOCKET EVENTS ─────────────────────────────────────────────────────────

@socketio.on("connect")
def on_connect():
    if not doctor_id(): return False
    join_room("doctor_" + str(doctor_id()))
    print(f"[WS] Client connected: {request.sid}")
    emit("connected", {"message": "OA Detection System — Connected", "version": "2.0.0"})


@socketio.on("disconnect")
def on_disconnect():
    print(f"[WS] Client disconnected: {request.sid}")


@socketio.on("subscribe")
def on_subscribe(data):
    patient_id = data.get("patient_id")
    if not owns_patient(patient_id):
        emit("subscription_error", {"error":"Patient not found in your workspace."})
        return
    print(f"[WS] {request.sid} subscribed to an owned patient")
    emit("subscribed", {"patient_id": patient_id})


# ─── MAIN ─────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("=" * 60)
    print("  OA Detection System — Backend Server v2.0")
    print("  MDoNER")
    print("=" * 60)

    db.init_db()

    llm_info = llm.is_available()
    print(f"\n[LLM] Mode: {llm_info['mode']} | Model: {llm_info['model']}")
    if not llm_info['gemini_available']:
        print("[LLM] Set GEMINI_API_KEY env var to enable Gemini AI features")

    host = "0.0.0.0"
    port = int(os.environ.get("PORT", 5000))
    print(f"\n[SRV] Starting on http://{host}:{port}")
    print(f"[SRV] Dashboard:  http://localhost:{port}")
    print(f"[SRV] API stats:  http://localhost:{port}/api/stats")
    print(f"[SRV] Cohort:     http://localhost:{port}/api/cohort")
    print(f"[SRV] Demo:       POST http://localhost:{port}/api/demo/start\n")

    socketio.run(app, host=host, port=port, debug=False, use_reloader=False, allow_unsafe_werkzeug=True)
