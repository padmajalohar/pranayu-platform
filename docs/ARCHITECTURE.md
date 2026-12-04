# PRANAYU — System Architecture

## High-Level Layers

```
[ React + TypeScript + Tailwind + Recharts UI (:5173) ]
         │  REST API (/api/*)            │  Socket.IO (Real-Time)
         ▼                               ▼
[ Express.js + TypeScript + Socket.IO Server (:4000) ]
   ├── Auth & RBAC Middleware (JWT + bcryptjs)
   ├── Patient, Doctor, Admin, Alert, Report Services
   ├── Explainable AI Health Analytics Engine (Rule + Baseline + Trend)
   ├── ESP32 IoT Sensor Simulation Engine (2–5s ticker + AD8232 ECG synth)
   ├── PDFKit & CSV Medical Report Generator
   └── Cloud & Hardware Adapters
         ├── SQLite via Prisma ORM (Default Local Persistence — CONNECTED)
         ├── Firebase Firestore & Auth Adapter (Optional — NOT CONFIGURED by default)
         └── MQTT Broker Adapter (Optional Physical ESP32 — NOT CONFIGURED by default)
```

## Directory Layout
- `shared/` — Shared TypeScript types and default AI threshold constants.
- `backend/prisma/` — Prisma schema (`schema.prisma`), SQLite DB (`dev.db`), and synthetic seed script (`seed.ts`).
- `backend/src/routes/` — Modular Express routers (`auth`, `dashboard`, `patients`, `alerts`, `analytics`, `iot`, `doctors`, `admin`, `reports`, `cloud`).
- `backend/src/services/` — `aiAnalytics.ts`, `iotSimulator.ts`, `cloudAdapters.ts`, `reportGenerator.ts`.
- `frontend/src/context/` — `AuthContext`, `ThemeContext`, `SocketContext`.
- `frontend/src/pages/` — 12 role-protected operational pages.
- `frontend/src/components/` — Reusable UI primitives, Layout shell, Patient Registration/Edit modal.
