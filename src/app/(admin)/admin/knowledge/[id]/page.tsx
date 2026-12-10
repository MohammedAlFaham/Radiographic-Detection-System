import { notFound } from 'next/navigation';
import Link from 'next/link';
import { AdminKnowledgeForm } from '@/components/admin/AdminKnowledgeForm';
import { getAdminArticleById } from '@/lib/admin/data';

export default async function EditKnowledgeArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getAdminArticleById(id);
  if (!data.article) notFound();
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-7 sm:px-6"><header><p className="text-xs font-semibold uppercase tracking-wider text-primary">Admin Console · Knowledge Hub</p><h1 className="mt-2 text-3xl font-bold">Edit article</h1></header><AdminKnowledgeForm article={data.article}/><Link href="/admin/knowledge" className="inline-flex text-sm font-semibold text-primary hover:underline">Back to Knowledge Hub</Link></main>;
}
