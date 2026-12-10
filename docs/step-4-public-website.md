# NeuroForge Step 4 — Public Website

## Implemented

- Sticky public navbar with required anchors, language dropdown, theme toggle and login/register or portal action.
- Hero with screening-aid copy, chest X-ray SVG illustration and scan-line effect. The connected-network background is deferred to Step 10.
- Six-step How It Works sequence and four model-class cards.
- Configurable Demo Video player for YouTube, Vimeo and direct MP4 URLs; empty value shows “Demo video coming soon”.
- Three clickable simulated Interface Walkthrough states, explicitly labelled simulated and without confidence percentages or other result numbers.
- Named `ModelClassifier` placeholder displaying “Model not connected yet”.
- Supported Diseases and Limitations section.
- Seven-question FAQ with privacy wording switched by `MODEL_MODE`.
- Medical disclaimer, compact About Us section with four PDF-listed team members and photo placeholders, portal teaser cards and shared footer.
- English and Hindi homepage translations; translated section headings and principal buttons in the remaining 21 language dictionaries.
- Theme-token styling throughout the new homepage components and reduced-motion handling for the scan line.

## Source consistency note

The suggested Hero subtitle in PDF section 5 uses “Detects...”. PDF section 10 prohibits definitive detection claims and requires cautious terms such as “screening aid” and “flag”. The implementation keeps the specified headline but uses cautious screening wording in the subtitle.

## Local test checklist

1. Run `npm install` and `npm run dev`; open `http://localhost:3000`.
2. Confirm every homepage section appears in the required order and the footer follows the two teaser cards.
3. Switch between light and dark themes; ensure cards, alerts, text, icons and illustration remain readable.
4. Change to Hindi, then to at least one RTL language (Urdu, Kashmiri or Sindhi); verify headings, layout direction and dropdown selection.
5. Select each of the three simulated walkthrough tabs. Confirm each remains labelled simulated and contains no probabilities or fabricated metrics.
6. With an empty `DEMO_VIDEO_URL`, confirm the “Demo video coming soon” placeholder. Then test one YouTube, Vimeo and direct MP4 link.
7. Confirm the classifier says “Model not connected yet” and no result is generated.
8. Check mobile widths, keyboard focus and `prefers-reduced-motion`.

## Not implemented in Step 4

- Teachable Machine / TensorFlow.js classifier and real predictions (Step 5).
- Animated BRAIN → LUNGS → HEART network background (Step 10).
- Functional discussions, reporting and performance features in the Doctors' Portal (Steps 6–9).
