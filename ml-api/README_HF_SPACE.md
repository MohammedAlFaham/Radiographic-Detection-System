---
title: NeuroForge X-ray Screening Model API
emoji: 🩻
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# NeuroForge inference API (research prototype)

This Space hosts the optional FastAPI inference service. It is not a diagnostic tool or a medical device. Do not use it for patient-care decisions or upload identifiable patient images.

## Repository layout

Copy the contents of the `ml-api` directory into the root of this Space repository:

```text
README.md                 # this file, with the YAML header above
Dockerfile
requirements.txt
app/
  __init__.py
  main.py
  inference.py
model/
  best_model.pt           # only if you have rights to distribute/host the trained weights
```

The Space needs a compatible `model/best_model.pt`. The NeuroForge project does not include weights because no real training run was performed. Train with `../notebooks/NeuroForge_Custom_Xray_Classifier.ipynb` and check all dataset-derived model-weight distribution restrictions before uploading. If you cannot confirm permission to host the weights on this Space, do not upload them or make the Space public.

## Variables

In **Space Settings → Variables and secrets**, add:

- `ALLOWED_ORIGINS` = exact HTTPS origin of your deployed website, e.g. `https://YOUR-VERCEL-DOMAIN` (no wildcard, no path)
- `MAX_UPLOAD_BYTES` = your chosen positive byte limit
- `MODEL_PATH` = `/app/model/best_model.pt`
- `PORT` = `7860` (the Dockerfile defaults to this port)

No Hugging Face token is needed by the inference application itself. Do not add dataset credentials to the running service.

After the Space builds, open `/health`. Do not set `MODEL_MODE=api` on the website until `model_loaded` is true and the class labels are exactly the four expected strings.

The application processes the uploaded image in memory and does not write it to disk or logs. Hosting infrastructure may process connection metadata. CORS is not authentication; configure hosting-level abuse controls if the endpoint is publicly exposed.
