#!/usr/bin/env bash
set -euo pipefail

# One-command Google Cloud Run deployment script
# Usage:
#   PROJECT_ID=my-gcp-project REGION=asia-south1 SERVICE=wedding-manager ./deploy-cloudrun.sh

PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}"
REGION="${REGION:-asia-south1}"
SERVICE="${SERVICE:-wedding-manager}"
GCS_BUCKET="${GCS_BUCKET:-${PROJECT_ID}-wedding-photos}"
REQUIRE_LOGIN="${REQUIRE_LOGIN:-false}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "Error: Set PROJECT_ID or run 'gcloud config set project YOUR_PROJECT_ID'."
  exit 1
fi

echo "==> Enabling required Google Cloud APIs..."
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  firestore.googleapis.com \
  storage.googleapis.com \
  secretmanager.googleapis.com \
  --project="${PROJECT_ID}"

echo "==> Ensuring Firestore database exists (Native mode)..."
gcloud firestore databases create --location="${REGION}" --type=firestore-native --project="${PROJECT_ID}" 2>/dev/null || true

echo "==> Ensuring Cloud Storage photo bucket exists (${GCS_BUCKET})..."
if ! gcloud storage buckets describe "gs://${GCS_BUCKET}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud storage buckets create "gs://${GCS_BUCKET}" --location="${REGION}" --uniform-bucket-level-access --project="${PROJECT_ID}"
  gcloud storage buckets add-iam-policy-binding "gs://${GCS_BUCKET}" \
    --member="allUsers" --role="roles/storage.objectViewer" --project="${PROJECT_ID}"
fi

echo "==> Generating/ensuring SESSION_SECRET in Secret Manager..."
if ! gcloud secrets describe wedding-session-secret --project="${PROJECT_ID}" >/dev/null 2>&1; then
  openssl rand -hex 32 | gcloud secrets create wedding-session-secret --data-file=- --project="${PROJECT_ID}"
fi

echo "==> Deploying ${SERVICE} to Cloud Run (${REGION})..."
gcloud run deploy "${SERVICE}" \
  --source=. \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --platform=managed \
  --allow-unauthenticated \
  --port=8080 \
  --memory=512Mi \
  --cpu=1 \
  --min-instances=0 \
  --max-instances=10 \
  --set-env-vars="STORAGE_MODE=firestore,FIRESTORE_PROJECT_ID=${PROJECT_ID},GCS_BUCKET=${GCS_BUCKET},REQUIRE_LOGIN=${REQUIRE_LOGIN}" \
  --set-secrets="SESSION_SECRET=wedding-session-secret:latest"

echo "==> Done! Live URL:"
gcloud run services describe "${SERVICE}" --region="${REGION}" --project="${PROJECT_ID}" --format="value(status.url)"
