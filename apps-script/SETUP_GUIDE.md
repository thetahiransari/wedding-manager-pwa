# Wedding & Walima Manager — Zero-Config Setup

All personal names, phone numbers, addresses, venues, and digital card links are kept **ONLY inside your private Google Sheet** (`Settings` and `Users_Roles` tabs) — nothing personal is committed to GitHub.

## Step 1: Google Sheet + Apps Script
1. Create a blank Google Sheet at [sheets.google.com](https://sheets.google.com).
2. Open **Extensions → Apps Script**.
3. Copy [`Code.gs`](./Code.gs) into the editor and save (`Ctrl+S`).
4. Select **`initSheets`** from the dropdown and click **Run** (approve permissions).
   - Creates all **8 tabs**: `Users_Roles`, `Guests_Master`, `Baraat_Vehicles`, `Tasks_Dispatch`, `Vendors_Budget`, `Photos_Log`, `Run_Sheet`, and `Settings`.
   - Automatically creates a Drive folder named `"Wedding Manager Photos"` when the first photo is uploaded.
5. Edit your real details (names, phone numbers, PINs, venues, card URL) directly inside the **`Settings`** and **`Users_Roles`** sheet tabs.

## Step 2: Deploy Web App
1. **Deploy → New deployment → Web app**.
2. **Execute as:** `Me`
3. **Who has access:** `Anyone`
4. Copy the Web App URL (ends with `/exec`).

## Step 3: Deploy Frontend on Netlify
1. Import this GitHub repository into Netlify (`netlify.toml` is pre-configured).
2. Add environment variable `VITE_APPS_SCRIPT_URL` with your `/exec` URL (or enter it in-app via **Connect Google Sheet**).
3. Deploy!
