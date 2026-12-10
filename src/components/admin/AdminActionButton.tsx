'use client';

import { useState, useTransition } from 'react';
import { dismissContentReport, deleteKnowledgeArticle, moderateDiscussionItem, updateAdminUser } from '@/app/actions/admin';

type ActionKind = 'user' | 'moderate' | 'dismiss' | 'deleteArticle';

export function AdminActionButton({
  kind,
  fields,
  label,
  confirmation,
  destructive = false,
}: {
  kind: ActionKind;
  fields: Record<string, string>;
  label: string;
  confirmation?: string;
  destructive?: boolean;
}) {
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();
  function run() {
    if (confirmation && !window.confirm(confirmation)) return;
    const formData = new FormData();
    Object.entries(fields).forEach(([key, value]) => formData.set(key, value));
    startTransition(async () => {
      const result = kind === 'user' ? await updateAdminUser(formData)
        : kind === 'moderate' ? await moderateDiscussionItem(formData)
        : kind === 'dismiss' ? await dismissContentReport(formData)
        : await deleteKnowledgeArticle(formData);
      setMessage(result.message);
    });
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={run} disabled={pending} className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${destructive ? 'border-destructive/40 text-destructive hover:bg-destructive/10' : 'border-border text-foreground hover:bg-muted'}`}>
        {pending ? 'Working…' : label}
      </button>
      {message ? <span role="status" className="max-w-48 text-[11px] text-muted-foreground">{message}</span> : null}
    </span>
  );
}
