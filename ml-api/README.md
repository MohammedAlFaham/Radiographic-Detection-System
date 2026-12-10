# NeuroForge inference API (optional API mode)

This FastAPI service is an educational research prototype. It is not a medical device, diagnostic service, or clinically validated system. Do not use it to make patient-care decisions and do not upload identifiable patient images.

## What it does

- `GET /health` reports whether the model checkpoint loaded and returns the model's exact four class labels.
- `POST /predict` accepts a multipart image in form field `file` and responds with `{"predictions":[{"label":"Normal","probability":0.25}, ...]}`.
- Accepts JPEG and PNG only, validates the decoded image, enforces the owner-configured request-size limit and Pillow's built-in decompression-bomb protections, and handles the upload in memory.
- The application does not write the uploaded image to disk, object storage, a database or logs.
- CORS and the prediction route allow only exact origins configured through `ALLOWED_ORIGINS`.

The API does not contain trained weights. It returns `503 Model not connected yet` until a checkpoint named `model/best_model.pt` is supplied. No test accuracy or model output is fabricated.

## 1. Train and export a checkpoint

1. Open `../notebooks/NeuroForge_Custom_Xray_Classifier.ipynb` in Google Colab or Kaggle.
2. Read and comply with each dataset's current terms before downloading. The notebook deliberately blocks training until every image has a human-reviewed manifest and source-qualified patient group.
3. Run the notebook top to bottom, including the final held-out test evaluation.
4. Confirm that the checkpoint architecture is `efficientnet_b0`, image size is 224, and class order is exactly `Normal`, `Pneumonia`, `Tuberculosis`, `COVID-19`.
5. Copy `best_model.pt` into `ml-api/model/best_model.pt` only after confirming that your dataset terms permit distributing/serving derivative model weights. Do not publish the checkpoint or deploy it if those terms do not permit it. The training notebook does not generate a fake checkpoint.

## 2. Run locally (Windows PowerShell)

Python 3.11 is the tested container base. Choose the X-ray upload limit before starting the service. The PDF requires a size limit but does not specify its numerical value, so `MAX_UPLOAD_BYTES` is a required owner setting rather than a guessed default. The service refuses to start if it is empty or invalid. Copy `.env.example` to `.env` and supply a positive integer.

```powershell
cd ml-api
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.10.0 torchvision==0.25.0
python -m pip install -r requirements.txt
```

Set `MODEL_PATH` to the checkpoint location and `ALLOWED_ORIGINS` to your exact website origin. Then:

```powershell
$env:ALLOWED_ORIGINS = "http://localhost:3000"
$env:MODEL_PATH = ".\model\best_model.pt"
uvicorn app.main:app --host 127.0.0.1 --port 7860 --workers 1
```

Open `http://127.0.0.1:7860/health`. For local Next.js development, set `API_MODEL_URL=http://localhost:7860` in the website's `.env.local`; HTTP is permitted only for localhost. `API_MODEL_URL` is a base origin, not a `/predict` URL.

Run tests:

```powershell
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

## 3. Docker local test

Place the permitted `best_model.pt` at `model/best_model.pt`, then, from this directory:

```powershell
docker build -t neuroforge-xray-api .
docker run --rm -p 7860:7860 `
  -e ALLOWED_ORIGINS=http://localhost:3000 `
  -e MAX_UPLOAD_BYTES=<OWNER_CHOSEN_POSITIVE_INTEGER> `
  -e PORT=7860 `
  neuroforge-xray-api
```

Check `http://localhost:7860/health`.

## 4. Deploy on Render (Docker)

1. Push the repository to a private GitHub repository if dataset/weight terms require it.
2. In Render, select **New → Web Service**, connect the repository, and select **Docker** as the runtime.
3. Set **Root Directory** to `ml-api`; set **Dockerfile Path** to `Dockerfile` and Docker context to the `ml-api` directory (Render uses the root directory as the build context).
4. Add these environment variables:
   - `ALLOWED_ORIGINS=https://YOUR-VERCEL-DOMAIN`
   - `MAX_UPLOAD_BYTES=<OWNER-CHOSEN-POSITIVE-INTEGER>` — choose this limit for the service; the API will not start while it is blank.
   - `MODEL_PATH=/app/model/best_model.pt`
5. Set the health check path to `/health`.
6. Deploy. The container listens on `0.0.0.0` and uses the host-provided `PORT` environment variable. Test `/health`; it must report `model_loaded: true` before enabling API mode.
7. In Vercel, set `MODEL_MODE=api` and `API_MODEL_URL=https://YOUR-RENDER-SERVICE.onrender.com`, then redeploy the website.

Render's official FastAPI guide shows the Web Service setup, and its web-service docs require binding to `0.0.0.0` and the `PORT` variable. Configure the Dockerfile deployment consistently with those requirements: <https://render.com/docs/deploy-fastapi> and <https://render.com/docs/web-services>.

**Free-tier note:** Render Free web services spin down after 15 minutes without inbound traffic and may take around a minute to wake. Free filesystems are ephemeral. The model checkpoint must be part of the image or downloaded from an appropriately secured model-artifact location at startup; do not write uploaded X-rays to disk. For a responsive public demo, a paid always-on service or other appropriate host may be needed. See <https://render.com/docs/free>.

## 5. Deploy as a Hugging Face Docker Space

Use the separate template in `README_HF_SPACE.md`. Create a Docker Space, copy the contents of this `ml-api` directory into the Space repository root (including `Dockerfile`, `requirements.txt`, `app/`, and the permitted model checkpoint), and include the Space YAML front matter shown in that file. Configure `ALLOWED_ORIGINS` in Space variables and use the Space's HTTPS URL as `API_MODEL_URL` in Vercel. Docker Spaces use `sdk: docker` and `app_port: 7860`: <https://huggingface.co/docs/hub/main/spaces-sdks-docker>.

Free CPU Basic Spaces can sleep after an extended idle period (currently documented as 48 hours). Check the current Space hardware and sleep behaviour before relying on it for a live demo: <https://huggingface.co/docs/hub/spaces-overview>.

## 6. Website API mode

In the Next.js project's `.env.local` (and Vercel environment settings):

```dotenv
MODEL_MODE=api
API_MODEL_URL=https://YOUR-INFERENCE-SERVICE-ORIGIN
```

The API URL must be an HTTPS base origin with no path, query, fragment or credentials. The frontend calls `/health` first; it only enables Analyze when the service reports a loaded model and valid label list. If the URL is missing, unhealthy, or the checkpoint is absent, the website shows **Model not connected yet**, disables Analyze and sends no image.

When connected, the image is sent to the inference server over HTTPS. The NeuroForge API processes it in memory and does not save it. The hosting provider may still process connection metadata and operational logs. Check the provider's policy and configuration; don't upload identifiable patient images.

Set `ALLOWED_ORIGINS` to the exact deployed website origin(s), for example `https://neuroforge.example` (no trailing path, no wildcard). For preview builds, add only the specific preview origins you actually use. CORS is a browser access policy, not authentication: command-line clients can spoof an `Origin` header. The service does not implement its own request-rate policy; configure appropriate host/gateway abuse controls for a public deployment.

## Privacy and limitations

- Image bytes are accumulated in a bounded in-memory request buffer and decoded from `BytesIO`; no upload file is written to disk by the application.
- Do not enable request-body logging, image tracing, crash dumps containing request bodies, or external body-capturing middleware.
- Hosting infrastructure can process network metadata. Review region, logs and retention policies.
- `health` only proves the checkpoint loaded; it does not prove predictive validity.
- A held-out public-dataset test score is not clinical validation and is not the same as doctor-confirmed platform agreement metrics.
- CORS, file validation and a confidence threshold do not make the model safe for clinical use.
