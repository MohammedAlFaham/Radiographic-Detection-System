import Link from 'next/link';
import { getPortalArticles } from '@/lib/admin/data';

const categories = ['all', 'AI Limitations', 'Disease Combinations', 'Model Information', 'Responsible Use of AI'];

export default async function PortalKnowledgePage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const params = await searchParams;
  const category = categories.includes(params.category ?? 'all') ? params.category ?? 'all' : 'all';
  const data = await getPortalArticles(params.q ?? '', category);
  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-6"><header><p className="text-xs font-semibold uppercase tracking-wider text-primary">Doctors' Portal</p><h1 className="mt-2 text-3xl font-bold">Knowledge Hub</h1><p className="mt-2 text-sm text-muted-foreground">Search educational articles about model limitations, disease combinations and responsible AI use.</p></header>
    <form method="get" className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_260px_auto]"><input name="q" defaultValue={params.q} placeholder="Search articles" className="min-h-11 rounded-xl border border-input bg-background px-3 text-sm"/><select name="category" defaultValue={category} className="rounded-xl border border-input bg-background px-3 text-sm">{categories.map((item) => <option key={item} value={item}>{item === 'all' ? 'All categories' : item}</option>)}</select><button className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Search</button></form>
    {data.error ? <p role="alert" className="text-sm text-destructive">{data.error}</p> : null}
    {data.articles.length ? <div className="grid gap-4 md:grid-cols-2">{data.articles.map((article) => <article key={article.id} className="rounded-2xl border border-border bg-card p-5 shadow-soft"><span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold">{article.category}</span><h2 className="mt-3 text-lg font-semibold">{article.title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{article.summary}</p><div className="mt-4 flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{article.read_time_minutes} min read</span><Link href={`/portal/knowledge/${article.slug}`} className="text-sm font-semibold text-primary hover:underline">Read article</Link></div></article>)}</div> : <p className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">No articles published yet.</p>}
    <p className="rounded-xl border border-border bg-surface-subtle p-4 text-xs leading-6 text-muted-foreground">Educational information only. User discussions are not medical guidelines.</p>
  </main>;
}
