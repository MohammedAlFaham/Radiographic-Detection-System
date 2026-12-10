export const MODEL_CLASSES = ['Normal', 'Pneumonia', 'Tuberculosis', 'COVID-19'] as const;
export type ModelClass = (typeof MODEL_CLASSES)[number];
export type MetricStatus = 'available' | 'Insufficient data' | string;

export type ClassMetric = {
  status: MetricStatus;
  sample_size: number;
  precision: number | null;
  recall: number | null;
  f1: number | null;
};

export type MacroMetric = {
  status: MetricStatus;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  classes_included: number;
  sample_size: number;
};

export type ModelMetrics = {
  from_date: string | null;
  total_reviews: number;
  latest_review_at: string | null;
  overall_accuracy: number | null;
  overall_accuracy_sample_size: number;
  overall_status: string;
  cases_marked_other: number;
  reviews_per_confirmed_class: Record<ModelClass, number>;
  class_metrics: Record<ModelClass, ClassMetric>;
  macro_average: MacroMetric;
};

export type PerformanceRange = '7d' | '30d' | 'all';

export type PerformanceLoadResult =
  | { allowed: true; metrics: ModelMetrics; range: PerformanceRange }
  | { allowed: false; message: string };
