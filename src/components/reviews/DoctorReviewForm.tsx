"use client";

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { CheckCircle2, ClipboardCheck, LoaderCircle, MessageSquareText } from 'lucide-react';
import { submitDoctorReview } from '@/app/actions/reviews';
import type { ModelClassifierResult } from '@/components/home/ModelClassifier';
import { useLanguage } from '@/components/providers/LanguageProvider';

const CONFIRMED_CLASSES = [
  'Normal',
  'Pneumonia',
  'Tuberculosis',
  'COVID-19',
  'Other / not supported',
] as const;

function isSupportedPrediction(value: string) {
  return CONFIRMED_CLASSES.slice(0, 4).some((item) => item === value);
}

export function DoctorReviewForm({ result }: { result: ModelClassifierResult }) {
  const { t } = useLanguage();
  const [confirmedClass, setConfirmedClass] = useState<string>(
    isSupportedPrediction(result.predictedClass) ? result.predictedClass : 'Other / not supported',
  );
  const [message, setMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();
  const canSubmit = isSupportedPrediction(result.predictedClass);

  const submit = () => {
    setMessage(null);
    startTransition(async () => {
      const response = await submitDoctorReview({
        scanId: result.scanId,
        predictedClass: result.predictedClass,
        confidence: result.confidence,
        confirmedClass,
      });
      if (response.success) {
        setSubmitted(true);
        setMessage(t('review.success'));
      } else {
        setMessage(response.error);
      }
    });
  };

  return (
    <section className="mt-6 rounded-3xl border border-primary/20 bg-card p-5 shadow-soft sm:p-7" aria-labelledby="doctor-review-title">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><ClipboardCheck className="size-5" aria-hidden="true" /></span>
        <div>
          <h3 id="doctor-review-title" className="text-xl font-bold text-foreground">{t('review.title')}</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{t('review.subtitle')}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface-subtle p-3">
          <p className="text-xs text-muted-foreground">{t('review.scanId')}</p>
          <p className="mt-1 break-all font-mono text-xs text-foreground">{result.scanId}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface-subtle p-3">
          <p className="text-xs text-muted-foreground">{t('review.predictedClass')}</p>
          <p className="mt-1 font-semibold text-foreground">{result.predictedClass}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface-subtle p-3">
          <p className="text-xs text-muted-foreground">{t('review.modelConfidence')}</p>
          <p className="mt-1 font-semibold tabular-nums text-foreground">{(result.confidence * 100).toFixed(1)}%</p>
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor={`confirmed-class-${result.scanId}`} className="mb-2 block text-sm font-semibold text-foreground">{t('review.confirmedDiagnosis')}</label>
        <select
          id={`confirmed-class-${result.scanId}`}
          value={confirmedClass}
          onChange={(event) => setConfirmedClass(event.target.value)}
          disabled={submitted || isPending}
          className="min-h-12 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {CONFIRMED_CLASSES.map((label) => <option key={label} value={label}>{label}</option>)}
        </select>
      </div>

      <p className="mt-3 text-xs leading-5 text-muted-foreground">{t('review.privacy')}</p>
      {!canSubmit ? <p role="alert" className="mt-3 rounded-xl border border-warning-foreground/30 bg-warning-surface p-3 text-sm text-warning-foreground">{t('review.unsupportedPrediction')}</p> : null}

      {confirmedClass === 'Other / not supported' ? (
        <Link href="/portal/discussions" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <MessageSquareText className="size-4" aria-hidden="true" />{t('review.reportInDiscussions')}
        </Link>
      ) : null}

      {message ? (
        <p role={submitted ? 'status' : 'alert'} className={`mt-4 flex items-start gap-2 rounded-xl p-3 text-sm ${submitted ? 'border border-primary/20 bg-secondary text-foreground' : 'border border-destructive/30 bg-destructive/5 text-destructive'}`}>
          {submitted ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : null}{message}
        </p>
      ) : null}

      {!submitted ? (
        <button type="button" onClick={submit} disabled={!canSubmit || isPending} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-[transform,opacity] duration-200 hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto">
          {isPending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <ClipboardCheck className="size-4" aria-hidden="true" />}
          {isPending ? t('review.submitting') : t('review.submit')}
        </button>
      ) : null}
    </section>
  );
}
