"use client";

import Link from 'next/link';
import { FileText, Plus } from 'lucide-react';
import { useLanguage } from '@/components/providers/LanguageProvider';
import type { MyErrorReport } from '@/lib/reports/queries';
import type { ErrorReportStatus } from '@/lib/reports/validation';

const statusKeys: Record<ErrorReportStatus, string> = {
  'New': 'report.status.new',
  'Under review': 'report.status.review',
  'Confirmed limitation': 'report.status.limitation',
  'Resolved': 'report.status.resolved',
  'Added to improvement backlog': 'report.status.backlog',
};
const statuses = new Set<ErrorReportStatus>(Object.keys(statusKeys) as ErrorReportStatus[]);

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function MyReportsClient({ reports, error }: { reports: MyErrorReport[]; error: string | null }) {
  const { t } = useLanguage();
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Doctors' Portal</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">{t('page.myReports.title')}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t('page.myReports.description')}</p>
        </div>
        <Link href="/portal/report" className="nf-hover-scale inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-[transform,opacity] duration-200 hover:scale-[1.02]"><Plus className="size-4" /> {t('report.title')}</Link>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</p>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <FileText className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 text-sm text-muted-foreground">{t('report.empty')}</p>
          <Link href="/portal/report" className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted">{t('report.submitFirst')}</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const status = statuses.has(report.status as ErrorReportStatus) ? report.status as ErrorReportStatus : 'New';
            return (
              <article key={report.id} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold tracking-wide text-primary">{report.reference_number}</p>
                    <h2 className="mt-1 text-base font-semibold text-foreground">{report.error_type}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">{formatDate(report.created_at)}</p>
                  </div>
                  <span className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-semibold ${status === 'Resolved' ? 'border-primary/25 bg-secondary text-primary' : 'border-border bg-surface-subtle text-foreground'}`}>
                    {t(statusKeys[status])}
                  </span>
                </div>
                {report.predicted ? <p className="mt-4 text-sm text-muted-foreground"><strong className="text-foreground">{t('report.predicted')}:</strong> {report.predicted}</p> : null}
                {report.actual ? <p className="mt-1 text-sm text-muted-foreground"><strong className="text-foreground">{t('report.actual')}:</strong> {report.actual}</p> : null}
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-foreground">{report.description}</p>
                {status === 'Added to improvement backlog' ? <p className="mt-3 text-xs text-muted-foreground">{t('report.backlogNote')}</p> : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
