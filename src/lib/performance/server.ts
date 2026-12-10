import 'server-only';

import { getCurrentAccount } from '@/lib/supabase/account';
import { canViewModelPerformance } from '@/lib/security/role-capabilities';
import { MODEL_CLASSES, type ModelMetrics, type PerformanceLoadResult, type PerformanceRange } from '@/lib/performance/types';

const DENIED_MESSAGE = 'Model performance is available to verified doctors only.';

function startDateForRange(range: PerformanceRange): string | null {
  if (range === 'all') return null;
  const days = range === '7d' ? 7 : 30;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function isMetricPayload(value: unknown): value is ModelMetrics {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const data = value as Record<string, unknown>;
  const isRecord = (candidate: unknown): candidate is Record<string, unknown> =>
    Boolean(candidate && typeof candidate === 'object' && !Array.isArray(candidate));
  const isFiniteNumber = (candidate: unknown): candidate is number =>
    typeof candidate === 'number' && Number.isFinite(candidate);
  const isNullableNumber = (candidate: unknown): candidate is number | null =>
    candidate === null || isFiniteNumber(candidate);

  if (
    !isFiniteNumber(data.total_reviews) ||
    !isFiniteNumber(data.overall_accuracy_sample_size) ||
    !isNullableNumber(data.overall_accuracy) ||
    typeof data.overall_status !== 'string' ||
    !isFiniteNumber(data.cases_marked_other) ||
    !(data.from_date === null || typeof data.from_date === 'string') ||
    !(data.latest_review_at === null || typeof data.latest_review_at === 'string')
  ) return false;

  if (!isRecord(data.class_metrics) || !isRecord(data.reviews_per_confirmed_class) || !isRecord(data.macro_average)) return false;

  for (const className of MODEL_CLASSES) {
    const metric = data.class_metrics[className];
    if (!isRecord(metric)) return false;
    if (
      typeof metric.status !== 'string' ||
      !isFiniteNumber(metric.sample_size) ||
      !isNullableNumber(metric.precision) ||
      !isNullableNumber(metric.recall) ||
      !isNullableNumber(metric.f1) ||
      !isFiniteNumber(data.reviews_per_confirmed_class[className])
    ) return false;
  }

  const macro = data.macro_average;
  return (
    typeof macro.status === 'string' &&
    isNullableNumber(macro.precision) &&
    isNullableNumber(macro.recall) &&
    isNullableNumber(macro.f1) &&
    isFiniteNumber(macro.classes_included) &&
    isFiniteNumber(macro.sample_size)
  );
}

export async function loadModelMetrics(range: PerformanceRange = 'all'): Promise<PerformanceLoadResult> {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended) {
    return { allowed: false, message: DENIED_MESSAGE };
  }

  const canView = canViewModelPerformance({ authenticated: true, emailConfirmed: Boolean(account.user.email_confirmed_at), suspended: account.profile.suspended, isAdmin: account.profile.is_admin, verificationStatus: account.profile.verification_status });
  if (!canView) return { allowed: false, message: DENIED_MESSAGE };

  const fromDate = startDateForRange(range);
  const { data, error } = await account.supabase.rpc('get_model_metrics', { from_date: fromDate });
  if (error || !isMetricPayload(data)) {
    return { allowed: false, message: 'Model performance could not be loaded. Please try again later.' };
  }

  return { allowed: true, metrics: data, range };
}
