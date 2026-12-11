/**
 * Two-language UI: English (default) and Hindi.
 *
 * Strings stay next to the code as pairs: t("New bill", "नया बिल").
 * Server code gets `t` from getT() (src/server/i18n.ts); client components
 * from useT() (src/components/lang.tsx). Printed bills and labels use the
 * shop's print language instead of the viewer's.
 */
export type Lang = "en" | "hi";
export type T = (en: string, hi: string) => string;

const EN: T = (en) => en;
const HI: T = (_en, hi) => hi;

export function makeT(lang: Lang): T {
  return lang === "hi" ? HI : EN;
}

export function asLang(v: unknown): Lang {
  return v === "hi" ? "hi" : "en";
}

export const LANG_NAMES: Record<Lang, string> = { en: "English", hi: "हिन्दी" };
