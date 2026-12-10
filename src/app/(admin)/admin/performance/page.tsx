import Link from 'next/link';
import { PerformanceDashboard } from '@/components/performance/PerformanceDashboard';
import { AdminReviewCorrectionForm } from '@/components/admin/AdminReviewCorrectionForm';
import { loadModelMetrics } from '@/lib/performance/server';
import { getAdminReviewRecords } from '@/lib/admin/reviews';

const classes = ['all', 'Normal', 'Pneumonia', 'Tuberculosis', 'COVID-19'];
const confirmedOptions = [...classes, 'Other / not supported'];

export default async function AdminPerformancePage({ searchParams }: { searchParams: Promise<{ q?: string; predicted?: string; confirmed?: string }> }) {
  const params = await searchParams;
  const predicted = classes.includes(params.predicted ?? 'all') ? params.predicted ?? 'all' : 'all';
  const confirmed = confirmedOptions.includes(params.confirmed ?? 'all') ? params.confirmed ?? 'all' : 'all';
  const [metrics, reviewData] = await Promise.all([loadModelMetrics('all'), getAdminReviewRecords(params.q ?? '', predicted, confirmed)]);
  if (!metrics.allowed) return <main className="mx-auto max-w-3xl px-5 py-16"><p role="alert" className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Access denied</p></main>;
  return <div className="mx-auto max-w-7xl space-y-8 px-4 py-7 sm:px-6">
    <PerformanceDashboard initialMetrics={metrics.metrics} initialRange={metrics.range}/>
    <section className="space-y-5 border-t border-border pt-7">
      <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-2xl font-bold">Doctor-confirmed review records</h2><p className="mt-2 text-sm text-muted-foreground">Individual review records are visible only to administrators. No patient information is stored here.</p></div><Link href="/api/admin/exports/reviews" className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted">Export CSV</Link></header>
      <form method="get" className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-[1fr_200px_230px_auto]"><input name="q" defaultValue={params.q} placeholder="Search scan ID" className="min-h-11 rounded-xl border border-input bg-background px-3 text-sm"/><select name="predicted" defaultValue={predicted} className="rounded-xl border border-input bg-background px-3 text-sm">{classes.map((x) => <option key={x}>{x}</option>)}</select><select name="confirmed" defaultValue={confirmed} className="rounded-xl border border-input bg-background px-3 text-sm">{confirmedOptions.map((x) => <option key={x}>{x}</option>)}</select><button className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Filter</button></form>
      {reviewData.error ? <p role="alert" className="text-sm text-destructive">{reviewData.error}</p> : reviewData.reviews.length ? <div className="space-y-3">{reviewData.reviews.map((review) => <article key={review.scan_id} className="rounded-2xl border border-border bg-card p-4"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6"><div><p className="text-xs text-muted-foreground">Scan ID</p><p className="break-all font-mono text-xs font-semibold">{review.scan_id}</p></div><div><p className="text-xs text-muted-foreground">Predicted</p><p className="text-sm font-medium">{review.predicted_class}</p></div><div><p className="text-xs text-muted-foreground">Confirmed</p><p className="text-sm font-medium">{review.confirmed_class}</p></div><div><p className="text-xs text-muted-foreground">Confidence</p><p className="text-sm tabular-nums">{(Number(review.model_confidence) * 100).toFixed(2)}%</p></div><div><p className="text-xs text-muted-foreground">Doctor</p><p className="text-sm">{review.doctor_name}</p></div><div><p className="text-xs text-muted-foreground">Date</p><p className="text-sm">{new Date(review.created_at).toLocaleString()}</p></div></div><details className="mt-4 border-t border-border pt-3"><summary className="cursor-pointer text-xs font-semibold text-primary">Correct this record</summary><AdminReviewCorrectionForm review={{ scan_id: review.scan_id, predicted_class: review.predicted_class, confirmed_class: review.confirmed_class, model_confidence: Number(review.model_confidence) }}/></details></article>)}</div> : <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">No data yet</p>}
    </section>
  </div>;
}
