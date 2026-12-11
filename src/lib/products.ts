import type { BillType } from "./billing";
import type { Lang } from "./i18n";

type P = { en: string; hi: string };

const SILVER_JEWELLERY: P[] = [
  { en: "Payal", hi: "पायल" },
  { en: "Bichhiya", hi: "बिछिया" },
  { en: "Kada", hi: "कड़ा" },
  { en: "Bangle", hi: "चूड़ी" },
  { en: "Bracelet", hi: "ब्रेसलेट" },
  { en: "Ring", hi: "अंगूठी" },
  { en: "Chain", hi: "चेन" },
  { en: "Pendant", hi: "पेंडेंट" },
  { en: "Necklace", hi: "हार" },
  { en: "Earrings", hi: "कान की बाली" },
  { en: "Jhumka", hi: "झुमके" },
  { en: "Kamarband", hi: "कमरबंद" },
  { en: "Kids Kada", hi: "बच्चों का कड़ा" },
];

/** starting product list for each type; the shop adds its own from the bill screen */
export const PRESET_PRODUCTS: Record<BillType, P[]> = {
  "925": SILVER_JEWELLERY,
  jhewar: SILVER_JEWELLERY,
  gifting: [
    { en: "Coin", hi: "सिक्का" },
    { en: "Glass", hi: "गिलास" },
    { en: "Bowl", hi: "कटोरी" },
    { en: "Plate", hi: "थाली" },
    { en: "Spoon", hi: "चम्मच" },
    { en: "Idol", hi: "मूर्ति" },
    { en: "Diya", hi: "दीपक" },
    { en: "Pooja Thali", hi: "पूजा थाली" },
    { en: "Lota", hi: "लोटा" },
    { en: "Rakhi", hi: "राखी" },
  ],
  mrp: [],
  gold: [
    { en: "Ring", hi: "अंगूठी" },
    { en: "Chain", hi: "चेन" },
    { en: "Earrings", hi: "कान की बाली" },
    { en: "Nose pin", hi: "नथ" },
    { en: "Mangalsutra", hi: "मंगलसूत्र" },
    { en: "Pendant", hi: "पेंडेंट" },
  ],
};

export type ProductOption = { name: string; label: string; custom: boolean };

/** presets + the shop's own products for one type, shown in the viewer's language */
export function productOptions(type: BillType, extra: string[], lang: Lang): ProductOption[] {
  const presets = PRESET_PRODUCTS[type] ?? [];
  const seen = new Set(presets.map((p) => p.en.toLowerCase()));
  return [
    ...presets.map((p) => ({ name: p.en, label: p[lang], custom: false })),
    ...extra
      .filter((e) => e && !seen.has(e.toLowerCase()))
      .map((e) => ({ name: e, label: e, custom: true })),
  ];
}

/** display name of a stored product (presets are stored in English) */
export function productLabel(name: string, lang: Lang) {
  if (lang === "en") return name;
  for (const list of Object.values(PRESET_PRODUCTS)) {
    const p = list.find((x) => x.en.toLowerCase() === name.toLowerCase());
    if (p) return p.hi;
  }
  return name;
}
