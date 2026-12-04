# PRANAYU — Cloud-Integrated Intelligent Patient Monitoring & Telehealth Platform

> **Tagline:** *Intelligent Healthcare. Connected Care. Better Outcomes.*  
> **Environment:** `DEMO / SIMULATION` — All patient profiles, vital readings, AI scores, alerts, and clinical records are synthetic and intended strictly for demonstration. Never treat simulated readings as real clinical measurements.

PRANAYU (powered by **MEDNEXUS AI** analytics) is a complete, end-to-end, production-style healthcare monitoring web platform combining real-time simulated ESP32 IoT multi-sensor telemetry, explainable AI anomaly detection, emergency alert triage, doctor & administrator portals, PDF/CSV medical reporting, persistent SQLite storage, and cloud-ready Firebase / MQTT adapters.

---

## Quick Start (Zero External Keys Required)

### Prerequisites
- **Node.js** v18+ (tested on Node v24)
- **npm** v9+

### 1. Install All Dependencies
```bash
npm run install:all
```

### 2. Initialize Database & Seed Synthetic Hospital Data
Creates the SQLite database (`backend/prisma/dev.db`), pushes the Prisma schema, and seeds 7 departments, 12 demo accounts, 22 Indian synthetic patients, 22 virtual ESP32 gateways, and 7 days of historical vital readings (~946 readings).
```bash
npm run db:setup
```

### 3. Run Both Backend & Frontend
```bash
npm run dev
```
- **Frontend Web App:** http://localhost:5173
- **Backend REST API:** http://localhost:4000/api
- **WebSocket / Socket.IO:** ws://localhost:4000

---

## Synthetic Demo Login Credentials

All demo accounts are pre-seeded with bcrypt-hashed passwords and available as one-click cards on the Login screen:

| Role | Email | Password | Capabilities |
|------|-------|----------|--------------|
| **Administrator** | `admin@pranayu.demo` | `Admin@123` | Full hospital dashboard, user & doctor registration, departments, audit logs, AI thresholds, IoT controls |
| **Doctor (Cardiology)** | `doctor@pranayu.demo` | `Doctor@123` | Assigned patients, live telemetry, clinical notes, prescriptions, consultations, AI alerts, PDF/CSV reports |
| **ICU Telemetry Nurse** | `nurse@pranayu.demo` | `Nurse@123` | Live vitals monitoring, alert acknowledgement/escalation, sensor simulation controls, clinical notes |
| **Patient Portal** | `patient@pranayu.demo` | `Patient@123` | Restricted self-monitoring portal for synthetic patient **Aarav Sharma (`PRN-2026-0001`)** |

Additional seeded specialist doctors (all password `Doctor@123`):
`vikram.menon@pranayu.demo`, `priya.nair@pranayu.demo`, `siddharth.rao@pranayu.demo`, `meera.iyer@pranayu.demo`, `arjun.kapoor@pranayu.demo`, `kavita.joshi@pranayu.demo`, `rohan.sharma@pranayu.demo`.

---

## Key Features Implemented

1. **Hospital Command Dashboard (`/`)**: 8 live DB-calculated clickable KPIs, real-time Heart Rate, SpO2, Temperature, Blood Pressure & Department Admission charts, live patient telemetry table, recent alerts with inline acknowledge, sensor/cloud/AI summary widgets.
2. **Patient Management System (`/patients`)**: 22 synthetic Indian patients, full validated Add/Edit/Delete workflows, global search, multi-parameter filters (risk, status, department, doctor, age group, connectivity), sorting, pagination, CSV export.
3. **Individual Patient Dashboard (`/patients/:id`)**: 9 full tabs — *Overview, Live Vitals (with AD8232 ECG waveform & time filters), Medical History & Consultations, Explainable AI Analysis, Reports, Prescriptions (INR), Doctor Notes, Alerts, Device Info*.
4. **ESP32 IoT Sensor Simulation Engine (`/iot-simulator`)**: Continuous 2–5s streaming for MAX30102, MAX30205, AD8232, MPU6050, Respiratory Rate, and Blood Pressure; global/individual start & stop; simulated disconnect/reconnect; manual scenario injection (Tachycardia, Hypoxia, High Fever, Hypertension, Fall Event, Multi-Critical, Recover).
5. **Explainable AI Health Analytics (`/analytics`)**: Transparent risk scoring (0–100) across GREEN / YELLOW / ORANGE / RED tiers comparing measurements against configurable thresholds, personalized baselines, and historical slopes.
6. **Emergency Alert Centre (`/alerts`)**: Real-time Socket.IO alerts, Web Audio chime toggle, Browser Notification API support, Acknowledge / Escalate / Resolve workflow.
7. **Doctor Portal (`/doctors`) & Admin Portal (`/admin`)**: Availability management, doctor-patient care assignment, staff registration, department management, paginated Audit Logs.
8. **Medical Reports (`/reports`)**: 7 report types with real server-side **PDF** generation (`pdfkit`, branded PRANAYU / MEDNEXUS AI with synthetic disclaimers), **CSV** telemetry export, and print styling.
9. **Cloud & Integration Status (`/cloud-status`)**: Honest real-time health monitoring showing exact `CONNECTED`, `SIMULATED`, `NOT CONFIGURED`, or `DISCONNECTED` states.

---

## Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [REST API & Socket.IO Reference](docs/API.md)
- [ESP32 Hardware & MQTT Integration Guide](docs/ESP32_INTEGRATION.md)
- [Firebase Cloud Deployment Guide](docs/FIREBASE_SETUP.md)
