"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Database,
  FileImage,
  HeartPulse,
  Info,
  Microscope,
  Play,
  ScanLine,
  ShieldCheck,
  Stethoscope,
  Upload,
  UserRound,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ModelClassifier, type ModelClassifierResult } from "@/components/home/ModelClassifier";
import { DoctorReviewForm } from "@/components/reviews/DoctorReviewForm";
import type { PublicClassifierConfig } from "@/lib/classifier/types";
import { HeroOrganCanvas } from "@/components/home/HeroOrganCanvas";
import { MagneticCTA } from "@/components/motion/MagneticCTA";

type HomePageProps = {
  demoVideoUrl: string;
  modelMode: "teachable" | "api";
  classifierConfig: PublicClassifierConfig;
  isAuthenticated: boolean;
  isVerifiedDoctor: boolean;
};

type WalkthroughExample = "normal" | "disease" | "low";

const workflowSteps: { icon: LucideIcon; titleKey: string }[] = [
  { icon: Upload, titleKey: "home.step.input" },
  { icon: ScanLine, titleKey: "home.step.preprocessing" },
  { icon: BrainCircuit, titleKey: "home.step.features" },
  { icon: Database, titleKey: "home.step.compare" },
  { icon: Activity, titleKey: "home.step.classification" },
  { icon: ClipboardCheck, titleKey: "home.step.result" },
];

const diseases = [
  { icon: CheckCircle2, key: "home.disease.normal" },
  { icon: Wind, key: "home.disease.pneumonia" },
  { icon: Microscope, key: "home.disease.tb" },
  { icon: HeartPulse, key: "home.disease.covid" },
] as const;

const team = [
  { name: "Mohammed Al Faham", department: "CSE" },
  { name: "Shivanshu Pandey", department: "AIML" },
  { name: "Angadveer Singh Randhawa", department: "ECE" },
  { name: "Ishita Bharti", department: "Biotechnology" },
];

const faqItems = [
  ["home.faq.q.replace", "home.faq.a.replace"],
  ["home.faq.q.format", "home.faq.a.format"],
  ["home.faq.q.stored", "home.faq.a.stored"],
  ["home.faq.q.diseases", "home.faq.a.diseases"],
  ["home.faq.q.other", "home.faq.a.other"],
  ["home.faq.q.accuracy", "home.faq.a.accuracy"],
  ["home.faq.q.who", "home.faq.a.who"],
] as const;

export function HomePage({ demoVideoUrl, modelMode, classifierConfig, isAuthenticated, isVerifiedDoctor }: HomePageProps) {
  const { t } = useLanguage();
  const [reviewResult, setReviewResult] = useState<ModelClassifierResult | null>(null);

  return (
    <main>
      <Hero />
      <HowItWorks />
      <DemoVideo url={demoVideoUrl} />
      <InterfaceWalkthrough />
      <section id="try-ai-model" className="scroll-mt-24 bg-surface-subtle px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-7xl">
          <SectionHeading eyebrow={t("home.classifier.eyebrow")} title={t("home.classifier.sectionTitle")} description={t("home.classifier.sectionDescription")} />
          <div className="mt-10">
            <ModelClassifier {...classifierConfig} reportHref={isAuthenticated ? "/portal/report" : "/login?next=%2Fportal%2Freport"} onResult={setReviewResult} />
            {isVerifiedDoctor && reviewResult ? <DoctorReviewForm key={reviewResult.scanId} result={reviewResult} /> : null}
          </div>
        </div>
      </section>
      <SupportedDiseases />
      <FAQ modelMode={modelMode} />
      <MedicalDisclaimer />
      <AboutUs />
      <PortalTeasers />
    </main>
  );
}

function Hero() {
  const { t } = useLanguage();
  return (
    <section id="home" className="relative isolate scroll-mt-20 overflow-hidden border-b border-border bg-gradient-to-br from-background via-secondary to-surface-subtle px-4 pb-28 pt-16 sm:px-6 sm:pb-32 sm:pt-24 lg:py-28">
      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.04fr_0.96fr]">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-card/80 px-3 py-1.5 text-xs font-semibold tracking-wide text-primary shadow-soft">
            <ShieldCheck className="size-4" aria-hidden="true" />
            {t("home.hero.eyebrow")}
          </div>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            {t("home.hero.title")}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
            {t("home.hero.subtitle")}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <MagneticCTA href="#try-ai-model" className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-soft hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {t("home.button.tryModel")} <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1 group-focus-within:translate-x-1" aria-hidden="true" />
            </MagneticCTA>
            <Link href="#demo-video" className="nf-hover-scale inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground transition-[transform,opacity,border-color] duration-300 hover:scale-[1.02] hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Play className="size-4 fill-current" aria-hidden="true" /> {t("home.button.watchDemo")}
            </Link>
          </div>
          <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t("home.hero.safetyNote")}
          </p>
        </div>
        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute -inset-5 rounded-[2.5rem] bg-primary/10 blur-2xl" aria-hidden="true" />
          <div className="relative overflow-hidden rounded-[2rem] border border-primary/20 bg-card p-3 shadow-soft sm:p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border px-3 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary"><ScanLine className="size-4" aria-hidden="true" /></span>
                {t("home.hero.illustrationLabel")}
              </div>
              <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-primary">{t("home.hero.illustrationTag")}</span>
            </div>
            <div className="nf-image-frame relative mt-3 overflow-hidden rounded-2xl bg-gradient-to-br from-secondary via-muted to-card px-4 py-5 sm:px-8 sm:py-7">
              <ChestXrayIllustration />
              <div className="pointer-events-none absolute inset-x-5 top-0 h-1 rounded-full bg-primary/80 shadow-[0_0_22px_var(--primary)] neuroforge-scan-line" aria-hidden="true" />
              <div className="absolute bottom-4 left-4 rounded-lg border border-border bg-card/90 px-3 py-2 text-[10px] font-medium text-muted-foreground backdrop-blur">{t("home.hero.illustrationCaption")}</div>
            </div>
          </div>
        </div>
      </div>
      <HeroOrganCanvas />
    </section>
  );
}

function ChestXrayIllustration() {
  return (
    <svg viewBox="0 0 520 430" role="img" aria-label="Stylized chest X-ray illustration" className="mx-auto block h-auto w-full max-w-[31rem] text-primary">
      <defs>
        <linearGradient id="xray-glow" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.16" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      <rect x="72" y="16" width="376" height="398" rx="34" fill="url(#xray-glow)" stroke="currentColor" strokeOpacity="0.18" />
      <path d="M206 49c-13 16-24 25-38 32-31 15-49 42-56 78l-18 113c-4 25 9 43 31 43h42c13 0 21-8 24-22l22-102 15-73M314 49c13 16 24 25 38 32 31 15 49 42 56 78l18 113c4 25-9 43-31 43h-42c-13 0-21-8-24-22l-22-102-15-73" fill="none" stroke="currentColor" strokeOpacity="0.36" strokeWidth="5" strokeLinecap="round" />
      <path d="M260 65v272M233 74c-15 16-31 21-45 24M287 74c15 16 31 21 45 24" fill="none" stroke="currentColor" strokeOpacity="0.42" strokeWidth="7" strokeLinecap="round" />
      {Array.from({ length: 7 }, (_, index) => (
        <g key={index} fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" strokeLinecap="round">
          <path d={`M${238 - index * 2} ${113 + index * 25} Q${163 - index * 3} ${100 + index * 26} ${119 + index * 4} ${145 + index * 27}`} />
          <path d={`M${282 + index * 2} ${113 + index * 25} Q${357 + index * 3} ${100 + index * 26} ${401 - index * 4} ${145 + index * 27}`} />
        </g>
      ))}
      <path d="M244 108c-51-16-92 42-88 113 3 50 25 91 56 96 29 5 43-28 46-65 4-52 7-124-14-144ZM276 108c51-16 92 42 88 113-3 50-25 91-56 96-29 5-43-28-46-65-4-52-7-124 14-144Z" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.6" strokeWidth="4" />
      <path d="M260 119v200M213 338h94M185 360h150" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
      <circle cx="260" cy="218" r="7" fill="currentColor" fillOpacity="0.65" />
    </svg>
  );
}

function HowItWorks() {
  const { t } = useLanguage();
  return (
    <section id="how-it-works" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <SectionHeading eyebrow={t("home.how.eyebrow")} title={t("home.how.title")} description={t("home.how.subtitle")} />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workflowSteps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.titleKey} className="group rounded-2xl border border-border bg-card p-5 shadow-soft transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-soft">
                <div className="flex items-start justify-between">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary transition-transform duration-300 group-hover:scale-105 group-focus-within:scale-105"><Icon className="size-6" aria-hidden="true" /></span>
                  <span className="text-xs font-semibold tracking-widest text-muted-foreground">{t("home.how.stepLabel")} {index + 1}</span>
                </div>
                <h3 className="mt-5 text-base font-semibold text-foreground">{t(step.titleKey)}</h3>
              </div>
            );
          })}
        </div>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {diseases.map((disease) => {
            const Icon = disease.icon;
            return (
              <div key={disease.key} className="flex items-center gap-3 rounded-xl border border-border bg-surface-subtle px-3 py-4 sm:px-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-primary"><Icon className="size-5" aria-hidden="true" /></span>
                <span className="text-sm font-semibold text-foreground">{t(disease.key)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function DemoVideo({ url }: { url: string }) {
  const { t } = useLanguage();
  const player = getVideoEmbed(url);
  return (
    <section id="demo-video" className="scroll-mt-24 bg-surface-subtle px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
        <div>
          <SectionHeading align="left" eyebrow={t("home.demo.eyebrow")} title={t("home.demo.title")} description={t("home.demo.subtitle")} />
          <ol className="mt-7 space-y-4">
            {["home.demo.step.upload", "home.demo.step.wait", "home.demo.step.read"].map((key, index) => (
              <li key={key} className="flex items-center gap-3 text-sm text-foreground">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">{index + 1}</span>
                {t(key)}
              </li>
            ))}
          </ol>
        </div>
        <div className="overflow-hidden rounded-3xl border border-border bg-card p-3 shadow-soft sm:p-4">
          <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-secondary via-muted to-card">
            {!player ? (
              <div className="flex max-w-sm flex-col items-center px-6 text-center">
                <span className="flex size-16 items-center justify-center rounded-2xl border border-border bg-card text-primary shadow-soft"><Play className="size-7 fill-current" aria-hidden="true" /></span>
                <p className="mt-5 text-lg font-semibold text-foreground">{t("home.demo.comingSoon")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("home.demo.placeholder")}</p>
                <button type="button" disabled aria-label={t("home.demo.comingSoon")} className="mt-4 cursor-not-allowed rounded-xl bg-muted px-4 py-2 text-xs font-semibold text-muted-foreground">{t("home.button.play")}</button>
              </div>
            ) : player.type === "mp4" ? (
              <video className="absolute inset-0 h-full w-full bg-foreground object-contain" controls playsInline preload="metadata">
                <source src={player.src} type="video/mp4" />
                {t("home.demo.videoUnsupported")}
              </video>
            ) : player.type === "embed" ? (
              <iframe
                className="absolute inset-0 h-full w-full"
                src={player.src}
                title={t("home.demo.title")}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                sandbox="allow-scripts allow-same-origin allow-presentation"
              />
            ) : (
              <div className="max-w-sm px-6 text-center">
                <AlertCircle className="mx-auto size-9 text-warning-foreground" aria-hidden="true" />
                <p className="mt-3 font-semibold text-foreground">{t("home.demo.invalidUrl")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("home.demo.invalidUrlHelp")}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

type VideoEmbed = { type: "mp4" | "embed"; src: string } | { type: "invalid"; src: "" };

function getVideoEmbed(rawUrl: string): VideoEmbed | null {
  if (!rawUrl.trim()) return null;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:") return { type: "invalid", src: "" };
    const host = url.hostname.toLowerCase().replace(/^www\./, "");

    if (host === "youtu.be" || host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const segments = url.pathname.split("/").filter(Boolean);
      const videoId = host === "youtu.be" ? segments[0] : url.searchParams.get("v") ?? (segments[0] === "embed" || segments[0] === "shorts" ? segments[1] : null);
      if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return { type: "invalid", src: "" };
      return { type: "embed", src: `https://www.youtube-nocookie.com/embed/${videoId}?controls=1&rel=0` };
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const segments = url.pathname.split("/").filter(Boolean);
      const videoId = host === "player.vimeo.com" ? segments[1] : segments[0];
      if (!videoId || !/^\d+$/.test(videoId)) return { type: "invalid", src: "" };
      return { type: "embed", src: `https://player.vimeo.com/video/${videoId}?controls=1` };
    }

    if (/\.mp4$/i.test(url.pathname)) return { type: "mp4", src: url.toString() };
    return { type: "invalid", src: "" };
  } catch {
    return { type: "invalid", src: "" };
  }
}

function InterfaceWalkthrough() {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<WalkthroughExample>("normal");
  const examples: { id: WalkthroughExample; label: string; title: string; detail: string }[] = [
    { id: "normal", label: t("home.walkthrough.normal"), title: t("home.walkthrough.normalTitle"), detail: t("home.walkthrough.normalBody") },
    { id: "disease", label: t("home.walkthrough.disease"), title: t("home.walkthrough.diseaseTitle"), detail: t("home.walkthrough.diseaseBody") },
    { id: "low", label: t("home.walkthrough.low"), title: t("home.walkthrough.lowTitle"), detail: t("home.walkthrough.lowBody") },
  ];
  const active = examples.find((example) => example.id === selected) ?? examples[0];

  return (
    <section id="interface-walkthrough" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <SectionHeading eyebrow={t("home.walkthrough.eyebrow")} title={t("home.walkthrough.title")} description={t("home.walkthrough.subtitle")} />
        <div className="mx-auto mt-9 max-w-4xl rounded-3xl border border-border bg-card p-4 shadow-soft sm:p-6">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("home.walkthrough.title")}>
            {examples.map((example) => (
              <button
                key={example.id}
                id={`walkthrough-tab-${example.id}`}
                type="button"
                role="tab"
                aria-selected={selected === example.id}
                aria-controls="walkthrough-panel"
                onClick={() => setSelected(example.id)}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-[background-color,color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected === example.id ? "bg-primary text-primary-foreground shadow-soft" : "bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
              >
                {example.label}
              </button>
            ))}
          </div>
          <div className="mt-5 rounded-2xl border border-border bg-surface-subtle p-5 sm:p-7" id="walkthrough-panel" role="tabpanel" aria-labelledby={`walkthrough-tab-${selected}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground"><Info className="size-3.5" aria-hidden="true" />{t("home.walkthrough.simulatedLabel")}</span>
              {selected === "low" && <span className="inline-flex items-center gap-2 rounded-full bg-warning-surface px-3 py-1.5 text-xs font-semibold text-warning-foreground"><AlertCircle className="size-3.5" aria-hidden="true" />{t("home.walkthrough.alertLabel")}</span>}
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
              <div className="flex size-20 items-center justify-center rounded-2xl border border-border bg-card text-primary"><FileImage className="size-10" aria-hidden="true" /></div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("home.walkthrough.resultLabel")}</p>
                <h3 className="mt-1 text-2xl font-bold text-foreground">{active.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{active.detail}</p>
              </div>
            </div>
            {selected === "low" && <p className="mt-5 rounded-xl border border-warning-foreground/20 bg-warning-surface p-4 text-sm leading-6 text-warning-foreground">{t("home.walkthrough.lowAlert")}</p>}
          </div>
          <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">{t("home.walkthrough.disclaimer")}</p>
        </div>
      </div>
    </section>
  );
}

function SupportedDiseases() {
  const { t } = useLanguage();
  return (
    <section id="supported-diseases" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <SectionHeading eyebrow={t("home.diseases.eyebrow")} title={t("home.diseases.title")} description={t("home.diseases.subtitle")} />
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8">
            <h3 className="flex items-center gap-2 text-lg font-bold text-foreground"><CheckCircle2 className="size-5 text-primary" aria-hidden="true" />{t("home.diseases.supportedHeading")}</h3>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {diseases.map((disease) => {
                const Icon = disease.icon;
                return <div key={disease.key} className="flex items-center gap-2 rounded-xl bg-surface-subtle p-3 text-sm font-medium text-foreground"><Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />{t(disease.key)}</div>;
              })}
            </div>
          </div>
          <div className="rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8">
            <h3 className="flex items-center gap-2 text-lg font-bold text-foreground"><AlertCircle className="size-5 text-warning-foreground" aria-hidden="true" />{t("home.diseases.limitationsHeading")}</h3>
            <ul className="mt-5 space-y-3 text-sm leading-6 text-muted-foreground">
              {["home.diseases.limit.outside", "home.diseases.limit.multiple", "home.diseases.limit.early"].map((key) => <li key={key} className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />{t(key)}</li>)}
            </ul>
            <p className="mt-5 rounded-xl bg-warning-surface p-4 text-sm leading-6 text-warning-foreground">{t("home.diseases.warning")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function FAQ({ modelMode }: { modelMode: "teachable" | "api" }) {
  const { t } = useLanguage();
  const storageAnswer = modelMode === "teachable" ? t("home.faq.a.stored.teachable") : t("home.faq.a.stored.api");
  return (
    <section id="faq" className="scroll-mt-24 bg-surface-subtle px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-4xl">
        <SectionHeading eyebrow={t("home.faq.eyebrow")} title={t("home.faq.title")} description={t("home.faq.subtitle")} />
        <div className="mt-9 space-y-3">
          {faqItems.map(([questionKey, answerKey]) => (
            <details key={questionKey} className="group rounded-2xl border border-border bg-card p-5 shadow-soft">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-foreground marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {t(questionKey)}
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="pt-4 text-sm leading-7 text-muted-foreground">{questionKey === "home.faq.q.stored" ? storageAnswer : t(answerKey)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function MedicalDisclaimer() {
  const { t } = useLanguage();
  return (
    <section id="medical-disclaimer" className="px-4 py-7 sm:px-6">
      <div className="mx-auto flex max-w-7xl items-start gap-4 rounded-2xl border border-primary/20 bg-secondary px-5 py-5 sm:items-center sm:px-7">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-card text-primary"><Stethoscope className="size-5" aria-hidden="true" /></span>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-primary">{t("home.disclaimer.heading")}</p>
          <p className="mt-1 text-sm leading-6 text-secondary-foreground">{t("home.disclaimer.text")}</p>
        </div>
      </div>
    </section>
  );
}

function AboutUs() {
  const { t } = useLanguage();
  return (
    <section id="about-us" className="scroll-mt-24 px-4 py-14 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-7xl rounded-3xl border border-border bg-surface-subtle p-6 sm:p-9">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary">{t("home.about.eyebrow")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground">{t("home.about.title")}</h2>
            <p className="mt-4 max-w-lg text-sm leading-7 text-muted-foreground">{t("home.about.description")}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {team.map((member) => (
              <div key={member.name} className="flex min-w-0 flex-col items-center rounded-2xl border border-border bg-card px-3 py-4 text-center">
                <div className="flex size-14 items-center justify-center rounded-full border border-border bg-secondary text-primary"><UserRound className="size-6" aria-hidden="true" /></div>
                <p className="mt-3 text-xs font-semibold leading-5 text-foreground">{member.name}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{member.department}</p>
                <p className="mt-2 text-[10px] text-muted-foreground">{t("home.about.photoPlaceholder")}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function PortalTeasers() {
  const { t } = useLanguage();
  return (
    <section className="px-4 pb-16 sm:px-6 sm:pb-20">
      <div className="mx-auto grid max-w-7xl gap-4 md:grid-cols-2">
        <TeaserCard icon={BookOpen} title={t("home.teasers.discussions")} description={t("home.teasers.discussionsBody")} href="/portal" action={t("home.teasers.openPortal")} />
        <TeaserCard icon={AlertCircle} title={t("home.teasers.report")} description={t("home.teasers.reportBody")} href="/portal" action={t("home.teasers.reportAction")} />
      </div>
    </section>
  );
}

function TeaserCard({ icon: Icon, title, description, href, action }: { icon: LucideIcon; title: string; description: string; href: string; action: string }) {
  return (
    <Link href={href} className="group flex items-center justify-between gap-5 rounded-2xl border border-border bg-card p-5 shadow-soft transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-7">
      <div className="flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><Icon className="size-5" aria-hidden="true" /></span>
        <div>
          <h3 className="font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">{action}<ArrowUpRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-focus-within:translate-x-0.5 group-focus-within:-translate-y-0.5" aria-hidden="true" /></span>
        </div>
      </div>
    </Link>
  );
}

function SectionHeading({ eyebrow, title, description, align = "center" }: { eyebrow: string; title: string; description: string; align?: "left" | "center" }) {
  return (
    <div className={align === "left" ? "max-w-xl" : "mx-auto max-w-2xl text-center"}>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{title}</h2>
      <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">{description}</p>
    </div>
  );
}
