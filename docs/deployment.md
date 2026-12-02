# Production Deployment Guide (Vercel + Render + MongoDB Atlas)

This document describes how to deploy the E-Waste Recovery Platform publicly without rebuilding or changing application behavior.

---

## 1. Hosting Architecture & Resource Fit

| Component | Recommended Host | Plan | Notes |
|---|---|---|---|
| **Frontend** (`frontend/`) | **Vercel** | Free (Hobby) | Static Vite build with `frontend/vercel.json` SPA rewrites |
| **Backend API** (`backend/`) | **Render Web Service** | Free (512 MB RAM) | Express + Mongoose REST API; stateless memory uploads (`multer.memoryStorage()`) |
| **Database** | **MongoDB Atlas** | M0 Free Tier | Dedicated database user with `readWrite` permissions on the app DB |
| **ML Service** (`ml-service/`) | **Render Web Service** | Free (512 MB RAM) | Python 3.11 + scikit-learn Random Forest (~12 MB model, fits in 512 MB RAM). **Trained on synthetic demo data (`isDemoData: true`)** |
| **CV Service** (`cv-service/`) | *Optional / Paid Host* | >= 2 GB RAM needed | PyTorch + Ultralytics YOLO11n requires ~700 MB–1.2 GB RAM & >2 GB image size; exceeds Render 512 MB free limit. Leaving `CV_SERVICE_URL` unset returns an honest `503` while manual entry works normally. |

---

## 2. Exact Environment Variables Checklist

Confirmed directly from the application source code (`backend/src/**`, `frontend/src/lib/api.js`, `ml-service/src/app.py`, `cv-service/src/app.py`).

### A. Backend (Render Web Service — Root Directory: `backend`)

| Variable | Required | Value / Notes |
|---|---|---|
| `NODE_ENV` | **Yes** | `production` |
| `MONGODB_URI` | **Yes** | MongoDB Atlas SRV connection string (`mongodb+srv://<db_user>:<password>@<cluster>.mongodb.net/ewaste?retryWrites=true&w=majority`) |
| `JWT_SECRET` | **Yes** | Long random secret (e.g. `openssl rand -hex 32` or Render `Generate Value`) |
| `CORS_ORIGIN` | **Yes** | Deployed Vercel URL (e.g. `https://your-app.vercel.app`), comma-separated if multiple origins. Supports wildcard preview patterns like `https://your-app-*.vercel.app`. Never leave unset (`*`) in production. |
| `ML_SERVICE_URL` | Optional | Live Render URL of `ewaste-ml-service` (e.g. `https://ewaste-ml-service.onrender.com`). Leave unset if ML service is not deployed. |
| `CV_SERVICE_URL` | Optional | Live URL of `cv-service` if hosted on >= 2 GB RAM. Leave unset otherwise. |
| `GENAI_API_KEY` | Optional | Anthropic API key (`sk-ant-...`) from console.anthropic.com. Never expose in any `VITE_*` variable. |
| `GENAI_MODEL` | Optional | Defaults to `claude-3-5-haiku-20241022` |
| `SERVICEABLE_PINCODES` | Optional | Comma-separated 6-digit Indian PIN codes for doorstep pickup (defaults to metro test zones in `backend/src/config/serviceablePincodes.js` if unset) |
| `PORT` | Auto | Provided automatically by Render |

### B. Frontend (Vercel — Root Directory: `frontend`)

| Variable | Required | Value / Notes |
|---|---|---|
| `VITE_API_BASE_URL` | **Yes** | Public Render backend URL (e.g. `https://ewaste-backend.onrender.com`). Baked in at build time; redeploy Vercel whenever changed. |

### C. ML Service (Render Web Service — Root Directory: `ml-service`)

| Variable | Required | Value / Notes |
|---|---|---|
| `PYTHON_VERSION` | Recommended | `3.11.9` (also pinned in `ml-service/.python-version` for prebuilt NumPy/scikit-learn wheels) |
| `PORT` | Auto | Provided automatically by Render |

---

## 3. Step-by-Step Deployment Order

### Step 1: Configure MongoDB Atlas (M0 Free Tier)
1. Create a free M0 cluster in MongoDB Atlas.
2. Under **Database Access**, create a dedicated user with **Read and write to any database** (or scoped to `ewaste`) and a strong generated password.
3. Under **Network Access**, add Render outbound IP ranges (or `0.0.0.0/0` only if using Render free tier where outbound IPs are dynamic — mitigate via strong DB password + least-privilege DB user + TLS).
4. Copy the Node.js connection string and append `/ewaste` before `?retryWrites=true&w=majority`.

### Step 2: Deploy ML Service (Optional) & Backend on Render
- **Option 1 (Blueprint):** Connect the GitHub repository in Render **Blueprints**, select branch `feature/pickup-address` (for preview) or `main`, and supply `MONGODB_URI`, `CORS_ORIGIN`, and optional `GENAI_API_KEY`.
- **Option 2 (Manual Web Services):**
  1. **ML Service:** Root Directory `ml-service`, Runtime `Python 3`, Build `pip install -r requirements.txt`, Start `gunicorn --chdir src app:app --bind 0.0.0.0:$PORT --workers 1 --timeout 60`. Verify `GET https://<ml-url>/health` returns `"modelLoaded": true`.
  2. **Backend:** Root Directory `backend`, Runtime `Node`, Build `npm install`, Start `npm start`, Health Check Path `/api/health`. Set `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`, `ML_SERVICE_URL`, and `GENAI_API_KEY`. Verify `GET https://<backend-url>/api/health` returns `"database": { "connected": true }`.

### Step 3: Deploy Frontend on Vercel
1. Import the GitHub repository in Vercel.
2. Set **Root Directory** to `frontend`.
3. Confirm Framework Preset is **Vite**, Build Command `npm run build`, Output Directory `dist`.
4. Set **Branch** to `feature/pickup-address` for preview deployment first (or enable Vercel Preview Branches).
5. Add Environment Variable `VITE_API_BASE_URL` pointing to your live Render backend URL (no trailing slash needed).
6. Deploy, then copy the generated `https://*.vercel.app` domain.

### Step 4: Lock Down Production CORS & Claim Admin Account
1. In Render (`ewaste-backend` -> Environment), set `CORS_ORIGIN` to your exact Vercel URL(s) (e.g., `https://your-app.vercel.app`) and trigger a manual redeploy/restart.
2. Register the very first account on the live site immediately — per `authController.js`, the first registered user automatically becomes `admin`.

---

## 4. Production Limitations to Keep in Mind
- **Render Free Tier Cold Starts:** Services sleep after 15 minutes of inactivity and take ~30–50 seconds on the first request.
- **MongoDB Atlas Network Allowlist:** Render free-tier web services share dynamic egress IPs; if IP-restricted Atlas fails to connect, `0.0.0.0/0` is required on Atlas free tier (enforced with TLS and per-user DB credentials).
- **No Persistent Disk Required:** CSV and image uploads use `multer.memoryStorage()`, so stateless Render containers work cleanly without external S3/blob buckets.
- **ML Valuation Notice:** The bundled `price_model_v1.joblib` model was trained on synthetic demo pricing (`isDemoData: true`) and explicitly flags estimates as demo-derived.
