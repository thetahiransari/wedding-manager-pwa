# Wedding & Walima Manager PWA

Mobile-first, desktop-responsive **Wedding & Walima Manager Web App (PWA)** built with **React + Vite + Tailwind CSS + Lucide Icons**, powered **100% by Live Google Sheets** (database), **Google Apps Script** (full CRUD API + auto Innova seat assignment), and **Google Drive** (photo upload hub).

> **Privacy First:** No personal names, phone numbers, addresses, or card URLs are stored in this repository. All wedding data lives exclusively in your private Google Sheet (`Settings`, `Users_Roles`, `Guests_Master`, `Baraat_Vehicles`, `Tasks_Dispatch`, `Vendors_Budget`, `Photos_Log`, and `Run_Sheet`).

## Key Features
- **Open Access by Default (Optional PIN Login):** Opens directly to the dashboard without blocking on a login screen (`REQUIRE_LOGIN = false` in `apps-script/Code.gs`). Switch to strict Phone + 4-digit PIN authentication anytime by setting `REQUIRE_LOGIN = true`, or tap the **Role Login** icon in the header/sidebar to switch roles (`Admin`, `Card_Distributor`, `Baraat_Coordinator`, `Catering_Lead`, `View_Only`).
- **Strict Adults-Only Guest Counting:** No child fields anywhere. Presets `Single=1`, `Couple=2`, `With_Family=6` + optional `Manual_Count`.
- **Unified Baraat + Reception/Walima Form:** Syncs guests, card tracker, adult headcounts, and Innova seating in one submit.
- **Baraat Fleet (1 `Dulha_Car` + 8–9 Innovas):** `AUTO` allocation excludes `Dulha_Car` and never overwrites `MANUAL` rows. Includes inline **Edit Driver** (Name, Mobile, one-tap Call & WhatsApp).
- **Wedding Card & WhatsApp Dispatch:** Status/channel filters and personalized `?to=Guest+Name` card link generator.
- **Google Drive Photo Upload Hub:** Camera/gallery upload with client-side compression logged to `Photos_Log`.
- **Tasks & Dispatch (No Shopping):** Full manual + sheet CRUD.
- **Vendors & Budget Tracker:** Auto-calculated `Balance_Due = Total_Amount - Advance_Paid`.
- **Run-Sheet, Venue Maps, Emergency Calls, CSV Export & Print Views.**

## Setup & Deployment
See [`apps-script/SETUP_GUIDE.md`](./apps-script/SETUP_GUIDE.md) for the 2-minute zero-config Google Apps Script setup, then deploy to Netlify with environment variable `VITE_APPS_SCRIPT_URL`.
