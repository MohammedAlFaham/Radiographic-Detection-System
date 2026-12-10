# Step 12 implementation notes

## Delivered

- `notebooks/NeuroForge_Custom_Xray_Classifier.ipynb`: reproducible PyTorch EfficientNet-B0 research notebook for the four NeuroForge labels. It includes dataset source and access notes, human-reviewed data cleaning, exact hash duplicate checks, class/source diagnostics, a patient-group train/validation/test split before training, train-only augmentation, weighted sampling and class-weighted loss, validation-driven early stopping, best-checkpoint export, and one held-out test evaluation.
- `ml-api/`: FastAPI app, bounded in-memory multipart parsing, JPEG/PNG decode checks, CORS exact-origin configuration, health route, prediction route, CPU Dockerfile and tests.
- API website mode: `MODEL_MODE=api` plus `API_MODEL_URL`, health check before enabling Analyze, response validation, same result screen and a privacy statement that differs correctly from browser-only Teachable Machine mode.
- `docs/STEP_12_REPORTING_GUIDE.md`: explicit separation of offline test metrics from doctor-confirmed website metrics.

## Important limitations

- No dataset was downloaded, no training job was run and no trained model weights are included. Therefore no test metric is claimed and API `/health` stays `model_loaded: false` until a valid checkpoint is supplied.
- Public dataset terms differ. Verify each source's current conditions before training, sharing, or deploying derived model weights.
- The notebook's automatic image checks only flag candidates. A person must review every retained image for screenshots, burned-in text and arrows/markers.
- Source-qualified patient IDs cannot detect cross-dataset identity matches unless the user can identify and link them.
- The API processes uploaded image bytes in memory and does not write them to disk. Hosting providers may still process request metadata. Do not upload identifiable patient images.
- The service does not impose an additional request-rate policy because the PDF does not specify one. Configure host-level abuse controls before public exposure.
- CORS is not authentication. It restricts browser access but does not stop direct HTTP clients from spoofing an Origin header.

## Local verification

From `ml-api/`:

```powershell
py -3.11 -m pip install -r requirements-dev.txt
py -3.11 -m pytest -q
```

The API tests use a deterministic dummy model and synthetic PNG bytes. They validate service mechanics only; they do not evaluate the trained model.

Notebook code cells were syntax-checked after excluding the IPython `%pip` line. To reproduce the model experiment, run the notebook in Colab/Kaggle with the datasets you are permitted to use and complete the manifest review first.
