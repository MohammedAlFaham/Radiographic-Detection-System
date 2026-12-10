'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { saveKnowledgeArticle } from '@/app/actions/admin';
import type { AdminArticle } from '@/lib/admin/types';

const categories = ['AI Limitations', 'Disease Combinations', 'Model Information', 'Responsible Use of AI'] as const;
const inputClass = 'mt-1.5 min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring';
function slugify(value: string) { return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

export function AdminKnowledgeForm({ article }: { article?: AdminArticle }) {
  const [title, setTitle] = useState(article?.title ?? '');
  const [slug, setSlug] = useState(article?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(article));
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (article?.id) data.set('id', article.id);
    startTransition(async () => {
      const result = await saveKnowledgeArticle(data);
      setMessage(result.message); setSuccess(result.success);
    });
  }
  return <form onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
    <label className="block text-sm font-medium">Title<input className={inputClass} name="title" value={title} onChange={(event) => { setTitle(event.target.value); if (!slugTouched) setSlug(slugify(event.target.value)); }} maxLength={180} required /></label>
    <label className="block text-sm font-medium">URL slug<input className={inputClass} name="slug" value={slug} onChange={(event) => { setSlugTouched(true); setSlug(event.target.value); }} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={180} required /></label>
    <label className="block text-sm font-medium">Summary<textarea className={`${inputClass} min-h-24`} name="summary" defaultValue={article?.summary ?? ''} maxLength={500} required /></label>
    <label className="block text-sm font-medium">Category<select className={inputClass} name="category" defaultValue={article?.category ?? categories[0]}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
    <label className="block text-sm font-medium">Reading time (minutes)<input className={inputClass} name="readTimeMinutes" type="number" min="1" step="1" defaultValue={article?.read_time_minutes ?? ''} required /></label>
    <label className="block text-sm font-medium">Article body<textarea className={`${inputClass} min-h-80 font-mono`} name="body" defaultValue={article?.body ?? ''} maxLength={30000} required aria-describedby="markdown-help" /></label>
    <p id="markdown-help" className="text-xs text-muted-foreground">Simple Markdown is supported: # headings, - bullet lists, **bold**, *italic* and `code`. Raw HTML is displayed as text.</p>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={article?.published ?? false} className="size-4 accent-primary" /> Publish article</label>
    {message ? <p role="status" className={`text-sm ${success ? 'text-primary' : 'text-destructive'}`}>{message}</p> : null}
    <div className="flex flex-wrap gap-2"><button disabled={pending} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{pending ? 'Saving…' : article ? 'Save changes' : 'Create article'}</button></div>
  </form>;
}
