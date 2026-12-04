# PRANAYU — REST API & Socket.IO Documentation

All protected endpoints require `Authorization: Bearer <JWT_TOKEN>`.

## Authentication
- `POST /api/auth/login` — Authenticate with email/password, returns JWT + user profile.
- `GET /api/auth/me` — Fetch authenticated user profile.
- `PUT /api/auth/profile` — Update full name, phone, availability, or password.

## Dashboard & Search
- `GET /api/dashboard/summary` — Returns 8 DB-computed KPIs, vital trend charts, risk distribution, department stats, live patients, alerts, activities, sensor/cloud/AI summaries.
- `GET /api/dashboard/search?q=<term>` — Global search across patients, doctors, departments, and alerts.

## Patient Management
- `GET /api/patients` — Paginated list supporting `search`, `riskCategory`, `status`, `department`, `doctorId`, `connectivity`, `ageGroup`, `sortBy`, `sortOrder`.
- `POST /api/patients` — Register synthetic patient + auto-create virtual ESP32 device.
- `GET /api/patients/:id` — Full patient profile with 9 tabs of relational records + unified timeline.
- `PUT /api/patients/:id` — Update patient demographics, medical history, and personalized baselines.
- `DELETE /api/patients/:id` — Delete patient and cascade linked synthetic data.
- `GET /api/patients/:id/vitals?range=1h|24h|7d|all` — Historical and real-time vital readings.
- `GET /api/patients/export/csv` — Export patient registry to CSV.
- `POST /api/patients/:id/notes` | `DELETE /api/patients/:id/notes/:noteId` — Clinical notes.
- `POST /api/patients/:id/prescriptions` | `PATCH /api/patients/:id/prescriptions/:rxId` — Prescriptions.
- `POST /api/patients/:id/consultations` — Consultation records.

## IoT ESP32 Simulator
- `GET /api/iot/status` — Fleet status, simulator state, recent device events, MQTT topic preview.
- `POST /api/iot/simulator/control` — `{ action: "START" | "STOP" | "SET_INTERVAL", intervalMs? }`.
- `POST /api/iot/device/:patientId/toggle-monitoring` — Start/stop monitoring for a single patient.
- `POST /api/iot/device/:patientId/connectivity` — `{ action: "DISCONNECT" | "RECONNECT" }`.
- `POST /api/iot/device/:patientId/inject` — Inject synthetic scenario (`TACHYCARDIA`, `HYPOXIA`, `HIGH_FEVER`, `HYPERTENSION`, `FALL_EVENT`, `MULTI_CRITICAL`, `NORMAL`).

## Explainable AI Analytics
- `GET /api/analytics` — List AI analyses, risk summary, and configured thresholds.
- `POST /api/analytics/evaluate/:patientId` — Run on-demand explainable evaluation.
- `PATCH /api/analytics/:id/acknowledge` — Acknowledge AI observation.
- `PUT /api/analytics/thresholds` — Update configurable clinical rule thresholds.

## Emergency Alerts
- `GET /api/alerts` — Filterable alerts queue (`status`, `severity`, `alertType`, `today`, `search`).
- `PATCH /api/alerts/:id/acknowledge` | `escalate` | `resolve` — Alert triage transitions.

## Doctors, Admin, Reports & Cloud
- `GET /api/doctors` | `PATCH /api/doctors/:id/availability` | `POST /api/doctors/assign-patient`
- `GET/POST /api/admin/users` | `PATCH /api/admin/users/:id/status` | `GET/POST /api/admin/departments` | `GET /api/admin/audit-logs`
- `GET /api/reports` | `POST /api/reports/generate` | `GET /api/reports/:id/pdf` | `GET /api/reports/:id/csv`
- `GET /api/cloud/status` — Real-time integration status report.

## Socket.IO Events
- Server -> Client: `vitals:update`, `vitals:batch`, `patient:vitals`, `alert:new`, `alert:updated`, `device:connectivity`, `simulator:status`.
- Client -> Server: `patient:subscribe` (`patientId`), `patient:unsubscribe` (`patientId`).
