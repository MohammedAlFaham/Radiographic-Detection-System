import en from "./en";
import hi from "./hi";
import as from "./as";
import bn from "./bn";
import brx from "./brx";
import doi from "./doi";
import gu from "./gu";
import kn from "./kn";
import ks from "./ks";
import kok from "./kok";
import mai from "./mai";
import ml from "./ml";
import mni from "./mni";
import mr from "./mr";
import ne from "./ne";
import or from "./or";
import pa from "./pa";
import sa from "./sa";
import sat from "./sat";
import sd from "./sd";
import ta from "./ta";
import te from "./te";
import ur from "./ur";

import type { LanguageCode, TranslationDictionary } from "../types";

export const dictionaries: Record<LanguageCode, TranslationDictionary> = {
  en,
  hi,
  as,
  bn,
  brx,
  doi,
  gu,
  kn,
  ks,
  kok,
  mai,
  ml,
  mni,
  mr,
  ne,
  or,
  pa,
  sa,
  sat,
  sd,
  ta,
  te,
  ur,
};
