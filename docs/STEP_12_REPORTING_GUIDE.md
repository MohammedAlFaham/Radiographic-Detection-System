# Step 12 — Reporting custom-model results correctly

> This is an educational research experiment. It is not a medical device, diagnosis, clinical validation, or evidence that the model is safe for patient care.

## Keep the two result sources separate

The project has two distinct measurement systems. They must appear in separate report sections and must not be merged into one table or described with the same label.

### A. Offline held-out test-set results (custom model)

These are produced once by `notebooks/NeuroForge_Custom_Xray_Classifier.ipynb`, from the test partition held out before model training. The section title in the report should be:

**Held-out test-set results (offline research experiment)**

Include:

- dataset names, versions, download dates and licence/access terms;
- the number of reviewed images and patient groups per class and source;
- the image cleaning and exclusion process;
- the source-qualified patient-group split procedure and random seed;
- confirmation that no known patient group or exact image hash occurs in more than one split;
- model architecture, pretrained weights, image size, preprocessing, augmentation, class balancing, class-weighted loss, early-stopping rule, and selected epoch;
- test image count and patient-group count;
- overall test accuracy;
- one row per class with precision, recall, F1 and support;
- macro precision, macro recall and macro F1;
- confidence intervals if calculated with a suitable patient-group-aware method;
- source-confounding and dataset/population limitations.

Copy values from `training_output/test_set_results.json` and `training_output/test_set_metrics.csv`. Do not enter expected or example numbers. The notebook writes real values only after the user has completed training and the held-out evaluation.

Suggested table (replace every bracketed item with actual notebook output):

| Class | Precision | Recall | F1 | Test support |
|---|---:|---:|---:|---:|
| Normal | [actual] | [actual] | [actual] | [actual] |
| Pneumonia | [actual] | [actual] | [actual] | [actual] |
| Tuberculosis | [actual] | [actual] | [actual] | [actual] |
| COVID-19 | [actual] | [actual] | [actual] | [actual] |
| Macro average | [actual] | [actual] | [actual] | — |

Also report overall accuracy separately: **Held-out test-set accuracy: [actual value] on [actual number] test images from [actual number] patient groups.**

### B. Doctor-confirmed website metrics (platform review data)

These are produced by the website's `get_model_metrics(from_date)` database function from real reviews submitted by verified doctors on the platform. They are displayed only to verified doctors and admins, with the built-in minimum-sample rules.

Use a separate report heading:

**Doctor-confirmed platform review metrics (website data)**

Record the date filter and extraction date. Explain that the numbers measure agreement between the deployed model's predictions and a reviewing doctor's confirmation for the cases reviewed on the platform. They are not the notebook test set and may reflect different image sources, case selection and reviewer behaviour.

Do not copy website numbers into the notebook test table. Do not copy notebook test numbers into the website Model Performance page. Do not call either source a clinical validation.

## Suggested wording for the research report

> **Held-out test-set results (offline research experiment).** The custom EfficientNet-B0 model was evaluated on a patient-group-separated held-out test partition that was not used for training, checkpoint selection or hyperparameter tuning. The reported accuracy, precision, recall and F1 values are estimates for this dataset mixture and split only. They do not establish clinical validity or performance on a new hospital population. The sources differ in age groups, institutions, image acquisition and label definitions; therefore source/disease confounding and domain shift remain important limitations.
>
> **Doctor-confirmed platform review metrics (separate website measure).** NeuroForge's Model Performance page calculates agreement between model predictions and verified doctors' case confirmations from platform reviews. These live database metrics are separate from the offline test-set evaluation above and must not be interpreted as the same sample or study.

## Important interpretation cautions

- Do not tune the model or select a checkpoint using the held-out test set. The notebook selects the checkpoint using validation macro-F1.
- Do not call the NLM TB-consistent cases independently confirmed active TB without a supporting diagnostic reference.
- Kermany is a paediatric CXR cohort; note that population mismatch when combining it with other datasets.
- The COVID-19 Radiography Database combines material from multiple sources; source signatures may correlate with class labels.
- A patient-group split does not remove institution/source confounding. A separate source-held-out or external hospital evaluation is a different experiment and needs permission/approval and compatible labels.
- If the same patient appears in multiple public sources, source-specific IDs may not reveal the overlap. Link known cross-source identities into one group and disclose unknown overlap.
- Report class support. A high overall accuracy can conceal weak performance for a minority class.
- Never put fabricated scores in the report. Until training finishes, write “Not yet evaluated” rather than inserting illustrative numbers.
