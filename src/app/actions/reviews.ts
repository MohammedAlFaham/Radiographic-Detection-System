'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCurrentAccount } from '@/lib/supabase/account';
import { canSubmitDoctorReview } from '@/lib/security/role-capabilities';

const supportedClasses = ['Normal', 'Pneumonia', 'Tuberculosis', 'COVID-19'] as const;
const confirmedClasses = [...supportedClasses, 'Other / not supported'] as const;

const doctorReviewSchema = z.object({
  scanId: z.string().trim().min(8).max(100).regex(/^[A-Za-z0-9-]+$/),
  predictedClass: z.enum(supportedClasses),
  confidence: z.number().finite().min(0).max(1),
  confirmedClass: z.enum(confirmedClasses),
});

export type DoctorReviewActionResult =
  | { success: true }
  | { success: false; error: string };

/**
 * Insert-only doctor review. The caller's Supabase session is used so RLS
 * enforces doctor_id = auth.uid() and the verified-doctor check. No image,
 * patient data, probability map, email, or other profile field is accepted.
 */
export async function submitDoctorReview(input: unknown): Promise<DoctorReviewActionResult> {
  const parsed = doctorReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'The review details are invalid. Please analyze the X-ray again.' };
  }

  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended) {
    return { success: false, error: 'An active, confirmed account is required.' };
  }
  if (!canSubmitDoctorReview({ authenticated: true, emailConfirmed: Boolean(account.user.email_confirmed_at), suspended: account.profile.suspended, isAdmin: account.profile.is_admin, verificationStatus: account.profile.verification_status })) {
    return { success: false, error: 'Only verified doctors can submit counted reviews.' };
  }

  // Do not request a returned row: individual scan-review SELECT access is
  // intentionally restricted to admins by RLS. The insert response is enough
  // to confirm that the review was accepted.
  const { error } = await account.supabase
    .from('scan_reviews')
    .insert({
      scan_id: parsed.data.scanId,
      predicted_class: parsed.data.predictedClass,
      model_confidence: parsed.data.confidence,
      confirmed_class: parsed.data.confirmedClass,
      // doctor_id is deliberately omitted: the database default is auth.uid().
    });

  if (error) {
    if (error.code === '23505' || /duplicate key|unique constraint/i.test(error.message)) {
      return { success: false, error: 'A review has already been submitted for this scan. Reviews cannot be edited.' };
    }
    if (error.code === '42501' || /row-level security|permission denied|not allowed/i.test(error.message)) {
      return { success: false, error: 'Only verified doctors can submit counted reviews.' };
    }
    return { success: false, error: 'The review could not be saved. Please try again.' };
  }

  revalidatePath('/portal/performance');
  revalidatePath('/admin/performance');
  return { success: true };
}
