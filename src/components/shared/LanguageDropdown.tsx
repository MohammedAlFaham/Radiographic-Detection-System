"use client";

import { LANGUAGES } from "@/i18n/languages";
import { useLanguage } from "@/components/providers/LanguageProvider";

export function LanguageDropdown() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <label className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm text-foreground">
      <span className="sr-only">{t("common.language")}</span>
      <select
        value={language}
        onChange={(event) => setLanguage(event.target.value as (typeof LANGUAGES)[number]["code"])}
        className="max-w-44 cursor-pointer bg-transparent py-2 outline-none"
        aria-label={t("common.language")}
      >
        {LANGUAGES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.nativeName} — {item.englishName}
          </option>
        ))}
      </select>
    </label>
  );
}
