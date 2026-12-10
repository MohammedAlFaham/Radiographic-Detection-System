"use client";

import { useActionState, useState, type FormEvent } from 'react';
import { CheckCircle2, FileWarning, Send } from 'lucide-react';
import { submitErrorReportAction } from '@/app/actions/reports';
import { initialErrorReportActionState } from '@/lib/reports/action-state';
import { errorReportContainsPatientData } from '@/lib/reports/validation';
import { useLanguage } from '@/components/providers/LanguageProvider';

export function ReportForm({
  reporterName,
  reporterRole,
}: {
  reporterName: string;
  reporterRole: string;
}) {
  const { t } = useLanguage();
  const [state, formAction, pending] = useActionState(submitErrorReportAction, initialErrorReportActionState);
  const [clientError, setClientError] = useState('');
  const [errorType, setErrorType] = useState('');
  const [predicted, setPredicted] = useState('');
  const [actual, setActual] = useState('');
  const [description, setDescription] = useState('');

  function validateBeforeSubmit(event: FormEvent<HTMLFormElement>) {
    const formData = new FormData(event.currentTarget);
    const fields = {
      predicted: String(formData.get('predicted') ?? ''),
      actual: String(formData.get('actual') ?? ''),
      description: String(formData.get('description') ?? ''),
    };
    if (errorReportContainsPatientData(fields)) {
      event.preventDefault();
      setClientError(t('report.warning'));
      return;
    }
    setClientError('');
  }

  if (state.status === 'success') {
    return (
      <div className="rounded-3xl border border-primary/25 bg-card p-7 text-center shadow-soft sm:p-10" role="status" aria-live="polite">
        <span className="report-success-mark mx-auto flex size-16 items-center justify-center rounded-full bg-secondary text-primary">
          <CheckCircle2 className="size-9" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-2xl font-bold text-foreground">{t('report.successTitle')}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t('report.successMessage')}</p>
        <p className="mt-5 text-sm text-muted-foreground">{t('report.referenceLabel')}</p>
        <p className="mt-1 inline-flex rounded-xl bg-surface-subtle px-4 py-2 font-mono text-lg font-bold tracking-wide text-foreground">{state.referenceNumber}</p>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-muted-foreground">{t('report.statusHumanNote')}</p>
        <a href="/portal/my-reports" className="nf-hover-scale mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-[transform,opacity] duration-200 hover:scale-[1.02]">{t('report.viewMyReports')}</a>
      </div>
    );
  }

  return (
    <form action={formAction} onSubmit={validateBeforeSubmit} className="space-y-6 rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-8">
      <div className="rounded-2xl border border-warning-foreground/25 bg-warning-surface p-4 text-sm leading-6 text-warning-foreground">
        <div className="flex items-start gap-3">
          <FileWarning className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <p>{t('report.warning')}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-surface-subtle p-3">
          <p className="text-xs text-muted-foreground">{t('report.reporterName')}</p>
          <p className="mt-1 text-sm font-semibold text-foreground">{reporterName}</p>
        </div>
        <div className="rounded-xl bg-surface-subtle p-3">
          <p className="text-xs text-muted-foreground">{t('report.reporterRole')}</p>
          <p className="mt-1 text-sm font-semibold text-foreground">{reporterRole}</p>
        </div>
      </div>

      <label className="block space-y-2">
        <span className="text-sm font-semibold text-foreground">{t('report.errorType')} *</span>
        <select name="errorType" required value={errorType} onChange={(event) => setErrorType(event.target.value)} className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <option value="" disabled>{t('report.selectErrorType')}</option>
          <option value="Unsupported disease">{t('report.type.unsupported')}</option>
          <option value="Incorrect prediction">{t('report.type.incorrect')}</option>
          <option value="Unexpected system error">{t('report.type.system')}</option>
          <option value="Suggestion">{t('report.type.suggestion')}</option>
        </select>
      </label>

      <label className="block space-y-2">
        <span className="text-sm font-semibold text-foreground">{t('report.predicted')}</span>
        <input name="predicted" type="text" maxLength={160} value={predicted} onChange={(event) => setPredicted(event.target.value)} placeholder={t('report.predictedPlaceholder')} className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </label>

      <label className="block space-y-2">
        <span className="text-sm font-semibold text-foreground">{t('report.actual')}</span>
        <textarea name="actual" rows={3} maxLength={2000} value={actual} onChange={(event) => setActual(event.target.value)} placeholder={t('report.actualPlaceholder')} className="w-full rounded-xl border border-input bg-background px-3 py-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </label>

      <label className="block space-y-2">
        <span className="text-sm font-semibold text-foreground">{t('report.descriptionField')} *</span>
        <textarea name="description" required minLength={5} maxLength={12000} rows={6} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t('report.descriptionPlaceholder')} className="w-full rounded-xl border border-input bg-background px-3 py-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        <span className="block text-xs text-muted-foreground">{t('report.privacyShort')}</span>
      </label>

      {clientError || state.status === 'error' ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{clientError || (state.status === 'error' ? state.message : '')}</p>
      ) : null}

      <button type="submit" disabled={pending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-[transform,opacity] duration-200 hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto">
        <Send className="size-4" aria-hidden="true" />
        {pending ? t('report.submitting') : t('report.submit')}
      </button>
    </form>
  );
}
