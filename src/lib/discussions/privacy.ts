/**
 * Conservative client/server screen for likely patient-identifying details.
 * It is a warning/blocking heuristic, not a guarantee that all personal data
 * will be detected. The database trigger applies a separate server-side check.
 */
const patterns = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /\bpatient\s+name\s+is\b/i,
  /\bname\s+of\s+(?:the\s+)?patient\b/i,
  /\bhospital\s+record\s+number\b/i,
  /\b(?:patient|mrn|medical)\s*(?:id|number|no\.?|#)\s*[:#-]?\s*[A-Z0-9-]{5,}\b/i,
  /\b\d{8,}\b/,
  /\+?(?:\d[\s().-]*){10,15}/,
];

export function containsLikelyPatientData(value: string): boolean {
  const normalized = value.normalize('NFKC');
  return patterns.some((pattern) => pattern.test(normalized));
}

export const PATIENT_DATA_WARNING =
  'This text may contain patient-identifying information. Remove phone numbers, email addresses, long ID-like numbers and patient names before submitting.';
