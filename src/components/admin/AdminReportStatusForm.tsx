'use client';

import { useState, useTransition } from 'react';
import { updateAdminErrorReportStatus } from '@/app/actions/admin';

const statuses = ['New', 'Under review', 'Confirmed limitation', 'Resolved', 'Added to improvement backlog'] as const;

export function AdminReportStatusForm({ id, current }: { id: string; current: string }) {
  const [status, setStatus] = useState<(typeof statuses)[number]>(statuses.includes(current as (typeof statuses)[number]) ? current as (typeof statuses)[number] : 'New');
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();
  function save() {
    const data = new FormData(); data.set('id', id); data.set('status', status);
    startTransition(async () => {
      const result = await updateAdminErrorReportStatus(data);
      setMessage(result.message);
    });
  }
  return <div className="flex min-w-48 items-center gap-2">
    <select value={status} onChange={(event) => setStatus(event.target.value as (typeof statuses)[number])} className="min-h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-2 text-xs text-foreground">{statuses.map((item) => <option key={item}>{item}</option>)}</select>
    <button type="button" disabled={pending} onClick={save} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{pending ? '…' : 'Save'}</button>
    {message ? <span role="status" className="sr-only">{message}</span> : null}
  </div>;
}
