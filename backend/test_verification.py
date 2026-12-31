"""Verify the doctor email flow without sending mail or using live accounts."""
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend import verification_email as mail


class VerificationTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.enterContext(patch.dict(os.environ, {
            "JOINTSENSE_DATA_DIR": temp.name,
            "APP_BASE_URL": "", "RENDER_EXTERNAL_URL": "https://portal.example.test/",
            "RESEND_API_KEY": "test-key", "RESEND_FROM": "", "SMTP_HOST": "",
            "SMTP_USERNAME": "", "SMTP_PASSWORD": "", "SMTP_PORT": "", "SMTP_FROM": "",
        }))
        # Keep import-time schema initialization and migration off the live database.
        os.environ.pop("DATABASE_URL", None)  # Always isolate these SQLite tests.
        from backend import storage
        Path(temp.name, "oa_sessions.db").touch()
        with patch.object(storage, "DATA_DIR", temp.name):
            from backend.app import app, db
        self.db = db
        self.enterContext(patch.object(db, "DB_PATH", str(Path(temp.name) / "test.db")))
        db.init_db()
        self.client = app.test_client()
        self.https = self.enterContext(patch.object(mail, "HTTPSConnection"))
        self.connection = self.https.return_value
        self.response = self.connection.getresponse.return_value
        self.response.status = 200
        self.response.read.return_value = b'{"id": "test-message"}'
        self.details = dict(full_name="Test", email="test@example.test", password="test-only-password")

    def post(self, action, **changes):
        return self.client.post("/api/auth/" + action, json={**self.details, **changes})

    def link(self):
        method, route, data, headers = self.connection.request.call_args.args
        self.assertEqual((method, route), ("POST", "/emails"))
        self.assertEqual(headers["Authorization"], "Bearer test-key")
        payload = json.loads(data)
        self.assertEqual(payload["to"], [self.details["email"]])
        self.assertEqual(payload["from"], mail.TEST_SENDER)
        self.assertNotIn(self.details["password"], data)
        url = next(line for line in payload["text"].splitlines() if line.startswith("https://"))
        self.assertTrue(url.startswith("https://portal.example.test/api/auth/verify?token="))
        return url

    def age_link(self, delta):
        with self.db.transaction() as conn:
            conn.execute("UPDATE doctors SET verification_expires_at=datetime('now', ?)", (delta,))

    def test_setup_required_before_registration(self):
        os.environ.pop("RESEND_API_KEY")
        self.assertFalse(self.client.get("/api/health").json["email_configured"])
        self.assertEqual(self.post("register").status_code, 503)
        self.https.assert_not_called()
        with self.db.transaction() as conn:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM doctors").fetchone()[0], 0)

    def test_verification_required_and_link_works_once(self):
        self.assertTrue(self.client.get("/api/health").json["email_configured"])
        registration = self.post("register")
        self.assertEqual(registration.status_code, 201)
        self.https.assert_called_once_with("api.resend.com", timeout=15)
        url = self.link()
        self.assertNotIn(url.split("token=")[1], registration.text)
        self.assertEqual(self.post("login").status_code, 403)
        self.assertEqual(self.client.get(url).status_code, 200)
        self.assertEqual(self.client.get(url).status_code, 400)
        self.assertEqual(self.post("login").status_code, 200)
        self.assertEqual(self.post("resend").status_code, 400)
        self.assertEqual(self.post("register").status_code, 409)
        self.assertEqual(self.connection.request.call_count, 1)

    def test_expired_link_can_be_replaced_with_correct_password(self):
        self.assertEqual(self.post("register").status_code, 201)
        old = self.link()
        self.assertEqual(self.post("resend").status_code, 429)
        self.age_link("-1 minute")
        self.assertEqual(self.client.get(old).status_code, 400)
        self.assertEqual(self.post("resend", password="wrong-password").status_code, 400)
        self.assertEqual(self.post("resend").status_code, 200)
        self.assertEqual(self.connection.request.call_count, 2)
        self.assertNotEqual(old, self.link())
        self.assertEqual(self.client.get(self.link()).status_code, 200)

    def test_failed_delivery_allows_retry_and_keeps_previous_link(self):
        self.response.status = 403
        self.assertEqual(self.post("register").status_code, 503)
        self.response.status = 200
        self.assertEqual(self.post("register").status_code, 201)
        old = self.link()
        self.age_link("+25 minutes")
        self.connection.request.side_effect = TimeoutError
        self.assertEqual(self.post("resend").status_code, 503)
        self.assertEqual(self.client.get(old).status_code, 200)

    def test_new_link_supersedes_unexpired_link(self):
        self.assertEqual(self.post("register").status_code, 201)
        first = self.link()
        self.age_link("+25 minutes")
        self.assertEqual(self.post("resend").status_code, 200)
        self.assertEqual(self.client.get(first).status_code, 400)
        self.assertEqual(self.client.get(self.link()).status_code, 200)

    def test_smtp_fallback_and_custom_domain(self):
        os.environ.pop("RESEND_API_KEY")
        os.environ.update(SMTP_HOST="smtp.example.test", SMTP_USERNAME="sender@example.test",
                          SMTP_PASSWORD="test-only", APP_BASE_URL="https://custom.example.test")
        with patch.object(mail.smtplib, "SMTP") as server:
            self.assertEqual(self.post("register").status_code, 201)
            smtp = server.return_value.__enter__.return_value
            smtp.starttls.assert_called_once()
            msg = smtp.send_message.call_args.args[0]
            self.assertIn("https://custom.example.test/api/auth/verify?token=", msg.get_content())
            self.https.assert_not_called()

    def test_reject_invalid_recipient_and_missing_link_origin(self):
        self.assertEqual(self.post("register", email="a@one.test,b@two.test").status_code, 400)
        os.environ.pop("RENDER_EXTERNAL_URL")
        self.assertEqual(self.post("register").status_code, 503)
        self.https.assert_not_called()
