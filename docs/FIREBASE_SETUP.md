# Optional Firebase Cloud Deployment Guide

By default, PRANAYU runs 100% locally with **SQLite + Prisma** and local **bcrypt + JWT** authentication, requiring zero cloud credentials.

## Enabling Firebase Firestore & Authentication
1. Create a project in the Firebase Console and enable **Cloud Firestore** and **Firebase Authentication**.
2. Generate a Service Account private key (Project Settings -> Service Accounts).
3. Populate `backend/.env`:
```env
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project-id.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_API_KEY=your-web-api-key
```
4. Install `firebase-admin` in `backend/` and wire `firebaseAdapter.syncRecord()` in `backend/src/services/cloudAdapters.ts` to write mirrored collections (`patients`, `vitalReadings`, `alerts`, `aiAnalyses`).
5. Verify connection status on `/cloud-status` — PRANAYU strictly reports `NOT CONFIGURED` whenever credentials are absent and never fakes cloud connectivity.
