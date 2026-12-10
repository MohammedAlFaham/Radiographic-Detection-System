export type ErrorReportActionState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'success'; referenceNumber: string };

export const initialErrorReportActionState: ErrorReportActionState = { status: 'idle' };
