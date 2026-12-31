"""Exercise the public rating control and admin summary with isolated storage."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


class PortalFeedbackTests(unittest.TestCase):
    def setUp(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ, {"JOINTSENSE_DATA_DIR": folder}))
        os.environ.pop("DATABASE_URL", None)  # Always isolate these SQLite tests.
        from backend import storage
        Path(folder, "oa_sessions.db").touch()
        with patch.object(storage, "DATA_DIR", folder):
            from backend.app import app, db
        self.enterContext(patch.object(db, "DB_PATH", str(Path(folder) / "test.db")))
        db.init_db()
        self.db = db
        self.client = app.test_client()
        self.admin = app.test_client()
        with self.admin.session_transaction() as session:
            session["jointsense_admin"] = True

    def submit(self, rating=4, topic="login", **extra):
        return self.client.post("/api/portal-feedback", json=dict(rating=rating, topic=topic, **extra))

    def test_only_listed_choices_and_no_identifiers(self):
        for value in (0, 6, -1, True, "5", 3.5, None, []):
            self.assertEqual(self.submit(rating=value).status_code, 400)
        for topic in ("other", [], {}, None, " "):
            self.assertEqual(self.submit(topic=topic).status_code, 400)
        self.assertEqual(self.submit(email="test@example.test").status_code, 400)
        self.assertEqual(self.client.post("/api/portal-feedback", json=[]).status_code, 400)
        self.assertEqual(self.admin.get("/api/admin/portal-feedback").json["ratings"], [])

    def test_signed_out_vote_cooldown_and_access(self):
        self.assertEqual(self.submit().status_code, 201)
        self.assertEqual(self.submit().status_code, 429)
        self.assertEqual(self.client.get("/api/admin/portal-feedback").status_code, 401)
        self.assertEqual(self.client.get("/api/patients").status_code, 401)
        with self.client.session_transaction() as session:
            session["portal_feedback_at"] -= 61
            session["doctor_id"] = 10
        self.assertEqual(self.client.get("/api/admin/portal-feedback").status_code, 401)
        self.assertEqual(self.submit(topic="register").status_code, 201)

    def test_admin_weighted_average_and_aggregate_storage(self):
        for rating, topic in [(1, "email"), (1, "email"), (5, "email"), (3, "design")]:
            with self.client.session_transaction() as session:
                session.clear()
            self.assertEqual(self.submit(rating, topic).status_code, 201)
        self.db.init_db()
        with self.db.transaction() as conn:
            rows = conn.execute("SELECT * FROM portal_feedback").fetchall()
            self.assertEqual(len(rows), 3)
            self.assertEqual(set(rows[0].keys()), {"topic", "rating", "votes"})
        self.assertEqual(self.admin.get("/api/admin/portal-feedback").json["ratings"], [
            {"topic": "design", "average": 3.0, "total": 1},
            {"topic": "email", "average": 2.3, "total": 3},
        ])
