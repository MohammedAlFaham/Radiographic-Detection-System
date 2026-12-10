import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPortalArticleBySlug } from '@/lib/admin/data';
import { SafeMarkdown } from '@/lib/knowledge/markdown';

export default async function PortalKnowledgeArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPortalArticleBySlug(slug);
  if (!data.article) notFound();
  const article = data.article;
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-7 sm:px-6"><Link href="/portal/knowledge" className="text-sm font-semibold text-primary hover:underline">← Knowledge Hub</Link><header className="rounded-2xl border border-border bg-card p-6 shadow-soft"><span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold">{article.category}</span><h1 className="mt-4 text-3xl font-bold">{article.title}</h1><p className="mt-3 text-base leading-7 text-muted-foreground">{article.summary}</p><p className="mt-4 text-xs text-muted-foreground">{article.read_time_minutes} min read · Updated {new Date(article.updated_at).toLocaleDateString()}</p></header><article className="rounded-2xl border border-border bg-card p-6 shadow-soft"><SafeMarkdown source={article.body}/></article><p className="rounded-xl border border-border bg-surface-subtle p-4 text-xs leading-6 text-muted-foreground">Educational information only. User discussions are not medical guidelines.</p></main>;
}
