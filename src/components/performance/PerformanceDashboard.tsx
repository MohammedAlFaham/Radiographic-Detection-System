"use client";

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Activity, BarChart3, CalendarClock, ClipboardCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { getModelMetricsAction } from '@/app/actions/performance';
import { PerformanceBarChart } from '@/components/performance/PerformanceBarChart';
import { useLanguage } from '@/components/providers/LanguageProvider';
import { MODEL_CLASSES, type ModelClass, type ModelMetrics, type PerformanceRange } from '@/lib/performance/types';

function formatPercent(value: number | null) {
  return value === null || !Number.isFinite(value) ? 'N/A' : `${(value * 100).toFixed(1)}%`;
}

function formatDate(value: string | null, emptyText: string) {
  if (!value) return emptyText;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? emptyText : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function SampleNote({ count }: { count: number }) {
  const { t } = useLanguage();
  return <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t('performance.sampleCount').replace('{count}', String(count))}</p>;
}

function MetricValue({ label, value, sampleSize }: { label: string; value: number | null; sampleSize: number }) {
  return (
    <div className="rounded-xl border border-border bg-surface-subtle p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{formatPercent(value)}</p>
      <SampleNote count={sampleSize} />
    </div>
  );
}

function ClassMetricCard({ className, metric }: { className: ModelClass; metric: ModelMetrics['class_metrics'][ModelClass] }) {
  const { t } = useLanguage();
  const hasEnoughData = metric.status === 'available';
  const recall = hasEnoughData ? metric.recall : null;
  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-foreground">{className}</h3>
        <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">{t('performance.caseCount').replace('{count}', String(metric.sample_size))}</span>
      </div>
      {!hasEnoughData ? (
        <p className="mt-5 rounded-xl border border-border bg-surface-subtle p-3 text-sm font-medium text-muted-foreground">{metric.status}</p>
      ) : (
        <>
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between gap-2 text-sm"><span className="font-medium text-foreground">{t('performance.recallProgress')}</span><span className="font-semibold tabular-nums text-foreground">{formatPercent(recall)}</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${t('performance.recallProgress')}: ${formatPercent(recall)}`}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.max(0, Math.min(100, (recall ?? 0) * 100))}%` }} />
            </div>
            <SampleNote count={metric.sample_size} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <MetricValue label={t('performance.precision')} value={metric.precision} sampleSize={metric.sample_size} />
            <MetricValue label="F1" value={metric.f1} sampleSize={metric.sample_size} />
          </div>
          {metric.precision === null || metric.recall === null || metric.f1 === null ? <p className="mt-3 text-xs text-muted-foreground">{t('performance.naExplanation')}</p> : null}
        </>
      )}
    </article>
  );
}

export function PerformanceDashboard({ initialMetrics, initialRange = 'all' }: { initialMetrics: ModelMetrics; initialRange?: PerformanceRange }) {
  const { t } = useLanguage();
  const [metrics, setMetrics] = useState(initialMetrics);
  const [range, setRange] = useState<PerformanceRange>(initialRange);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const enoughOverallData = metrics.total_reviews >= 30;

  const changeRange = (nextRange: PerformanceRange) => {
    setRange(nextRange);
    setError(null);
    startTransition(async () => {
      const response = await getModelMetricsAction(nextRange);
      if (response.allowed) setMetrics(response.metrics);
      else setError(response.message);
    });
  };

  return (
    <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-semibold text-primary"><Activity className="size-3.5" aria-hidden="true" />{t('performance.eyebrow')}</div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">{t('performance.title')}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t('performance.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-label={t('performance.dateFilter')}>
          {([
            ['7d', t('performance.last7Days')],
            ['30d', t('performance.last30Days')],
            ['all', t('performance.allTime')],
          ] as const).map(([value, label]) => (
            <button key={value} type="button" onClick={() => changeRange(value)} disabled={isPending} aria-pressed={range === value} className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 ${range === value ? 'border-primary bg-secondary text-primary' : 'border-border bg-card text-muted-foreground hover:bg-muted'}`}>{label}</button>
          ))}
          <button type="button" onClick={() => changeRange(range)} disabled={isPending} className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-60" aria-label={t('performance.refresh')} title={t('performance.refresh')}><RefreshCw className={`size-4 ${isPending ? 'animate-spin' : ''}`} /></button>
        </div>
      </header>

      {error ? <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</p> : null}
      {isPending ? <p role="status" className="text-xs text-muted-foreground">{t('common.loading')}…</p> : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={t('performance.summary')}>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft"><div className="flex items-center gap-2 text-sm text-muted-foreground"><ClipboardCheck className="size-4" />{t('performance.totalReviews')}</div><p className="mt-3 text-3xl font-bold tabular-nums text-foreground">{metrics.total_reviews}</p><SampleNote count={metrics.total_reviews} /></div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft"><div className="flex items-center gap-2 text-sm text-muted-foreground"><BarChart3 className="size-4" />{t('performance.overallAccuracy')}</div>{enoughOverallData ? <p className="mt-3 text-3xl font-bold tabular-nums text-foreground">{formatPercent(metrics.overall_accuracy)}</p> : <p className="mt-3 text-sm font-semibold text-muted-foreground">{metrics.overall_status}</p>}<SampleNote count={metrics.overall_accuracy_sample_size} /></div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft"><div className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock className="size-4" />{t('performance.latestReview')}</div><p className="mt-3 text-base font-semibold text-foreground">{formatDate(metrics.latest_review_at, t('performance.noReviews'))}</p><p className="mt-2 text-[11px] text-muted-foreground">{t('performance.latestReviewNote')}</p></div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft"><div className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldCheck className="size-4" />{t('performance.otherCases')}</div><p className="mt-3 text-3xl font-bold tabular-nums text-foreground">{metrics.cases_marked_other}</p><Link href="/portal/discussions" className="mt-2 inline-flex text-xs font-semibold text-primary underline-offset-4 hover:underline">{t('performance.viewDiscussions')}</Link></div>
      </section>

      <section className="space-y-4" aria-labelledby="class-metrics-title">
        <div><h2 id="class-metrics-title" className="text-xl font-bold text-foreground">{t('performance.perClassTitle')}</h2><p className="mt-1 text-sm text-muted-foreground">{t('performance.perClassDescription')}</p></div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {MODEL_CLASSES.map((className) => <ClassMetricCard key={className} className={className} metric={metrics.class_metrics[className]} />)}
        </div>
      </section>

      {enoughOverallData ? <PerformanceBarChart metrics={metrics} /> : (
        <div className="rounded-2xl border border-border bg-surface-subtle p-6">
          <h2 className="text-lg font-semibold text-foreground">{metrics.overall_status}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t('performance.needMoreData')}</p>
        </div>
      )}

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="text-lg font-semibold text-foreground">{t('performance.macroTitle')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('performance.macroDescription')}</p>
        {metrics.macro_average.status !== 'available' ? <p className="mt-4 rounded-xl bg-surface-subtle p-3 text-sm text-muted-foreground">{metrics.macro_average.status}</p> : (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <MetricValue label={t('performance.precision')} value={metrics.macro_average.precision} sampleSize={metrics.macro_average.sample_size} />
            <MetricValue label={t('performance.recall')} value={metrics.macro_average.recall} sampleSize={metrics.macro_average.sample_size} />
            <MetricValue label="F1" value={metrics.macro_average.f1} sampleSize={metrics.macro_average.sample_size} />
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="text-lg font-semibold text-foreground">{t('performance.reviewsPerClass')}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {MODEL_CLASSES.map((className) => (
            <div key={className} className="rounded-xl bg-surface-subtle p-3"><p className="text-xs text-muted-foreground">{className}</p><p className="mt-1 text-xl font-bold tabular-nums text-foreground">{metrics.reviews_per_confirmed_class[className]}</p></div>
          ))}
        </div>
      </section>

      <p className="rounded-xl border border-border bg-surface-subtle p-4 text-xs leading-6 text-muted-foreground">{t('performance.permanentNote')}</p>

      <details className="group rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <summary className="cursor-pointer list-none text-base font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t('performance.understandingTitle')}</summary>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {([
            ['performance.accuracyTitle', 'performance.accuracyHelp'],
            ['performance.precisionTitle', 'performance.precisionHelp'],
            ['performance.recallTitle', 'performance.recallHelp'],
            ['performance.f1Title', 'performance.f1Help'],
          ] as const).map(([title, description]) => (
            <div key={title} className="rounded-xl bg-surface-subtle p-4"><h3 className="text-sm font-semibold text-foreground">{t(title)}</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{t(description)}</p></div>
          ))}
        </div>
      </details>
    </main>
  );
}
