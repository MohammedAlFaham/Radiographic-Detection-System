import type { LanguageOption } from "./types";

export const LANGUAGES: LanguageOption[] = [
  { code: "en", englishName: "English", nativeName: "English", direction: "ltr", fontFamily: "Inter" },
  { code: "hi", englishName: "Hindi", nativeName: "हिन्दी", direction: "ltr", fontFamily: "Noto Sans Devanagari" },
  { code: "as", englishName: "Assamese", nativeName: "অসমীয়া", direction: "ltr", fontFamily: "Noto Sans Bengali" },
  { code: "bn", englishName: "Bengali", nativeName: "বাংলা", direction: "ltr", fontFamily: "Noto Sans Bengali" },
  { code: "brx", englishName: "Bodo", nativeName: "बड़ो", direction: "ltr", fontFamily: "Noto Sans Devanagari" },
  { code: "doi", englishName: "Dogri", nativeName: "डोगरी", direction: "ltr", fontFamily: "Noto Sans Devanagari" },
  { code: "gu", englishName: "Gujarati", nativeName: "ગુજરાતી", direction: "ltr", fontFamily: "Noto Sans Gujarati" },
  { code: "kn", englishName: "Kannada", nativeName: "ಕನ್ನಡ", direction: "ltr", fontFamily: "Noto Sans Kannada" },
  { code: "ks", englishName: "Kashmiri", nativeName: "کٲشُر", direction: "rtl", fontFamily: "Noto Sans Arabic" },
  { code: "kok", englishName: "Konkani", nativeName: "कोंकणी", direction: "ltr", fontFamily: "Noto Sans Devanagari" },
  { code: "mai", englishName: "Maithili", nativeName: "मैथिली", direction: "ltr", fontFamily: "Noto Sans Devanagari" },
  { code: "ml", englishName: "Malayalam", nativeName: "മലയാളം", direction: "ltr", fontFamily: "Noto Sans Malayalam" },
  { code: "mni", englishName: "Manipuri (Meitei)", nativeName: "ꯃꯩꯇꯩꯂꯣꯟ", direction: "ltr", fontFamily: "Noto Sans Meetei Mayek" },
  { code: "mr", englishName: "Marathi", nativeName: "मराठी", direction: "ltr", fontFamily: "Noto Sans Devanagari" },
  { code: "ne", englishName: "Nepali", nativeName: "नेपाली", direction: "ltr", fontFamily: "Noto Sans Devanagari" },
  { code: "or", englishName: "Odia", nativeName: "ଓଡ଼ିଆ", direction: "ltr", fontFamily: "Noto Sans Odia" },
  { code: "pa", englishName: "Punjabi", nativeName: "ਪੰਜਾਬੀ", direction: "ltr", fontFamily: "Noto Sans Gurmukhi" },
  { code: "sa", englishName: "Sanskrit", nativeName: "संस्कृतम्", direction: "ltr", fontFamily: "Noto Sans Devanagari" },
  { code: "sat", englishName: "Santali", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ", direction: "ltr", fontFamily: "Noto Sans Ol Chiki" },
  { code: "sd", englishName: "Sindhi", nativeName: "سنڌي", direction: "rtl", fontFamily: "Noto Sans Arabic" },
  { code: "ta", englishName: "Tamil", nativeName: "தமிழ்", direction: "ltr", fontFamily: "Noto Sans Tamil" },
  { code: "te", englishName: "Telugu", nativeName: "తెలుగు", direction: "ltr", fontFamily: "Noto Sans Telugu" },
  { code: "ur", englishName: "Urdu", nativeName: "اردو", direction: "rtl", fontFamily: "Noto Sans Arabic" },
];

export const DEFAULT_LANGUAGE = "en" as const;
export const LANGUAGE_STORAGE_KEY = "neuroforge-language";
