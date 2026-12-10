"use client";

import Link from "next/link";
import { useLanguage } from "@/components/providers/LanguageProvider";

const items = [
  ["nav.home", "/#home"], ["nav.howItWorks", "/#how-it-works"], ["nav.demoVideo", "/#demo-video"],
  ["nav.tryAIModel", "/#try-ai-model"], ["nav.supportedDiseases", "/#supported-diseases"],
  ["nav.faq", "/#faq"], ["nav.aboutUs", "/#about-us"],
] as const;

export function PublicNav({ mobile = false }: { mobile?: boolean }) {
  const { t } = useLanguage();
  return (
    <>
      {items.map(([key, href]) => (
        <Link key={key} href={href} className={mobile ? "nf-nav-link rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted" : "nf-nav-link whitespace-nowrap text-xs font-medium text-muted-foreground transition-colors duration-200 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:text-sm"}>
          {t(key)}
        </Link>
      ))}
    </>
  );
}
