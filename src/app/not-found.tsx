"use client";

import Link from "next/link";
import { useLanguage } from "@/components/providers/LanguageProvider";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-start justify-center px-6 py-16">
      <p className="text-sm font-semibold text-primary">404</p>
      <h1 className="mt-3 text-3xl font-semibold">{t("page.notFound.title")}</h1>
      <p className="mt-3 text-muted-foreground">{t("page.notFound.description")}</p>
      <Link href="/" className="mt-6 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{t("page.notFound.back")}</Link>
    </main>
  );
}
