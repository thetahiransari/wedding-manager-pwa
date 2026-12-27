# Deploying Wedding Manager PWA to Google Cloud Run

## Option 1: One-Command Deploy (Linux / Google Cloud Shell)
```bash
PROJECT_ID=your-gcp-project-id REGION=asia-south1 ./deploy-cloudrun.sh
```
This script automatically:
1. Enables Cloud Run, Cloud Build, Artifact Registry, Firestore, Cloud Storage, and Secret Manager APIs.
2. Creates a Firestore **Native mode** database.
3. Creates a Cloud Storage bucket (`<PROJECT_ID>-wedding-photos`) for photo uploads.
4. Generates a secure `SESSION_SECRET` in Secret Manager.
5. Builds the Docker image and deploys to **Cloud Run** with scale-to-zero (`--min-instances=0`, `--max-instances=10`).

## Option 2: One-Command Deploy (Windows PowerShell)
```powershell
.\deploy-cloudrun.ps1 -ProjectId "your-gcp-project-id" -Region "asia-south1"
```

## Option 3: Automated CI/CD via Cloud Build + GitHub
Connect this GitHub repo in **Google Cloud Build → Triggers** pointing to [`cloudbuild.yaml`](./cloudbuild.yaml), with substitutions:
- `_REGION`: `asia-south1`
- `_SERVICE`: `wedding-manager`
- `_GCS_BUCKET`: `your-bucket-name`
- `_REQUIRE_LOGIN`: `false` (or `true` to enforce Phone + PIN login)

## Securing Firestore
Deploy the locked-down default-deny [`firestore.rules`](./firestore.rules) so no direct client SDK access is allowed — only the Cloud Run service account reads/writes Firestore:
```bash
firebase deploy --only firestore:rules
```

## Switching to Strict PIN Login
First add at least one `Admin` user inside the **User Roles** page, then redeploy Cloud Run with:
```bash
gcloud run services update wedding-manager --region=asia-south1 --update-env-vars=REQUIRE_LOGIN=true
```
