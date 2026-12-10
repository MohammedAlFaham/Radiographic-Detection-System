'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { correctDoctorReview } from '@/app/actions/admin';

const predictedClasses = ['Normal', 'Pneumonia', 'Tuberculosis', 'COVID-19'] as const;
const confirmedClasses = [...predictedClasses, 'Other / not supported'] as const;

export function AdminReviewCorrectionForm({ review }: { review: { scan_id: string; predicted_class: string; confirmed_class: string; model_confidence: number } }) {
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm('Correct this doctor-confirmed record? The change will be written to the audit log.')) return;
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await correctDoctorReview(data);
      setMessage(result.message);
    });
  }
  return <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-4">
    <input type="hidden" name="scan_id" value={review.scan_id}/>
    <select name="predicted_class" defaultValue={review.predicted_class} className="rounded-lg border border-input bg-background p-2 text-xs">{predictedClasses.map((item) => <option key={item}>{item}</option>)}</select>
    <select name="confirmed_class" defaultValue={review.confirmed_class} className="rounded-lg border border-input bg-background p-2 text-xs">{confirmedClasses.map((item) => <option key={item}>{item}</option>)}</select>
    <input name="model_confidence" type="number" min="0" max="1" step="0.000001" defaultValue={review.model_confidence} className="rounded-lg border border-input bg-background p-2 text-xs"/>
    <button disabled={pending} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{pending ? 'Saving…' : 'Save correction'}</button>
    {message ? <p role="status" className="text-xs text-muted-foreground sm:col-span-4">{message}</p> : null}
  </form>;
}
