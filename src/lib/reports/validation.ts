import { containsLikelyPatientData } from '../discussions/privacy.ts';

export type ErrorReportTextFields = {
  predicted?: string | null;
  actual?: string | null;
  description?: string | null;
};

/** Shared by the browser and server action; PostgreSQL applies a further trigger check. */
export function errorReportContainsPatientData(fields: ErrorReportTextFields): boolean {
  return [fields.predicted, fields.actual, fields.description]
    .some((value) => Boolean(value && containsLikelyPatientData(value)));
}

export const ERROR_REPORT_TYPES = [
  'Unsupported disease',
  'Incorrect prediction',
  'Unexpected system error',
  'Suggestion',
] as const;

export type ErrorReportType = (typeof ERROR_REPORT_TYPES)[number];
export type ErrorReportStatus =
  | 'New'
  | 'Under review'
  | 'Confirmed limitation'
  | 'Resolved'
  | 'Added to improvement backlog';
