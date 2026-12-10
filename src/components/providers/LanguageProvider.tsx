"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DEFAULT_LANGUAGE, LANGUAGES, LANGUAGE_STORAGE_KEY } from "@/i18n/languages";
import { dictionaries } from "@/i18n/dictionaries";
import type { LanguageCode } from "@/i18n/types";

type LanguageContextValue = {
  language: LanguageCode;
  setLanguage: (language: LanguageCode) => void;
  direction: "ltr" | "rtl";
  t: (key: string) => string;
  ready: boolean;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function isLanguageCode(value: string): value is LanguageCode {
  return LANGUAGES.some((language) => language.code === value);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved && isLanguageCode(saved)) setLanguage(saved);
    } catch {
      // Storage may be unavailable; English remains the safe default.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const option = LANGUAGES.find((item) => item.code === language);
    const direction = option?.direction ?? "ltr";
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
    document.documentElement.dataset.language = language;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // The language still works for this session if storage is blocked.
    }
  }, [language, ready]);

  const dictionary = useMemo(
    () => ({ ...dictionaries.en, ...dictionaries[language] }),
    [language],
  );
  const t = useCallback((key: string) => dictionary[key] ?? key, [dictionary]);
  const direction = LANGUAGES.find((item) => item.code === language)?.direction ?? "ltr";

  const value = useMemo(
    () => ({ language, setLanguage, direction, t, ready }),
    [language, direction, t, ready],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}
