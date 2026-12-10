"use client";

import { ReportForm } from '@/components/reports/ReportForm';
import { useLanguage } from '@/components/providers/LanguageProvider';

export function ReportPageContent({
  reporterName,
  reporterRole,
}: {
  reporterName: string;
  reporterRole: string;
}) {
  const { t } = useLanguage();
  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Doctors' Portal</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">{t('report.title')}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{t('report.description')}</p>
      </div>
      <ReportForm reporterName={reporterName} reporterRole={reporterRole} />
    </section>
  );
}
