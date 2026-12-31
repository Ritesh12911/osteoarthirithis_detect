# 🦴 JointSense — AI-Assisted Early Osteoarthritis Detection System

> AI-powered, ESP32-S3 based real-time knee health screening system with multimodal sensor fusion and machine learning inference.

[![Live Website](https://img.shields.io/badge/Render-Live%20Website-brightgreen?style=for-the-badge&logo=render)](https://jointsense-jmkt.onrender.com)
[![GitHub Actions](https://img.shields.io/badge/Android%20App-Build%20Status-blue?style=for-the-badge&logo=android)](https://github.com/Ritesh12911/osteoarthirithis_detect/actions)

### 🌐 Live Production Website & PWA
**[https://jointsense-jmkt.onrender.com](https://jointsense-jmkt.onrender.com)**

* **Web Application**: Live sensor telemetry, risk assessment gauge, radar comparison, patient cohort analytics, and AI clinical report generation.
* **Mobile App (PWA)**: Open the link above in Chrome (Android) or Safari (iOS) and tap **"Install App"** to install JointSense natively on your phone.
* **Android APK**: Native Android build powered by Capacitor in `/android`.

---

## 🏗️ System Architecture

```
ESP32-S3 (OsteoBelt Hub) ──(WiFi/BLE)──▶  Render Cloud / Flask  ──(WebSocket)──▶  JointSense Dashboard
  INMP441 Microphone (Crepitus)              ML Inference (KL 0-4)                  Live 3D & Charts
  DS18B20 (Skin Temperature)                PostgreSQL                             Risk Gauge
  Dual MPU6050 IMU (Thigh + Shank)          REST API                               Cohort Analytics
  Flex Sensor ADC (Stiffness)               ReportLab PDF                          Mobile App (PWA / APK)
```

---

## 📁 Project Structure

```
osteoarthirithis_detect/
├── android/                    ← Native Android application (Capacitor)
├── backend/
│   ├── app.py                  ← Flask + Socket.IO production server
│   ├── database.py             ← Account and patient data access
│   ├── inference.py            ← ML model inference engine (KL grading)
│   ├── llm_service.py          ← AI clinical advisory service
│   ├── report_generator.py     ← PDF clinical report generator
│   └── requirements.txt        ← Backend dependencies
├── dashboard/
│   ├── index.html              ← Responsive medical dashboard
│   ├── app.js                  ← Real-time telemetry, charts & WebSockets
│   ├── style.css               ← Dark glassmorphism interface
│   ├── jointsense-logo.png     ← Brand logo
│   └── manifest.json           ← PWA configuration
├── firmware/
│   └── esp32_oa_sensor_ble_wifi/
│       └── esp32_oa_sensor_ble_wifi.ino  ← OsteoBelt v4.0 firmware (Dual MPU-6050 Kinematic Chain)
├── ml/
│   ├── generate_dataset.py     ← Synthetic dataset generator
│   ├── train_model.py          ← Model training pipeline
│   └── models/                 ← Pre-trained models (KL & binary)
└── Procfile / railway.json     ← Cloud deployment configuration
```

---

## 🧠 Admin Gait Training (Experimental)

The dashboard includes an **Admin Gait Training** workspace. The server protects its APIs with a signed Flask session; the admin credentials are not stored in source code.

Configure these environment variables on the backend host:

- `FLASK_SECRET_KEY`: a long, random secret used to sign sessions.
- `ADMIN_USERNAME`: administrator login ID.
- `ADMIN_PASSWORD_HASH`: Werkzeug password hash (never put a plaintext password in GitHub).
- `COOKIE_SECURE=1`: keep secure session cookies enabled on HTTPS.
- `DATABASE_URL` selects PostgreSQL for all database records. `JOINTSENSE_DATA_DIR` controls the optional SQLite store and candidate model files.

Generate a password hash locally with:

```bash
python -c "from werkzeug.security import generate_password_hash; print(generate_password_hash('CHOOSE_A_NEW_PASSWORD'))"
```

Set the resulting hash as `ADMIN_PASSWORD_HASH` in the host's private environment settings. Do not commit the hash or password.

### Doctor verification email

JointSense requires a verified email before sign-in. Configure one sender in the backend environment. Keep all keys and passwords out of Git and the dashboard code.

**Render inbox test**

1. Sign up for [Resend](https://resend.com/signup) with the address you will use in the Doctor Portal. Create an [API key](https://resend.com/api-keys) with Sending access.
2. In Render, open JointSense → Environment. Add `RESEND_API_KEY` privately and select **Save and deploy**. Leave `RESEND_FROM` unset for this test. The default sender can only deliver to your Resend account's email address.
3. Check `/api/health`. The `email_configured` flag checks local settings only. Confirm delivery in the recipient inbox and the provider's email logs.
4. Register in the Doctor Portal and open the email link within 30 minutes. To request a replacement, enter the same email and password on Login and choose **Resend verification email**. Wait at least one minute between sends. Only the newest successfully requested link works.

For other recipients, [verify a domain](https://resend.com/domains) and set `RESEND_FROM` to an address on that domain. Resend uses HTTPS and takes precedence when the API key is present. The [Render free tier](https://render.com/docs/free) blocks common SMTP ports.

**Other settings**

- The verification link uses `APP_BASE_URL` if set, otherwise Render's `RENDER_EXTERNAL_URL`. For a custom domain, set `APP_BASE_URL` to its public HTTPS origin. Local development also accepts an HTTP localhost address.
- For existing SMTP deployments, leave `RESEND_API_KEY` unset. Configure `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and optionally `SMTP_FROM` (defaults to username) and `SMTP_PORT` (587 for STARTTLS by default, 465 for implicit TLS).
- Pending registrations and verified accounts use the same database as the rest of the workspace.

### PostgreSQL on Render

A fresh PostgreSQL installation starts without doctors or patients. Switching databases signs out old sessions. Existing SQLite accounts and files are never imported automatically. Back up any data you intend to retain **before** deploying or changing service settings.

1. Create a dedicated PostgreSQL database. With the owner role on a direct connection, apply [the initial migration](backend/migrations/001_postgresql.sql) in one transaction, for example with `psql -X --single-transaction -v ON_ERROR_STOP=1 -f backend/migrations/001_postgresql.sql` using private libpq settings. Run this once per database. The script can be reapplied without clearing rows.
2. Give the application a separate login with schema usage, table read/write access and sequence usage on the `jointsense` schema. On Neon choose a read/write role scoped to this database and schema. The web process does not need owner permissions.
3. In the **JointSense web service** on Render, open **Environment**. Add `DATABASE_URL` with the pooled PostgreSQL URI for the application role. Keep the TLS parameters. Keep the URI private and keep the same strong `FLASK_SECRET_KEY` between deployments to preserve unexpired sessions. Configure the email sender as described above.
4. Deploy and check [server health](https://jointsense-jmkt.onrender.com/api/health). Look for `"storage": "postgresql"` and `"status": "healthy"`. This checks the database identity. A blank, invalid or unreachable configured URL fails startup. Keep the variable present on subsequent deploys.
5. Register and verify a test account. Add a synthetic patient and check the same account and record after a restart. Use test data until the hosting environment has been reviewed for handling sensitive records.

PostgreSQL stores doctor accounts, patient profiles, readings and screening results, exercises, PDF reports, chat history, reference profiles, aggregate portal feedback and gait samples. Deleting a patient in PostgreSQL also deletes that patient's associated records. The experimental candidate model file still uses the filesystem.

For local development without `DATABASE_URL`, JointSense uses SQLite under `backend/` and `ml/`, or in `JOINTSENSE_DATA_DIR` if configured. A directory setting alone does not provision persistent storage. Render can discard local files on restart or redeploy. The health values `local` and `configured` both indicate SQLite.

Run `python -m unittest backend.test_storage backend.test_verification backend.test_portal_feedback backend.test_postgres`. To run the restart test, set `TEST_DATABASE_URL` to a disposable, empty localhost PostgreSQL database with permission to create a schema and a test role. The test leaves its fixtures in that disposable database. Never use a live database for tests.

### Gait CSV format

Use one row per walking trial, with a pseudonymous participant ID. Required columns:

```csv
participant_id,label,consent_confirmed,clinician_verified,step_symmetry,cadence_spm,gyro_range_deg,flex_angle_deg,accel_rms_x,accel_rms_y,accel_rms_z
```

Allowed labels are `normal`, `knee_oa`, and `other_gait`. Both consent and clinician verification must be true for every row. At least three different participants in each class are required. The model uses participant-separated train/test evaluation to reduce leakage from repeated trials of the same person.

Training saves an experimental candidate artifact separately. **It does not replace or modify the live screening model.** The current workflow does not yet extract all gait features directly from raw IMU streams; the uploaded CSV must contain trial-level features calculated from the recorded walking session. Do not upload names, phone numbers, ABHA IDs, or other direct identifiers.

This is a research workflow, not a clinically validated diagnostic feature. A gait pattern cannot by itself establish an OA diagnosis. Clinical labels, institutional approvals, external validation, and a formal model review are required before any candidate is considered for patient-care use.

---
## 🔌 Hardware Pin Mapping (OsteoBelt Hub PCB · XIAO ESP32-S3)

| Sensor / Component | Module | Interface | Pins |
|--------------------|--------|-----------|------|
| Acoustic Crepitus | INMP441 Mic | I2S | BCLK=GPIO1, WS=GPIO2, SD=GPIO3 |
| Knee Joint Temperature | DS18B20 | 1-Wire | GPIO5 (4.7kΩ pull-up) |
| Primary Goniometer & Gait (v4.0) | Dual MPU6050 Kinematic Chain | I2C | SDA=GPIO8, SCL=GPIO9 (Thigh `0x68` AD0->GND, Shank `0x69` AD0->3V3) |
| Aux Goniometer / Stiffness | Flex Sensor (Optional) | ADC1 | GPIO4 (10kΩ divider) |
| Status / Risk Indicator | On-board LED / AUX | GPIO | GPIO21 (active LOW) / GPIO6 (WS2812) |
| Calibrate / Zero Button | Push Button | GPIO | GPIO44 (to GND) |
| Battery Monitoring | Resistor Divider | ADC1 | GPIO7 (1:2 divider) |

---

## 🚀 Quick Start (Local Development)

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Run Backend & Dashboard
```bash
python backend/app.py
# Server runs at http://localhost:5000
```

### 3. Flash ESP32-S3 Firmware
Open `firmware/esp32_oa_sensor_ble_wifi/esp32_oa_sensor_ble_wifi.ino` in Arduino IDE:
* Board: `XIAO_ESP32S3`
* Cloud Server URL: `https://jointsense-jmkt.onrender.com/api/data`

---

## 📡 Cloud API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/data` | ESP32 telemetry ingestion |
| `GET` | `/api/stats` | Live detection counts & risk metrics |
| `GET` | `/api/patients` | Patient profiles & KL staging |
| `GET` | `/api/cohort` | Multi-patient clinical statistics |
| `POST` | `/api/report/generate` | Generate clinical PDF report |
| `POST` | `/api/demo/start` | Start live sensor stream simulation |
