"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { LanguageDropdown } from "@/components/shared/LanguageDropdown";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { PublicNav } from "@/components/layout/PublicNav";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ScanLine } from "lucide-react";

export function PublicLayoutClient({ children, user }: { children: ReactNode; user: { fullName: string; isAdmin: boolean } | null }) {
  const { t } = useLanguage();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 shadow-[0_1px_0_var(--border)] backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex max-w-72 items-center gap-2.5 text-sm font-semibold leading-tight text-foreground sm:text-base">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><ScanLine className="size-5" aria-hidden="true" /></span>
            <span>{t("brand.name")}</span>
          </Link>
          <nav className="hidden items-center gap-4 xl:flex" aria-label="Primary navigation">
            <PublicNav />
          </nav>
          <div className="hidden items-center gap-2 xl:flex">
            <LanguageDropdown />
            <ThemeToggle />
            <AuthLinks user={user} />
          </div>
          <details className="relative xl:hidden">
            <summary className="flex min-h-10 cursor-pointer list-none items-center rounded-xl border border-border px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {t("common.menu")}
            </summary>
            <div className="absolute right-0 top-12 z-50 flex w-72 flex-col gap-2 rounded-2xl border border-border bg-card p-4 shadow-soft">
              <PublicNav mobile />
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                <LanguageDropdown />
                <ThemeToggle />
              </div>
              <AuthLinks stacked user={user} />
            </div>
          </details>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-border bg-surface-subtle">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="font-semibold text-foreground">{t("brand.name")}</p>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{t("footer.screeningDescription")}</p>
            <p className="mt-3 max-w-md text-xs leading-5 text-muted-foreground">{t("footer.privacyNote")}</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{t("footer.quickLinks")}</p>
            <div className="mt-3 flex flex-col items-start gap-2 text-sm text-muted-foreground">
              <Link href="/#home" className="nf-nav-link hover:text-primary">{t("nav.home")}</Link>
              <Link href="/#how-it-works" className="nf-nav-link hover:text-primary">{t("nav.howItWorks")}</Link>
              <Link href="/#demo-video" className="nf-nav-link hover:text-primary">{t("nav.demoVideo")}</Link>
              <Link href="/#try-ai-model" className="nf-nav-link hover:text-primary">{t("nav.tryAIModel")}</Link>
              <Link href="/#supported-diseases" className="nf-nav-link hover:text-primary">{t("nav.supportedDiseases")}</Link>
              <Link href="/#faq" className="nf-nav-link hover:text-primary">{t("nav.faq")}</Link>
              <Link href="/terms" className="nf-nav-link hover:text-primary">{t("footer.terms")}</Link>
              <Link href="/privacy" className="nf-nav-link hover:text-primary">{t("footer.privacy")}</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{t("footer.contactLabel")}</p>
            <p className="mt-3 text-sm text-muted-foreground">{t("footer.contactPlaceholder")}</p>
            <Link href="/admin" className="nf-nav-link mt-4 text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline">{t("footer.admin")}</Link>
          </div>
        </div>
        <div className="border-t border-border px-5 py-4 text-center text-xs text-muted-foreground">
          {t("footer.copyright")}
        </div>
      </footer>
    </div>
  );
}

function AuthLinks({ stacked = false, user }: { stacked?: boolean; user: { fullName: string; isAdmin: boolean } | null }) {
  const { t } = useLanguage();
  return (
    <div className={stacked ? "flex flex-col gap-2 border-t border-border pt-2" : "flex items-center gap-2"}>
      {user ? (
        <Link className="nf-hover-scale rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-soft transition-[transform,opacity,box-shadow] duration-200 hover:scale-[1.03] hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href="/portal">{t("nav.openPortal")}</Link>
      ) : (
        <>
          <Link className="nf-nav-link rounded-xl px-3 py-2 text-sm font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href="/login">{t("nav.login")}</Link>
          <Link className="nf-hover-scale rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-soft transition-[transform,opacity,box-shadow] duration-200 hover:scale-[1.03] hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href="/register">{t("nav.register")}</Link>
        </>
      )}
    </div>
  );
}
