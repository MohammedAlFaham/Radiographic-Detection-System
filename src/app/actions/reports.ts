'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCurrentAccount } from '@/lib/supabase/account';
import { errorReportContainsPatientData, ERROR_REPORT_TYPES } from '@/lib/reports/validation';
import { PATIENT_DATA_WARNING } from '@/lib/discussions/privacy';
import type { ErrorReportActionState } from '@/lib/reports/action-state';

const reportSchema = z.object({
  errorType: z.enum(ERROR_REPORT_TYPES),
  predicted: z.string().trim().max(160).optional().default(''),
  actual: z.string().trim().max(2000).optional().default(''),
  description: z.string().trim().min(5).max(12000),
});

export async function submitErrorReportAction(
  _previous: ErrorReportActionState,
  formData: FormData,
): Promise<ErrorReportActionState> {
  const parsed = reportSchema.safeParse({
    errorType: String(formData.get('errorType') ?? ''),
    predicted: String(formData.get('predicted') ?? ''),
    actual: String(formData.get('actual') ?? ''),
    description: String(formData.get('description') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Check the report fields and try again.' };
  }

  if (errorReportContainsPatientData(parsed.data)) {
    return { status: 'error', message: PATIENT_DATA_WARNING };
  }

  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended || account.profile.is_admin) {
    return { status: 'error', message: 'An active healthcare professional account is required to submit a report.' };
  }

  const { data, error } = await account.supabase
    .from('error_reports')
    .insert({
      error_type: parsed.data.errorType,
      predicted: parsed.data.predicted || null,
      actual: parsed.data.actual || null,
      description: parsed.data.description,
    })
    .select('reference_number')
    .single();

  if (error) {
    if (/hourly limit reached/i.test(error.message)) {
      return { status: 'error', message: 'You have reached the limit of five AI error reports per hour. Please try again later.' };
    }
    if (/personal or patient-identifying|patient-identifying|patient information/i.test(error.message)) {
      return { status: 'error', message: PATIENT_DATA_WARNING };
    }
    if (/row-level security|permission denied|not allowed/i.test(error.message)) {
      return { status: 'error', message: 'Your account is not permitted to submit this report.' };
    }
    return { status: 'error', message: 'The report could not be submitted. Please try again.' };
  }

  revalidatePath('/portal/report');
  revalidatePath('/portal/my-reports');
  revalidatePath('/admin/reports');
  return {
    status: 'success',
    referenceNumber: data.reference_number,
  };
}
