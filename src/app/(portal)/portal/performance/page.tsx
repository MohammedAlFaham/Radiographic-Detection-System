import { PerformanceDashboard } from '@/components/performance/PerformanceDashboard';
import { loadModelMetrics } from '@/lib/performance/server';

export default async function Page() {
  const result = await loadModelMetrics('all');
  if (!result.allowed) {
    return <main className="mx-auto max-w-3xl px-5 py-16"><p role="alert" className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">{result.message}</p></main>;
  }
  return <PerformanceDashboard initialMetrics={result.metrics} initialRange={result.range} />;
}
