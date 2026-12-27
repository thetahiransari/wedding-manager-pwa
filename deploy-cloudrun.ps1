param(
  [Parameter(Mandatory = $true)][string]$ProjectId,
  [string]$Region = "asia-south1",
  [string]$Service = "wedding-manager",
  [string]$GcsBucket = "",
  [string]$RequireLogin = "false"
)

if (-not $GcsBucket) { $GcsBucket = "$ProjectId-wedding-photos" }

Write-Host "==> Enabling Google Cloud APIs..." -ForegroundColor Cyan
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com firestore.googleapis.com storage.googleapis.com --project=$ProjectId

Write-Host "==> Ensuring Firestore Native database exists..." -ForegroundColor Cyan
gcloud firestore databases create --location=$Region --type=firestore-native --project=$ProjectId 2>$null

Write-Host "==> Ensuring GCS bucket gs://$GcsBucket exists..." -ForegroundColor Cyan
gcloud storage buckets describe "gs://$GcsBucket" --project=$ProjectId 2>$null
if ($LASTEXITCODE -ne 0) {
  gcloud storage buckets create "gs://$GcsBucket" --location=$Region --uniform-bucket-level-access --project=$ProjectId
  gcloud storage buckets add-iam-policy-binding "gs://$GcsBucket" --member="allUsers" --role="roles/storage.objectViewer" --project=$ProjectId
}

Write-Host "==> Deploying $Service to Cloud Run ($Region)..." -ForegroundColor Cyan
gcloud run deploy $Service `
  --source=. `
  --project=$ProjectId `
  --region=$Region `
  --platform=managed `
  --allow-unauthenticated `
  --port=8080 `
  --memory=512Mi `
  --cpu=1 `
  --min-instances=0 `
  --max-instances=10 `
  --set-env-vars="STORAGE_MODE=firestore,FIRESTORE_PROJECT_ID=$ProjectId,GCS_BUCKET=$GcsBucket,REQUIRE_LOGIN=$RequireLogin"

$url = gcloud run services describe $Service --region=$Region --project=$ProjectId --format="value(status.url)"
Write-Host "==> Deployed Live URL: $url" -ForegroundColor Green
