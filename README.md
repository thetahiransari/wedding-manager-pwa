# Wedding & Walima Manager PWA — Google Cloud Run Edition (v2)

Production-ready, mobile-first, desktop-responsive **Wedding & Walima Manager Web App (PWA)** built with **React + Vite + Tailwind CSS + Express.js**, engineered for **Google Cloud Run** with **Cloud Firestore**, **Cloud Storage (GCS)**, **Server-Sent Events (SSE)** real-time multi-device sync, and **Secret Manager**.

> **Privacy First:** Zero personal names, phone numbers, addresses, card URLs, or secrets are stored in this repository. All wedding data lives exclusively in your Google Cloud project (Firestore & Cloud Storage).

## What Was Upgraded in v2 (Google Cloud Run)
- **Single-Container Cloud Run Architecture (`Dockerfile` + `cloudbuild.yaml`):** Express serves both the REST API (`/api/*`) and compiled React PWA (`dist/`) with `helmet`, gzip compression, rate limiting, `/healthz`, `/readyz`, and graceful `SIGTERM` shutdown.
- **Google Cloud Firestore Database + Local Dev Fallback (`server/src/store.js`):** Auto-activates Firestore inside Cloud Run (or when `STORAGE_MODE=firestore` / `FIRESTORE_PROJECT_ID` is set). Uses a strict default-deny [`firestore.rules`](./firestore.rules) because only the Cloud Run IAM service account accesses Firestore.
- **Google Cloud Storage Photo Uploads (`server/src/storage.js`):** Direct multipart multi-photo uploads with client-side image compression, event tags (`Baraat / Reception / General`), and Next/Prev lightbox navigation.
- **Real-Time Multi-Device Sync (SSE `/api/events`):** Updating a driver number, guest seat, attendance check, card status, task, or payment updates every open phone/laptop live!
- **Optional Login (`REQUIRE_LOGIN=false` default):** Opens directly to the dashboard. Flip `REQUIRE_LOGIN=true` on Cloud Run for strict **salted `scrypt` PIN hashing + signed HMAC-SHA256 JWT** authentication.
- **Global Quick Search (`Ctrl+K`):** Instant search across Guests, Innova Drivers, Tasks, Vendors, and Run-Sheet.
- **Bulk CSV Guest Import:** Template download, duplicate phone skipping, and automatic Innova seat assignment.
- **Baraat Fleet Upgrades (`1 Dulha_Car + 9 Innovas`):** Inline **Edit Driver** (Name, Mobile, Pickup, Departure), **Rebalance Auto Seats**, **One-tap WhatsApp Passenger Manifest** to drivers, attendance checks, and `MANUAL` lock protection.
- **Card Manager Upgrades:** Custom WhatsApp invite template in Settings, personalized `?to=Guest+Name` links, **Copy Pending Links**, and **Bulk Mark Pending Sent**.
- **Vendors & Budget Upgrades:** Installment **"+ Pay"** payment recorder with live `Payment_Log` history, auto-calculated `Balance_Due`, and status automation (`Pending / Partial / Paid`).
- **Tasks & Dispatch Upgrades (No Shopping):** Priority levels (`High / Normal / Low`), quick status cycling, and **Clear Done**.
- **1-Click Full JSON Backup** inside Settings modal.

## Deploy to Google Cloud Run
See [`CLOUD_RUN_DEPLOY.md`](./CLOUD_RUN_DEPLOY.md) for one-command deployment via `./deploy-cloudrun.sh`, `.\deploy-cloudrun.ps1`, or `cloudbuild.yaml`.

## Local Development
```bash
npm install
npm run build
npm start        # http://localhost:8080 (API + built PWA, local JSON store)
```
For hot-reload frontend development alongside the API:
```bash
# Terminal 1
npm run dev:server
# Terminal 2
npm run dev      # http://localhost:5173 (proxies /api to :8080)
```
