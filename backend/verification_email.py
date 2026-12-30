"""Doctor verification mail via Resend HTTPS or an existing SMTP account."""

import json
import os
import smtplib
import ssl
from email.message import EmailMessage
from http.client import HTTPSConnection
from urllib.parse import urlsplit

SUBJECT = "Verify your JointSense doctor account"
TEST_SENDER = "JointSense <onboarding@resend.dev>"


class MailConfigurationError(ValueError):
    """Configuration errors contain setting names only, never their values."""


class DeliveryError(Exception):
    """Safe diagnostic without the recipient, token or provider response body."""


def _setting(name):
    return os.environ.get(name, "").strip()


def configuration():
    # The request Host header is not a trusted source for verification links.
    base = (_setting("APP_BASE_URL") or _setting("RENDER_EXTERNAL_URL")).rstrip("/")
    try:
        url = urlsplit(base)
        local = url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1", "::1")
        if (not url.hostname or (url.scheme != "https" and not local)
                or url.username is not None or url.query or url.fragment
                or any(c.isspace() for c in base)):
            raise ValueError
        _ = url.port  # Validate explicit ports before accepting the URL.
    except ValueError:
        raise MailConfigurationError("Set APP_BASE_URL to the public HTTPS URL.") from None

    if _setting("RESEND_API_KEY"):
        return base, "resend"
    if not all(_setting(k) for k in ("SMTP_HOST", "SMTP_USERNAME", "SMTP_PASSWORD")):
        raise MailConfigurationError("Set RESEND_API_KEY or configure an SMTP sender.")
    try:
        if not 1 <= int(_setting("SMTP_PORT") or 587) <= 65535:
            raise ValueError
    except ValueError:
        raise MailConfigurationError("Check SMTP_PORT.") from None
    return base, "smtp"


def configured():
    try:
        configuration()
        return True
    except MailConfigurationError:
        return False


def send_verification(config, recipient, token):
    base, provider = config
    link = f"{base}/api/auth/verify?token={token}"
    body = (
        "Use this link within 30 minutes to verify your JointSense doctor account.\n\n"
        f"{link}\n\nIf you didn't register for JointSense, ignore this email."
    )
    if provider == "resend":
        sender = _setting("RESEND_FROM") or TEST_SENDER
        payload = {"from": sender, "to": [recipient], "subject": SUBJECT, "text": body}
        headers = {
            "Authorization": "Bearer " + _setting("RESEND_API_KEY"),
            "Content-Type": "application/json",
            "User-Agent": "JointSense/doctor-verification",
        }
        connection = HTTPSConnection("api.resend.com", timeout=15)
        try:
            connection.request("POST", "/emails", json.dumps(payload), headers)
            response = connection.getresponse()
            if not 200 <= response.status < 300:
                raise DeliveryError(f"Resend HTTP {response.status}")
            if not json.loads(response.read()).get("id"):
                raise DeliveryError("Missing Resend message ID")
        finally:
            connection.close()
        return

    username = _setting("SMTP_USERNAME")
    msg = EmailMessage()
    msg["Subject"] = SUBJECT
    msg["From"] = _setting("SMTP_FROM") or username
    msg["To"] = recipient
    msg.set_content(body)
    host = _setting("SMTP_HOST")
    port = int(_setting("SMTP_PORT") or 587)
    context = ssl.create_default_context()
    client = (smtplib.SMTP_SSL(host, port, timeout=15, context=context)
              if port == 465 else smtplib.SMTP(host, port, timeout=15))
    with client as smtp:
        if port != 465:
            smtp.starttls(context=context)
        smtp.login(username, os.environ["SMTP_PASSWORD"])
        smtp.send_message(msg, to_addrs=[recipient])
