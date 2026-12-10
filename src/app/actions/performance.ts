'use server';

import { z } from 'zod';
import { loadModelMetrics } from '@/lib/performance/server';
import type { PerformanceLoadResult, PerformanceRange } from '@/lib/performance/types';

const rangeSchema = z.enum(['7d', '30d', 'all']);

export async function getModelMetricsAction(input: unknown): Promise<PerformanceLoadResult> {
  const parsed = rangeSchema.safeParse(input);
  if (!parsed.success) return { allowed: false, message: 'Choose a valid date range.' };
  return loadModelMetrics(parsed.data as PerformanceRange);
}
