import Link from 'next/link';
import { AdminKnowledgeForm } from '@/components/admin/AdminKnowledgeForm';

export default function NewKnowledgeArticlePage() {
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-7 sm:px-6"><header><p className="text-xs font-semibold uppercase tracking-wider text-primary">Admin Console · Knowledge Hub</p><h1 className="mt-2 text-3xl font-bold">Add article</h1><p className="mt-2 text-sm text-muted-foreground">Write educational content for healthcare professionals.</p></header><AdminKnowledgeForm/><Link href="/admin/knowledge" className="inline-flex text-sm font-semibold text-primary hover:underline">Back to Knowledge Hub</Link></main>;
}
