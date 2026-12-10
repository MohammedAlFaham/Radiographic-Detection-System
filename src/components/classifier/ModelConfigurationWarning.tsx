"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { hasExpectedModelLabels, readModelMetadataLabels } from "@/lib/classifier/teachable-machine";
import { useLanguage } from "@/components/providers/LanguageProvider";

export function ModelConfigurationWarning({ modelUrl, apiUrl, mode }: { modelUrl: string; apiUrl?: string; mode: "teachable" | "api" }) {
  const { t } = useLanguage();
  const [warning, setWarning] = useState<"mismatch" | "unavailable" | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (mode === "api") {
      setChecked(false);
      const trimmed = (apiUrl ?? "").trim();
      if (!trimmed) {
        setWarning("unavailable");
        setChecked(true);
        return () => { cancelled = true; };
      }
      let healthUrl: string;
      try {
        const parsed = new URL(trimmed);
        healthUrl = `${parsed.origin}/health`;
      } catch {
        setWarning("unavailable");
        setChecked(true);
        return () => { cancelled = true; };
      }
      fetch(healthUrl, { cache: "no-store", credentials: "omit" })
        .then(async (response) => {
          if (!response.ok) throw new Error("Health request failed.");
          const data = await response.json() as { model_loaded?: unknown; class_labels?: unknown };
          if (data.model_loaded !== true || !Array.isArray(data.class_labels) || !data.class_labels.every((label) => typeof label === "string")) {
            throw new Error("Model not loaded.");
          }
          if (!cancelled) setWarning(hasExpectedModelLabels(data.class_labels as string[]) ? null : "mismatch");
        })
        .catch(() => { if (!cancelled) setWarning("unavailable"); })
        .finally(() => { if (!cancelled) setChecked(true); });
      return () => { cancelled = true; };
    }
    setChecked(false);
    readModelMetadataLabels(modelUrl)
      .then((labels) => {
        if (!cancelled) setWarning(hasExpectedModelLabels(labels) ? null : "mismatch");
      })
      .catch(() => {
        if (!cancelled) setWarning("unavailable");
      })
      .finally(() => {
        if (!cancelled) setChecked(true);
      });
    return () => { cancelled = true; };
  }, [apiUrl, modelUrl, mode]);

  if (!checked || !warning) return null;
  return (
    <div role="alert" className="mb-5 flex gap-3 rounded-2xl border border-warning-foreground/30 bg-warning-surface p-4 text-warning-foreground">
      <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-semibold">{t("classifier.adminWarningTitle")}</p>
        <p className="mt-1 text-sm leading-6">{warning === "mismatch" ? t("classifier.adminWarningBody") : mode === "api" ? t("classifier.adminApiUnavailable") : t("classifier.adminMetadataUnavailable")}</p>
      </div>
    </div>
  );
}
