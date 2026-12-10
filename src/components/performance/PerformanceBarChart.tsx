"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ModelMetrics } from '@/lib/performance/types';
import { MODEL_CLASSES } from '@/lib/performance/types';
import { useLanguage } from '@/components/providers/LanguageProvider';

function percent(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : 'N/A';
}

type ChartPoint = {
  className: string;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  sampleSize: number;
};

function PerformanceTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ dataKey?: string; value?: number | null; payload?: ChartPoint }>; label?: string }) {
  const { t } = useLanguage();
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  return (
    <div className="min-w-48 rounded-xl border border-border bg-card p-3 text-xs text-foreground shadow-soft">
      <p className="mb-2 font-semibold">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="flex items-center justify-between gap-5 py-0.5">
          <span className="text-muted-foreground">{entry.dataKey === 'f1' ? 'F1' : t(`performance.${entry.dataKey ?? ''}`)}</span>
          <span className="font-semibold tabular-nums">{percent(entry.value)}</span>
        </p>
      ))}
      <p className="mt-2 border-t border-border pt-2 text-muted-foreground">{t('performance.basedOn').replace('{count}', String(point?.sampleSize ?? 0))}</p>
    </div>
  );
}

export function PerformanceBarChart({ metrics }: { metrics: ModelMetrics }) {
  const { t } = useLanguage();
  const data: ChartPoint[] = MODEL_CLASSES.map((className) => {
    const item = metrics.class_metrics[className];
    return {
      className,
      precision: item?.precision ?? null,
      recall: item?.recall ?? null,
      f1: item?.f1 ?? null,
      sampleSize: item?.sample_size ?? 0,
    };
  });

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft" aria-labelledby="performance-chart-title">
      <div className="mb-4">
        <h3 id="performance-chart-title" className="text-base font-semibold text-foreground">{t('performance.chartTitle')}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{t('performance.chartDescription')}</p>
      </div>
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="className" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
            <YAxis domain={[0, 1]} tickFormatter={(value: number) => `${Math.round(value * 100)}%`} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} width={48} />
            <Tooltip content={<PerformanceTooltip />} cursor={{ fill: 'var(--muted)' }} />
            <Bar dataKey="precision" name={t('performance.precision')} fill="var(--chart-1)" radius={[5, 5, 0, 0]} maxBarSize={30} />
            <Bar dataKey="recall" name={t('performance.recall')} fill="var(--chart-2)" radius={[5, 5, 0, 0]} maxBarSize={30} />
            <Bar dataKey="f1" name="F1" fill="var(--chart-3)" radius={[5, 5, 0, 0]} maxBarSize={30} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-2"><i className="size-2.5 rounded-sm bg-[var(--chart-1)]" />{t('performance.precision')}</span>
        <span className="flex items-center gap-2"><i className="size-2.5 rounded-sm bg-[var(--chart-2)]" />{t('performance.recall')}</span>
        <span className="flex items-center gap-2"><i className="size-2.5 rounded-sm bg-[var(--chart-3)]" />F1</span>
      </div>
    </section>
  );
}
