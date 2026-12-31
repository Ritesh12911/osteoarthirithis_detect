"""Integration test. TEST_DATABASE_URL must target a fresh, disposable local PostgreSQL database."""
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "backend/migrations/001_postgresql.sql"


class PostgresTests(unittest.TestCase):
    def test_neon_uses_trusted_roots_and_checks_hostname(self):
        import ssl
        from unittest.mock import patch
        from backend import db_driver
        url = "postgresql://test@ep-test-pooler.example.neon.tech/jointsense?sslmode=require"
        db_driver._pool.cache_clear()
        self.addCleanup(db_driver._pool.cache_clear)
        with patch.dict(os.environ, DATABASE_URL=url), patch("psycopg_pool.ConnectionPool") as pool:
            db_driver._pool()
            config = pool.call_args.kwargs["kwargs"]
            self.assertEqual(config["sslmode"], "verify-full")
            roots = ssl.create_default_context(cafile=config["sslrootcert"])
            self.assertGreater(len(roots.get_ca_certs()), 0)

    def _run(self, code, env):
        result = subprocess.run([sys.executable, "-c", code], env=env, cwd=ROOT,
                                text=True, capture_output=True, timeout=60)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_invalid_url_never_falls_back(self):
        with tempfile.TemporaryDirectory() as folder:
            env = dict(os.environ, JOINTSENSE_DATA_DIR=folder, DATABASE_URL="invalid-value")
            result = subprocess.run([sys.executable, "-c", "from backend import database"],
                                    env=env, cwd=ROOT, text=True, capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("Invalid DATABASE_URL", result.stderr)
            self.assertNotIn("invalid-value", result.stderr)
            self.assertFalse(Path(folder, "oa_sessions.db").exists())

    @unittest.skipUnless(os.environ.get("TEST_DATABASE_URL"), "Needs an empty local PostgreSQL database")
    def test_fresh_database_and_app_restart(self):
        import psycopg
        url = os.environ["TEST_DATABASE_URL"]
        self.assertIn(urlsplit(url).hostname, ("127.0.0.1", "localhost", "::1"))
        with psycopg.connect(url) as conn:
            self.assertIsNone(conn.execute("SELECT to_regnamespace('jointsense')").fetchone()[0])
            for _ in range(2):
                conn.execute(MIGRATION.read_text(encoding="utf-8"))
            # Run the server as a non-owner with only transaction and data privileges.
            conn.execute("CREATE ROLE test_jointsense_app")
            conn.execute("GRANT USAGE ON SCHEMA jointsense TO test_jointsense_app")
            conn.execute("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA jointsense TO test_jointsense_app")
            conn.execute("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA jointsense TO test_jointsense_app")
        with tempfile.TemporaryDirectory() as folder:
            env = dict(os.environ, DATABASE_URL=url, JOINTSENSE_DATA_DIR=folder,
                       PGOPTIONS="-c role=test_jointsense_app", APP_BASE_URL="https://example.test",
                       RESEND_API_KEY="stub", RESEND_FROM="", FLASK_SECRET_KEY="isolated-test")
            self._run(SETUP + FIRST_PROCESS, env)
            self._run(SETUP + AFTER_RESTART, env)
            self.assertFalse(list(Path(folder).glob("*.db")))


SETUP = """
from unittest.mock import patch
from pathlib import Path
import tempfile
from backend.app import app, db, gait_training, verification_email
app.testing = True
client = app.test_client()
credentials = dict(email="Test@Example.test", password="test-only-password", full_name="Test")
assert client.get("/api/health").json["storage"] == "postgresql"
with db.transaction() as conn:
    assert conn.execute("SELECT current_user AS name").fetchone()["name"] == "test_jointsense_app"
assert set(db.get_reference_profiles()) == {"normal", "oa"}
def login():
    assert client.post("/api/auth/login", json=credentials).status_code == 200
    assert client.get("/api/auth/me").json["authenticated"]
"""

FIRST_PROCESS = """
with patch.object(verification_email, "send_verification") as send:
    assert client.post("/api/auth/register", json=credentials).status_code == 201
    assert client.post("/api/auth/login", json=credentials).status_code == 403
    assert client.post("/api/auth/resend", json=credentials).status_code == 429
    with db.transaction() as conn:
        conn.execute("UPDATE doctors SET verification_expires_at=NULL")
    assert client.post("/api/auth/resend", json=credentials).status_code == 200
    link = "/api/auth/verify?token=" + send.call_args.args[2]
    assert client.get(link).status_code == 200 and client.get(link).status_code == 400
    assert client.post("/api/auth/register", json={**credentials, "email":"test@example.test"}).status_code == 409
login()
assert client.get("/api/patients").json["count"] == 0
patient = dict(patient_id="P1", name="Test's record", age=44, bmi=24.5)
assert client.post("/api/patients", json=patient).status_code == 200
assert client.put("/api/patients/P1", json={**patient, "age":45}).status_code == 200
assert db.insert_session({"patient_id":"P1", "sample_idx":3000000000}, {"risk_score":0.4, "label":"Normal"}) == 1
assert db.add_chat_message("P1", "user", "What is 10% of 20?") == 1
assert db.save_exercise_protocol("P1", {"demo":True}, 0.4, "1") == 1
with tempfile.TemporaryDirectory() as directory:
    file = Path(directory) / "example.pdf"
    file.write_bytes(b"%PDF-example")
    assert db.save_report("P1", str(file), {}) == 1
for rating in (1,1,5):
    assert app.test_client().post("/api/portal-feedback", json=dict(topic="login", rating=rating)).status_code == 201
raw = "participant_id,label,consent_confirmed,clinician_verified," + ",".join(gait_training.FEATURES)
assert gait_training.import_csv(raw + chr(10) + "anonymous,normal,1,1,1,2,3,4,5,6,7") == 1
with patch.object(verification_email, "send_verification") as send:
    other = {**credentials,"email":"other@example.test"}
    assert client.post("/api/auth/register", json=other).status_code == 201
    assert client.get("/api/auth/verify?token=" + send.call_args.args[2]).status_code == 200
    assert client.post("/api/auth/login", json=other).status_code == 200
    assert client.get("/api/patients").json["count"] == 0
    assert client.get("/api/stats").json["data"]["total_sessions"] == 0
    assert client.get("/api/cohort").json["total_sessions"] == 0
    assert client.post("/api/patients", json=patient).status_code == 409
    assert client.get("/api/report/1").status_code == 404
    assert client.get("/api/history?patient_id=P1").status_code == 404
    assert client.get("/api/history").json["count"] == 0
"""

AFTER_RESTART = """
with client.session_transaction() as session:
    session["doctor_id"] = 1
    session["store_id"] = "previous-database"
assert client.get("/api/auth/me").status_code == 401
login()
assert client.get("/api/patients").json["patients"][0]["age"] == 45
assert client.get("/api/history").json["data"][0]["sample_idx"] == 3000000000
assert client.get("/api/stats").json["data"]["normal_count"] == 1
assert client.get("/api/timeseries?patient_id=P1").json["data"][0]["risk_score"] == 0.4
assert client.get("/api/cohort").json["total_sessions"] == 1
assert client.get("/api/trend?patient_id=P1").json["data"][0]["avg_risk"] == 0.4
assert client.get("/api/report/1").data == b"%PDF-example"
assert client.get("/api/report/download_latest?patient_id=P1").data == b"%PDF-example"
assert db.get_latest_exercise("P1")["protocol"] == {"demo":True}
assert db.get_chat_history("P1")[0]["message"] == "What is 10% of 20?"
assert gait_training.dataset_summary()["total_rows"] == 1
with client.session_transaction() as session:
    session["jointsense_admin"] = True
assert client.get("/api/admin/portal-feedback").json["ratings"][0]["average"] == 2.3
assert db.insert_session({"patient_id":"P1"}, {"risk_score":0.2}) == 2
assert len(db.get_history(patient_id="P1")) == 2
"""
