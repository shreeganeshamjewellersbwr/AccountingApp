import type { Lang } from "./i18n";

type Cat = { en: string; hi: string };

/**
 * Preset item categories from SPEC.md, grouped for the picker. Items store the
 * English name; Hindi is shown when the viewer uses Hindi. The shop can add more
 * (stored exactly as typed).
 */
export const CATEGORY_GROUPS: { title: Cat; items: Cat[] }[] = [
  {
    title: { en: "Feet", hi: "पैर" },
    items: [
      { en: "Payal", hi: "पायल" },
      { en: "Payjeb", hi: "पायजेब" },
      { en: "Bichhiya", hi: "बिछिया" },
      { en: "Ghungroo", hi: "घुंघरू" },
    ],
  },
  {
    title: { en: "Hands", hi: "हाथ" },
    items: [
      { en: "Kada", hi: "कड़ा" },
      { en: "Kadi", hi: "कड़ी" },
      { en: "Bangle", hi: "चूड़ी" },
      { en: "Kangan", hi: "कंगन" },
      { en: "Bracelet", hi: "ब्रेसलेट" },
      { en: "Ring", hi: "अंगूठी" },
      { en: "Hathphool", hi: "हथफूल" },
      { en: "Bajuband", hi: "बाजूबंद" },
    ],
  },
  {
    title: { en: "Neck & ears", hi: "गला व कान" },
    items: [
      { en: "Chain", hi: "चेन" },
      { en: "Necklace", hi: "हार" },
      { en: "Mangalsutra", hi: "मंगलसूत्र" },
      { en: "Pendant", hi: "पेंडेंट" },
      { en: "Locket", hi: "लॉकेट" },
      { en: "Hansli", hi: "हंसली" },
      { en: "Jhumka", hi: "झुमके" },
      { en: "Tops", hi: "टॉप्स" },
      { en: "Bali", hi: "बाली" },
      { en: "Nath", hi: "नथ" },
      { en: "Maang Tikka", hi: "मांग टीका" },
    ],
  },
  {
    title: { en: "Waist", hi: "कमर" },
    items: [
      { en: "Kamarband", hi: "कमरबंद" },
      { en: "Tagdi", hi: "तगड़ी" },
      { en: "Kardhani", hi: "करधनी" },
    ],
  },
  {
    title: { en: "Kids", hi: "बच्चों के" },
    items: [
      { en: "Kids Kada", hi: "बच्चों का कड़ा" },
      { en: "Nazariya", hi: "नज़रिया" },
      { en: "Jhunjhuna", hi: "झुनझुना" },
    ],
  },
  {
    title: { en: "Coins & bullion", hi: "सिक्का / बुलियन" },
    items: [
      { en: "Coin", hi: "सिक्का" },
      { en: "Biscuit / Bar", hi: "बिस्किट / सिल्ली" },
    ],
  },
  {
    title: { en: "Pooja & utensils", hi: "पूजा व बर्तन" },
    items: [
      { en: "Idol", hi: "मूर्ति" },
      { en: "Diya", hi: "दीपक" },
      { en: "Pooja Thali", hi: "पूजा थाली" },
      { en: "Bell", hi: "घंटी" },
      { en: "Glass", hi: "गिलास" },
      { en: "Bowl", hi: "कटोरी" },
      { en: "Plate", hi: "थाली" },
      { en: "Spoon", hi: "चम्मच" },
      { en: "Lota", hi: "लोटा" },
      { en: "Rakhi", hi: "राखी" },
    ],
  },
  {
    title: { en: "Other", hi: "अन्य" },
    items: [{ en: "Other", hi: "अन्य" }],
  },
];

const ALL: Cat[] = CATEGORY_GROUPS.flatMap((g) => g.items);

/** the stored (English) names of the preset categories */
export const PRESET_CATEGORIES = ALL.map((c) => c.en);

const byName = new Map<string, Cat>();
for (const c of ALL) {
  byName.set(c.en.toLowerCase(), c);
  byName.set(c.hi, c);
}

/** display name of a stored category in the viewer's language */
export function catLabel(name: string | null | undefined, lang: Lang): string {
  if (!name) return "";
  const c = byName.get(name) ?? byName.get(name.toLowerCase());
  return c ? c[lang] : name;
}

/** the stored name of a preset category typed in either language, or null */
export function presetCategory(name: string): string | null {
  const c = byName.get(name.trim()) ?? byName.get(name.trim().toLowerCase());
  return c ? c.en : null;
}

/** stored names of preset categories whose English or Hindi name contains q */
export function categoriesMatching(q: string): string[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return ALL.filter((c) => c.en.toLowerCase().includes(s) || c.hi.includes(s)).map((c) => c.en);
}

export function allCategories(extra: string[] = []): string[] {
  const seen = new Set(PRESET_CATEGORIES.map((c) => c.toLowerCase()));
  return [...PRESET_CATEGORIES, ...extra.filter((c) => c && !seen.has(c.toLowerCase()))];
}
