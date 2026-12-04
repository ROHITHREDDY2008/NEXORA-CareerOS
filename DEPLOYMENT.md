# NEXORA CareerOS — Cloud Run Deployment Guide

This document outlines the steps to build, test, and deploy NEXORA CareerOS to Google Cloud Run.

## Prerequisites

1. [Google Cloud SDK (gcloud CLI)](https://cloud.google.com/sdk) installed and authenticated.
2. Docker installed locally for container builds (optional if using Cloud Build).
3. A Google Cloud project with billing and Cloud Run enabled.

---

## 1. Docker Build & Local Run

### Build Docker Image
```bash
docker build -t nexora-careeros .
```

### Run Container Locally
```bash
docker run -p 8080:8080 -e GEMINI_API_KEY="your-gemini-api-key" nexora-careeros
```

### Verify Health Endpoint
Open `http://localhost:8080/api/health` or run:
```bash
curl http://localhost:8080/api/health
```
Expected output: `{"status":"ok","timestamp":"..."}`

---

## 2. Secure Secret Management (Google Cloud Secret Manager)

Never hardcode or check in `GEMINI_API_KEY`. Store it securely in Secret Manager:

```bash
# Create secret
echo -n "your-gemini-api-key" | gcloud secrets create gemini-api-key --data-file=-

# Grant Cloud Run service account access to the secret
gcloud secrets add-iam-policy-binding gemini-api-key \
    --member="serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
    --role="roles/secretmanager.secretAccessor"
```

---

## 3. Deploy to Google Cloud Run

### Option A: Deploy from Source (Cloud Build)
```bash
gcloud run deploy nexora-careeros \
    --source . \
    --platform managed \
    --region us-central1 \
    --allow-unauthenticated \
    --set-secrets="GEMINI_API_KEY=gemini-api-key:latest"
```

### Option B: Deploy Pre-built Container Image
```bash
# Tag and push to Artifact Registry
gcloud artifacts repositories create nexora-repo --repository-format=docker --location=us-central1
gcloud auth configure-docker us-central1-docker.pkg.dev
docker tag nexora-careeros us-central1-docker.pkg.dev/PROJECT_ID/nexora-repo/nexora-careeros:latest
docker push us-central1-docker.pkg.dev/PROJECT_ID/nexora-repo/nexora-careeros:latest

# Deploy image to Cloud Run
gcloud run deploy nexora-careeros \
    --image us-central1-docker.pkg.dev/PROJECT_ID/nexora-repo/nexora-careeros:latest \
    --platform managed \
    --region us-central1 \
    --allow-unauthenticated \
    --set-secrets="GEMINI_API_KEY=gemini-api-key:latest"
```

---

## 4. Verification

After deployment, Cloud Run provides a secure HTTPS URL (e.g., `https://nexora-careeros-xyz-uc.a.run.app`).
- Visit the URL to verify frontend loading across all 8 modules.
- Test `/api/health`.
- Test AI Career Agent and Career Discovery features.
