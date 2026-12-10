"use client";

import { useState } from "react";
import { ScanLine } from "lucide-react";
import { ModelClassifier, type ModelClassifierResult } from "@/components/home/ModelClassifier";
import { DoctorReviewForm } from "@/components/reviews/DoctorReviewForm";
import { useLanguage } from "@/components/providers/LanguageProvider";
import type { PublicClassifierConfig } from "@/lib/classifier/types";

export function PortalScanPage({
  classifierConfig,
  canReview,
}: {
  classifierConfig: PublicClassifierConfig;
  canReview: boolean;
}) {
  const { t } = useLanguage();
  const [reviewResult, setReviewResult] = useState<ModelClassifierResult | null>(null);
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-7 flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary"><ScanLine className="size-6" aria-hidden="true" /></span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{t("portal.sidebar.scan")}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("classifier.portalHeading")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{t("classifier.portalDescription")}</p>
        </div>
      </div>
      <ModelClassifier {...classifierConfig} reportHref="/portal/report" onResult={setReviewResult} />
      {canReview && reviewResult ? <DoctorReviewForm key={reviewResult.scanId} result={reviewResult} /> : null}
    </section>
  );
}
