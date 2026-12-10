"use client";

/* eslint-disable @next/next/no-img-element -- The selected image is a local object URL and must not be sent through the Next image optimizer. */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ChangeEvent } from "react";
import {
  Activity, AlertTriangle, CheckCircle2, Download, FileImage, ImagePlus, LoaderCircle,
  LockKeyhole, RefreshCw, ShieldCheck, UploadCloud,
} from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { hasExpectedModelLabels, loadTeachableMachineModel, type TeachableModel } from "@/lib/classifier/teachable-machine";
import { hasSafeDecodedXrayDimensions } from "@/lib/classifier/image-validation";

type ClassifierMode = "teachable" | "api";
type Probability = { className: string; probability: number };
export type ModelClassifierResult = {
  scanId: string;
  predictedClass: string;
  confidence: number;
  probabilities: Record<string, number>;
};

type ModelClassifierProps = {
  modelUrl: string;
  apiUrl: string;
  lowConfidenceThreshold: number;
  mode: ClassifierMode;
  maxImageBytes: number | null;
  reportHref: string;
  showAdminWarning?: boolean;
  onResult?: (result: ModelClassifierResult | null) => void;
};

type LoadState = "loading" | "ready" | "failed" | "api-unavailable";
type ResultState = { predictedClass: string; confidence: number; probabilities: Probability[]; scanId: string };


function makeScanId() {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") return cryptoApi.randomUUID();
  if (cryptoApi?.getRandomValues) {
    const values = new Uint32Array(4);
    cryptoApi.getRandomValues(values);
    return Array.from(values, (value) => value.toString(16).padStart(8, "0")).join("");
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function hasValidImageSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  return (file.type === "image/jpeg" && isJpeg) || (file.type === "image/png" && isPng);
}

export function ModelClassifier({
  modelUrl,
  apiUrl,
  lowConfidenceThreshold,
  mode,
  maxImageBytes,
  reportHref,
  showAdminWarning = false,
  onResult,
}: ModelClassifierProps) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const modelRef = useRef<TeachableModel | null>(null);
  const apiRequestAbortRef = useRef<AbortController | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const [loadState, setLoadState] = useState<LoadState>(mode === "api" && !apiUrl.trim() ? "api-unavailable" : "loading");
  const [labels, setLabels] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<ResultState | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [labelMismatch, setLabelMismatch] = useState(false);

  const threshold = useMemo(
    () => Number.isFinite(lowConfidenceThreshold) ? Math.min(1, Math.max(0, lowConfidenceThreshold)) : 0.70,
    [lowConfidenceThreshold],
  );
  const hasConfiguredSizeLimit = typeof maxImageBytes === "number" && Number.isFinite(maxImageBytes) && maxImageBytes > 0;
  const effectiveMaxBytes = hasConfiguredSizeLimit ? maxImageBytes : null;
  const sizeInMb = effectiveMaxBytes === null ? null : effectiveMaxBytes / (1024 * 1024);
  const maxSizeLabel = sizeInMb === null ? "" : `${Number(sizeInMb.toFixed(1))} MB`;

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    modelRef.current = null;
    setLabels([]);
    setLabelMismatch(false);

    if (mode === "api") {
      const trimmedApiUrl = apiUrl.trim();
      if (!trimmedApiUrl) {
        setLoadState("api-unavailable");
        return () => controller.abort();
      }

      setLoadState("loading");
      let baseUrl: string;
      try {
        const parsed = new URL(trimmedApiUrl);
        const isLocalHttp = parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname);
        if (parsed.protocol !== "https:" && !isLocalHttp) throw new Error("API URL must use HTTPS.");
        if (parsed.username || parsed.password || parsed.search || parsed.hash || (parsed.pathname !== "/" && parsed.pathname !== "")) {
          throw new Error("API URL must be a base origin without credentials, query, fragment or path.");
        }
        baseUrl = parsed.origin;
      } catch {
        setLoadState("failed");
        return () => controller.abort();
      }

      fetch(`${baseUrl}/health`, {
        method: "GET",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("API health check failed.");
          const payload: unknown = await response.json();
          if (!payload || typeof payload !== "object") throw new Error("Invalid API health response.");
          const data = payload as { model_loaded?: unknown; class_labels?: unknown };
          if (data.model_loaded !== true || !Array.isArray(data.class_labels) || !data.class_labels.every((item) => typeof item === "string" && item.trim())) {
            throw new Error("API model is not loaded.");
          }
          if (cancelled) return;
          const apiLabels = data.class_labels as string[];
          setLabels(apiLabels);
          setLabelMismatch(!hasExpectedModelLabels(apiLabels));
          setLoadState("ready");
        })
        .catch(() => {
          if (!cancelled && !controller.signal.aborted) {
            setLoadState("failed");
            setLabels([]);
          }
        });

      return () => {
        cancelled = true;
        controller.abort();
      };
    }

    setLoadState("loading");
    loadTeachableMachineModel(modelUrl)
      .then(({ model, labels: modelLabels }) => {
        if (cancelled) return;
        modelRef.current = model;
        setLabels(modelLabels);
        setLabelMismatch(!hasExpectedModelLabels(modelLabels));
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) {
          modelRef.current = null;
          setLoadState("failed");
          setLabels([]);
          setResult(null);
        }
      });

    return () => {
      cancelled = true;
      modelRef.current = null;
    };
  }, [apiUrl, modelUrl, mode]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      apiRequestAbortRef.current?.abort();
      apiRequestAbortRef.current = null;
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    };
  }, []);

  const clearSelectedFile = useCallback(() => {
    apiRequestAbortRef.current?.abort();
    apiRequestAbortRef.current = null;
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
    setFile(null);
    setPreviewUrl(null);
    setResult(null);
    try { onResult?.(null); } catch { /* Keep classifier controls responsive if a consumer callback fails. */ }
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [onResult]);

  const acceptFile = useCallback(async (nextFile: File | undefined) => {
    if (!nextFile || !mountedRef.current) return;
    if (effectiveMaxBytes === null) {
      setFileError(t("classifier.fileLimitNotConfigured"));
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
    setFile(null);
    setPreviewUrl(null);
    setFileError(null);
    setResult(null);
    apiRequestAbortRef.current?.abort();
    apiRequestAbortRef.current = null;
    try { onResult?.(null); } catch { /* Keep classifier controls responsive if a consumer callback fails. */ }
    if (nextFile.size > effectiveMaxBytes) {
      setFileError(t("classifier.fileTooLarge").replace("{size}", maxSizeLabel));
      return;
    }
    if (nextFile.type !== "image/jpeg" && nextFile.type !== "image/png") {
      setFileError(t("classifier.invalidFile"));
      return;
    }
    try {
      const validSignature = await hasValidImageSignature(nextFile);
      if (!mountedRef.current) return;
      if (!validSignature) {
        setFileError(t("classifier.invalidFile"));
        return;
      }
      const safeDimensions = await hasSafeDecodedXrayDimensions(nextFile);
      if (!mountedRef.current) return;
      if (!safeDimensions) {
        setFileError(t("classifier.invalidFile"));
        return;
      }
      const nextUrl = URL.createObjectURL(nextFile);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = nextUrl;
      setFile(nextFile);
      setPreviewUrl(nextUrl);
    } catch {
      if (mountedRef.current) setFileError(t("classifier.invalidFile"));
    }
  }, [effectiveMaxBytes, maxSizeLabel, onResult, t]);

  const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = "";
    void acceptFile(selectedFile);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void acceptFile(event.dataTransfer.files?.[0]);
  };

  const analyze = async () => {
    if (loadState !== "ready" || !file || !previewUrl || isAnalyzing) return;
    const image = imageRef.current;
    if (mode === "teachable" && (!modelRef.current || !image)) return;

    setIsAnalyzing(true);
    setResult(null);
    setFileError(null);
    try { onResult?.(null); } catch { /* Keep the classifier responsive if a consumer callback fails. */ }

    try {
      let probabilityRows: Probability[];
      if (mode === "api") {
        const trimmedApiUrl = apiUrl.trim();
        if (!trimmedApiUrl) throw new Error("API model URL is not configured.");
        const parsed = new URL(trimmedApiUrl);
        const baseUrl = parsed.origin;
        const formData = new FormData();
        formData.append("file", file, file.name);
        const controller = new AbortController();
        apiRequestAbortRef.current?.abort();
        apiRequestAbortRef.current = controller;
        const timeoutId = window.setTimeout(() => controller.abort(), 90_000);
        let response: Response;
        try {
          response = await fetch(`${baseUrl}/predict`, {
            method: "POST",
            body: formData,
            credentials: "omit",
            cache: "no-store",
            signal: controller.signal,
          });
        } finally {
          window.clearTimeout(timeoutId);
          if (apiRequestAbortRef.current === controller) apiRequestAbortRef.current = null;
        }
        if (!response.ok) throw new Error("The model API could not process this image.");
        const payload: unknown = await response.json();
        if (!payload || typeof payload !== "object" || !("predictions" in payload) || !Array.isArray((payload as { predictions?: unknown }).predictions)) {
          throw new Error("The model API returned an invalid response.");
        }
        const raw = (payload as { predictions: unknown[] }).predictions;
        if (raw.length !== labels.length) throw new Error("The model API returned an unexpected class count.");
        probabilityRows = raw.map((entry): Probability => {
          if (!entry || typeof entry !== "object" || !("label" in entry) || !("probability" in entry)) {
            throw new Error("The model API returned an invalid prediction.");
          }
          const prediction = entry as { label: unknown; probability: unknown };
          if (typeof prediction.label !== "string" || typeof prediction.probability !== "number" || !Number.isFinite(prediction.probability) || prediction.probability < 0 || prediction.probability > 1) {
            throw new Error("The model API returned an invalid probability.");
          }
          return { className: prediction.label, probability: prediction.probability };
        });
        if (labels.some((label) => !probabilityRows.some((item) => item.className === label))) {
          throw new Error("The model API labels do not match its health metadata.");
        }
        probabilityRows = labels.map((label) => probabilityRows.find((item) => item.className === label)!);
      } else {
        const model = modelRef.current;
        if (!model || !image || !image.complete || image.naturalWidth === 0) {
          throw new Error("The preview image is not ready.");
        }
        const rawPredictions = await model.predict(image, false);
        if (!mountedRef.current) return;
        if (!Array.isArray(rawPredictions) || rawPredictions.length !== labels.length) throw new Error("The model returned an unexpected result.");
        const byLabel = new Map<string, number>(rawPredictions.map((item): [string, number] => [item.className, item.probability]));
        probabilityRows = labels.map((className) => {
          const probability = byLabel.get(className);
          if (typeof probability !== "number" || !Number.isFinite(probability) || probability < 0 || probability > 1) {
            throw new Error("The model returned an invalid probability.");
          }
          return { className, probability };
        });
      }

      if (!mountedRef.current) return;
      const best = probabilityRows.reduce((current, item) => item.probability > current.probability ? item : current);
      const scanId = makeScanId();
      const finalResult: ResultState = {
        predictedClass: best.className,
        confidence: best.probability,
        probabilities: probabilityRows,
        scanId,
      };
      setResult(finalResult);
      try {
        onResult?.({
          scanId,
          predictedClass: best.className,
          confidence: best.probability,
          probabilities: Object.fromEntries(probabilityRows.map((item) => [item.className, item.probability])),
        });
      } catch {
        // A consumer callback must not erase an otherwise valid result.
      }
    } catch {
      if (mountedRef.current) {
        setResult(null);
        try { onResult?.(null); } catch { /* Ignore consumer callback errors. */ }
        setFileError(t("classifier.analysisFailed"));
      }
    } finally {
      if (mountedRef.current) setIsAnalyzing(false);
    }
  };

  const downloadResult = async () => {
    if (!result || pdfBusy) return;
    setPdfBusy(true);
    try {
      const { jsPDF } = await import("jspdf");
      if (!mountedRef.current) return;
      const pdf = new jsPDF();
      let y = 20;
      pdf.setFontSize(11);
      const safePdfText = (value: string) => value.replace(/[\r\n\t\u0000-\u001f]/g, " ").slice(0, 100);
      pdf.text(`Predicted class: ${safePdfText(result.predictedClass)}`, 16, y);
      y += 10;
      pdf.text("Probability per class", 16, y);
      y += 8;
      for (const item of result.probabilities) {
        if (y > 275) {
          pdf.addPage();
          y = 20;
        }
        pdf.text(`${safePdfText(item.className)}: ${(item.probability * 100).toFixed(1)}%`, 20, y);
        y += 7;
      }
      if (y > 265) {
        pdf.addPage();
        y = 20;
      }
      y += 3;
      pdf.text(`Date and time: ${new Date().toLocaleString()}`, 16, y);
      y += 12;
      const disclaimer = pdf.splitTextToSize("This tool is a screening aid and not a final diagnosis. Please consult a qualified doctor.", 178);
      pdf.text(disclaimer, 16, y);
      pdf.save("screening-result.pdf");
    } catch {
      if (mountedRef.current) setFileError(t("classifier.pdfFailed"));
    } finally {
      if (mountedRef.current) setPdfBusy(false);
    }
  };

  const lowConfidence = result !== null && result.confidence < threshold;
  const apiReady = mode === "api" && loadState === "ready";
  const privacyText = mode === "teachable"
    ? t("classifier.privacyBrowser")
    : apiReady
      ? t("classifier.privacyApi")
      : t("classifier.privacyApiUnavailable");

  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-8" aria-labelledby="model-classifier-title">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-semibold text-muted-foreground">
            <Activity className="size-3.5" aria-hidden="true" />
            {loadState === "ready" ? t("classifier.statusReady") : loadState === "loading" ? t("classifier.statusLoading") : t("classifier.statusUnavailable")}
          </div>
          <h3 id="model-classifier-title" className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("home.classifier.sectionTitle")}</h3>
          <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{t("classifier.intro")}</p>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-surface-subtle p-3 text-xs leading-5 text-muted-foreground">
            <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{privacyText}</span>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t("classifier.disclaimer")}
          </p>
          {showAdminWarning && labelMismatch ? (
            <div role="alert" className="mt-4 flex gap-3 rounded-xl border border-warning-foreground/30 bg-warning-surface p-3 text-sm text-warning-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{t("classifier.adminWarningBody")}</span>
            </div>
          ) : null}
        </div>

        <div className="w-full max-w-xl rounded-2xl border border-border bg-surface-subtle p-4 sm:p-5">
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" disabled={!hasConfiguredSizeLimit} className="sr-only" onChange={onInputChange} aria-label={t("classifier.chooseFile")} />
          <div
            onDragOver={(event) => { event.preventDefault(); if (hasConfiguredSizeLimit) setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => { if (hasConfiguredSizeLimit) onDrop(event); else { event.preventDefault(); setFileError(t("classifier.fileLimitNotConfigured")); } }}
            aria-disabled={!hasConfiguredSizeLimit}
            className={`rounded-2xl border-2 border-dashed p-4 transition-colors duration-200 sm:p-5 ${isDragging ? "border-primary bg-secondary" : "border-border bg-card"}`}
          >
            {previewUrl ? (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-xl border border-border bg-surface-subtle">
                  <img ref={imageRef} src={previewUrl} alt={t("classifier.previewAlt")} className="mx-auto max-h-72 w-full object-contain" onLoad={() => setFileError(null)} onError={() => setFileError(t("classifier.invalidFile"))} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-2"><FileImage className="size-4 shrink-0"/><span className="truncate">{file?.name}</span></span>
                  <button type="button" onClick={clearSelectedFile} className="rounded-lg px-2 py-1 font-semibold text-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t("classifier.removeImage")}</button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-52 flex-col items-center justify-center text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary"><ImagePlus className="size-7" aria-hidden="true" /></div>
                <p className="mt-4 font-semibold text-foreground">{t("classifier.dropTitle")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("classifier.dropDescription")}</p>
                <button type="button" disabled={!hasConfiguredSizeLimit} onClick={() => fileInputRef.current?.click()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition-[transform,opacity] duration-200 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50">
                  <UploadCloud className="size-4" aria-hidden="true" /> {t("classifier.chooseFile")}
                </button>
                <p className="mt-3 text-xs text-muted-foreground">{hasConfiguredSizeLimit ? t("classifier.fileRules").replace("{size}", maxSizeLabel) : t("classifier.fileLimitNotConfigured")}</p>
              </div>
            )}
          </div>

          {fileError ? <p role="alert" className="mt-3 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{fileError}</p> : null}

          {loadState === "loading" ? (
            <div role="status" className="mt-4 flex items-center gap-2 rounded-xl bg-muted px-3 py-3 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> {t("classifier.loadingModel")}</div>
          ) : null}
          {loadState === "failed" || loadState === "api-unavailable" ? (
            <div role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-warning-foreground/30 bg-warning-surface px-3 py-3 text-sm text-warning-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{loadState === "failed" ? t("classifier.notConnected") : t("classifier.apiUnavailable")}</span>
            </div>
          ) : null}

          <button type="button" disabled={loadState !== "ready" || !file || isAnalyzing} onClick={() => void analyze()} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-[transform,opacity,box-shadow] duration-200 hover:scale-[1.02] hover:shadow-soft disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {isAnalyzing ? <><LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> {t("classifier.analyzing")}</> : <><Activity className="size-4" aria-hidden="true" /> {t("classifier.analyze")}</>}
          </button>
          {loadState === "failed" ? <p className="mt-2 text-center text-xs text-muted-foreground">{t("classifier.analyzeDisabled")}</p> : null}
        </div>
      </div>

      {result ? (
        <div className="mt-8 space-y-5 border-t border-border pt-7" aria-live="polite">
          <div className="rounded-2xl border border-primary/20 bg-secondary/50 p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary"><CheckCircle2 className="size-4" aria-hidden="true" /> {t("classifier.resultTitle")}</div>
            <p className="mt-3 text-sm text-muted-foreground">{t("classifier.topPredictedClass")}</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{result.predictedClass}</p>
            <p className="mt-4 text-sm font-semibold text-foreground">{t("classifier.modelConfidence")}: {(result.confidence * 100).toFixed(1)}%</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("classifier.confidenceNote")}</p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground">{t("classifier.probabilityPerClass")}</h4>
            <div className="mt-3 space-y-4">
              {result.probabilities.map((item) => (
                <div key={item.className}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="font-medium text-foreground">{item.className}</span><span className="tabular-nums text-muted-foreground">{(item.probability * 100).toFixed(1)}%</span></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.min(100, Math.max(0, item.probability * 100))}%` }} /></div>
                </div>
              ))}
            </div>
          </div>

          {lowConfidence ? (
            <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-warning-foreground/30 bg-warning-surface p-4 text-warning-foreground sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-3"><AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true"/><p className="text-sm leading-6">{t("classifier.lowConfidenceAlert")}</p></div>
              <Link
                href={reportHref.startsWith('/login')
                  ? `/login?next=${encodeURIComponent('/portal/report')}`
                  : '/portal/report'}
                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-warning-foreground/30 px-4 py-2 text-sm font-semibold transition-[transform,opacity] duration-200 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >{t("classifier.reportIssue")}</Link>
            </div>
          ) : null}

          <div className="rounded-2xl border border-border bg-surface-subtle p-4">
            <h4 className="font-semibold text-foreground">{t("classifier.nextStepsTitle")}</h4>
            <ul className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
              {["classifier.nextStep.doctor", "classifier.nextStep.ct", "classifier.nextStep.microbiology", "classifier.nextStep.specialist", "classifier.nextStep.biopsy"].map((key) => (
                <li key={key} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true"/><span>{t(key)}</span></li>
              ))}
            </ul>
          </div>

          <p className="text-xs leading-5 text-muted-foreground">{t("classifier.disclaimer")}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={() => void downloadResult()} disabled={pdfBusy} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-[transform,opacity] duration-200 hover:scale-[1.02] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {pdfBusy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true"/> : <Download className="size-4" aria-hidden="true"/>}{t("classifier.downloadResult")}
            </button>
            <button type="button" onClick={() => { setResult(null); }} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-[transform,opacity] duration-200 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><RefreshCw className="size-4" aria-hidden="true"/>{t("classifier.analyzeAgain")}</button>
          </div>
          <p className="text-[11px] text-muted-foreground">{mode === "teachable" ? t("classifier.localOnlyReminder") : apiReady ? t("classifier.privacyApi") : t("classifier.privacyApiUnavailable")}</p>
        </div>
      ) : null}
    </section>
  );
}
