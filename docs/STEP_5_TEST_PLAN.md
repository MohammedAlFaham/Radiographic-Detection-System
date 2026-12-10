# Step 5 — ML Classifier test plan

## Configuration

The classifier receives `TM_MODEL_URL`, `LOW_CONFIDENCE_THRESHOLD`, `MODEL_MODE` and the editable `MAX_XRAY_IMAGE_MB` value from the server-only central config. Only these non-secret values are passed to browser components.

The PDF requires a size limit but does not specify its numeric value. `MAX_XRAY_IMAGE_MB` is intentionally blank in `.env.example`; choose and configure a positive value before image uploads are enabled. Until then, the upload controls stay disabled.

## Manual checks

1. **No model URL**
   - Set `TM_MODEL_URL=` in `.env.local`.
   - Restart `npm run dev` and open `/` or `/portal/scan`.
   - Expected: “Model not connected yet”, Analyze disabled, and no result panel.

2. **Wrong model URL**
   - Set `TM_MODEL_URL=https://example.com/not-a-teachable-machine-model/`.
   - Restart the server.
   - Expected: model loading fails safely, “Model not connected yet” is visible, Analyze stays disabled, and no result is produced.

3. **Non-image file**
   - Try selecting or dropping a PDF, text document, or other non-image file.
   - Expected: an invalid-file message appears. Analyze remains unavailable until a valid JPG or PNG is selected.

4. **Normal chest X-ray**
   - Restore `TM_MODEL_URL=https://teachablemachine.withgoogle.com/models/AQqUaahRs/`.
   - Use an image that you are authorized to use for this project and check that predictions and all class probability bars are rendered from `metadata.json` labels.
   - Important: the project PDF records that this model previously labelled a normal X-ray as Tuberculosis. Do not expect a clinically correct result or treat this test as validation. Record model behaviour for review by a qualified clinician; never use it for patient decisions.

5. **Low-confidence warning**
   - Temporarily set `LOW_CONFIDENCE_THRESHOLD=0.99` and restart the app.
   - Use a valid image whose model confidence is below that threshold.
   - Expected: the orange low-confidence warning and “Report an issue with this result” link appear.
   - Restore `LOW_CONFIDENCE_THRESHOLD=0.70` afterwards. The threshold is a rough guard, not a validated detector for unsupported diseases.

6. **Privacy and PDF**
   - Open browser Developer Tools → Network while selecting and analyzing an image.
   - Expected: model scripts, metadata, model topology and model weights may be downloaded, but the selected X-ray itself is not sent in a request and is not stored.
   - Download the result PDF and confirm it contains only predicted class, probability per class, date/time and the fixed screening disclaimer.

7. **Admin label warning**
   - Temporarily point `TM_MODEL_URL` at a Teachable Machine image model whose metadata labels differ from the four expected labels.
   - Sign in as an administrator and open `/admin`.
   - Expected: an admin-visible model class configuration warning appears. The classifier continues to display the model's exact metadata labels; it does not rename them.

8. **Portal reuse and callback**
   - Open `/portal/scan` with a registered eligible account.
   - Confirm it uses the same classifier interface and that a prediction creates a scan ID and invokes `onResult` with `scanId`, `predictedClass`, `confidence`, and a label-to-probability object. The doctor review UI is intentionally left for Step 7.

## Safety note

This is a prototype screening aid. Model confidence is not accuracy, and the output is not a diagnosis. Confirm any concern with a qualified doctor and appropriate clinical tests.
