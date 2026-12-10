export type LanguageCode =
  | "en" | "hi" | "as" | "bn" | "brx" | "doi" | "gu" | "kn" | "ks"
  | "kok" | "mai" | "ml" | "mni" | "mr" | "ne" | "or" | "pa" | "sa"
  | "sat" | "sd" | "ta" | "te" | "ur";

export type TranslationDictionary = Record<string, string>;

export type LanguageDirection = "ltr" | "rtl";

export type LanguageOption = {
  code: LanguageCode;
  englishName: string;
  nativeName: string;
  direction: LanguageDirection;
  fontFamily: string;
};
