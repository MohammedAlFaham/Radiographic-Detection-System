import Link from 'next/link';
import { ModelConfigurationWarning } from '@/components/classifier/ModelConfigurationWarning';
import { AdminOverviewCharts } from '@/components/admin/AdminOverviewCharts';
import { projectConfig } from '@/config/project';
import { getAdminOverview } from '@/lib/admin/overview';

const cards = [
  ['Registered users', 'registeredUsers'], ['Verified users', 'verifiedUsers'],
  ['Discussions', 'discussions'], ['Comments', 'comments'],
  ['Error reports', 'errorReports'], ['Pending reports', 'pendingReports'],
  ['Content reports awaiting review', 'contentReports'], ['Doctor reviews', 'doctorReviews'],
] as const;

export default async function AdminOverviewPage() {
  const data = await getAdminOverview();
  return <main className="mx-auto max-w-7xl space-y-7 px-4 py-7 sm:px-6">
    <header><p className="text-xs font-semibold uppercase tracking-wider text-primary">Admin Console</p><h1 className="mt-2 text-3xl font-bold">Overview</h1><p className="mt-2 text-sm text-muted-foreground">Live platform activity from the database. No sample data is displayed.</p></header>
    <ModelConfigurationWarning modelUrl={projectConfig.classifier.modelUrl} apiUrl={projectConfig.classifier.apiUrl} mode={projectConfig.classifier.mode} />
    {data.error ? <p role="alert" className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive">{data.error}</p> : null}
    {data.counts ? <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Platform counts">
      {cards.map(([label, key]) => <div key={key} className="rounded-2xl border border-border bg-card p-5 shadow-soft"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-3 text-3xl font-bold tabular-nums">{data.counts?.[key] ?? 0}</p></div>)}
    </section> : <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">No data yet</p>}
    <AdminOverviewCharts reports={data.reportsByType} discussions={data.discussionsByMonth} />
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Most-confirmed combination tags</h2><p className="mt-1 text-sm text-muted-foreground">Calculated from real discussion confirmations.</p></div><Link href="/admin/blind-spots" className="text-sm font-semibold text-primary hover:underline">View blind spots</Link></div>
      {data.topCombinationTags.length ? <div className="mt-4 divide-y divide-border">{data.topCombinationTags.map((item) => <div key={item.tag} className="flex items-center justify-between gap-3 py-3 text-sm"><span>{item.tag}</span><strong className="tabular-nums">{item.confirmations}</strong></div>)}</div> : <p className="mt-4 text-sm text-muted-foreground">No data yet</p>}
    </section>
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="text-lg font-semibold">Recent admin actions</h2>
      {data.recentActions.length ? <div className="mt-4 space-y-3">{data.recentActions.map((action) => <div key={action.id} className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3 text-sm last:border-0"><div><p className="font-medium">{action.action}</p><p className="mt-1 text-xs text-muted-foreground">{action.target} · {action.actor}</p></div><time className="text-xs text-muted-foreground">{new Date(action.created_at).toLocaleString()}</time></div>)}</div> : <p className="mt-4 text-sm text-muted-foreground">No data yet</p>}
    </section>
  </main>;
}
