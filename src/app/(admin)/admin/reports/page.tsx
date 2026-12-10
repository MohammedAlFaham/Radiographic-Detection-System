import Link from 'next/link';
import { AdminReportStatusForm } from '@/components/admin/AdminReportStatusForm';
import { AdminReportDetail } from '@/components/admin/AdminReportDetail';
import { getAdminReports } from '@/lib/admin/reports';

const statuses = ['all', 'New', 'Under review', 'Confirmed limitation', 'Resolved', 'Added to improvement backlog'];
const types = ['all', 'Unsupported disease', 'Incorrect prediction', 'Unexpected system error', 'Suggestion'];

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; type?: string }> }) {
  const params = await searchParams;
  const status = statuses.includes(params.status ?? 'all') ? params.status ?? 'all' : 'all';
  const type = types.includes(params.type ?? 'all') ? params.type ?? 'all' : 'all';
  const data = await getAdminReports(params.q ?? '', status, type);
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Admin Console</p><h1 className="mt-2 text-3xl font-bold">Reported Errors</h1><p className="mt-2 text-sm text-muted-foreground">Reports are shown as submitted by users. No AI summaries or automatic categorisation.</p></div><Link href="/api/admin/exports/reports" className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted">Export CSV</Link></header>
    <form className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-[1fr_200px_220px_auto]" method="get"><input name="q" defaultValue={params.q} placeholder="Search report ID or submitted text" className="min-h-11 rounded-xl border border-input bg-background px-3 text-sm"/><select name="status" defaultValue={status} className="rounded-xl border border-input bg-background px-3 text-sm">{statuses.map((item) => <option key={item} value={item}>{item === 'all' ? 'All statuses' : item}</option>)}</select><select name="type" defaultValue={type} className="rounded-xl border border-input bg-background px-3 text-sm">{types.map((item) => <option key={item} value={item}>{item === 'all' ? 'All report types' : item}</option>)}</select><button className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Apply</button></form>
    {data.error ? <p role="alert" className="text-sm text-destructive">{data.error}</p> : null}
    {data.reports.length ? <div className="space-y-3">{data.reports.map((report) => <article key={report.id} className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-soft"><div className="grid gap-2 text-sm sm:grid-cols-2 xl:grid-cols-5"><div><p className="text-xs text-muted-foreground">Report ID</p><p className="font-semibold">{report.reference_number}</p></div><div><p className="text-xs text-muted-foreground">Type</p><p>{report.error_type}</p></div><div><p className="text-xs text-muted-foreground">Predicted vs Actual</p><p>{report.predicted || '—'} → {report.actual || '—'}</p></div><div><p className="text-xs text-muted-foreground">Reporter</p><p>{report.reporter?.full_name ?? 'Deleted user'}{report.reporter ? ` · ${report.reporter.role}` : ''}</p></div><div><p className="text-xs text-muted-foreground">Date</p><p>{new Date(report.created_at).toLocaleString()}</p></div></div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"><span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold">{report.status}</span><AdminReportStatusForm id={report.id} current={report.status}/></div><AdminReportDetail report={report}/></article>)}</div> : <p className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">No data yet</p>}
  </main>;
}
