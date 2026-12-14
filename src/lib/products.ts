import type { BillType } from "./billing";
import type { Lang } from "./i18n";

type P = { en: string; hi: string };

/** 92.5 Sterling Silver list sent by the shop (Dec 2026) */
const STERLING: P[] = [
  { en: "Ladies Bracelet", hi: "लेडीज़ ब्रेसलेट" },
  { en: "Gents Bracelet", hi: "जेंट्स ब्रेसलेट" },
  { en: "Ladies Kada", hi: "लेडीज़ कड़ा" },
  { en: "Gents Kada", hi: "जेंट्स कड़ा" },
  { en: "Gents Ring", hi: "जेंट्स अंगूठी" },
  { en: "Ladies Ring", hi: "लेडीज़ अंगूठी" },
  { en: "Gents Chain", hi: "जेंट्स चेन" },
  { en: "Ladies Chain", hi: "लेडीज़ चेन" },
  { en: "Chain Pendant", hi: "चेन पेंडेंट" },
  { en: "Pendant Set", hi: "पेंडेंट सेट" },
  { en: "Necklace Set", hi: "नेकलेस सेट" },
  { en: "Payal", hi: "पायल" },
  { en: "Toe Ring", hi: "बिछिया" },
  { en: "Anklet", hi: "एंकलेट" },
  { en: "Thread Payal", hi: "धागा पायल" },
  { en: "Baby Nazariya", hi: "बेबी नज़रिया" },
  { en: "Baby Kada", hi: "बेबी कड़ा" },
  { en: "Baby Pendant Set", hi: "बेबी पेंडेंट सेट" },
  { en: "Baby Chain", hi: "बेबी चेन" },
  { en: "Pendant", hi: "पेंडेंट" },
  { en: "Tops", hi: "टॉप्स" },
  { en: "Earrings", hi: "ईयररिंग्स" },
  { en: "Bangles", hi: "चूड़ियाँ" },
  { en: "Pearl Mala", hi: "मोती माला" },
  { en: "Ladies Watch", hi: "लेडीज़ घड़ी" },
  { en: "Nose Pin", hi: "नोज़ पिन" },
];

/** Zewar list */
const ZEWAR: P[] = [
  { en: "Chain", hi: "चेन" },
  { en: "Toe Ring", hi: "बिछिया" },
  { en: "Payal", hi: "पायल" },
  { en: "Baby Kada", hi: "बेबी कड़ा" },
  { en: "Baby Payal", hi: "बेबी पायल" },
  { en: "Kada", hi: "कड़ा" },
  { en: "Baby Kandora", hi: "बेबी कंदोरा" },
  { en: "Handmade Payal", hi: "हैंडमेड पायल" },
  { en: "Pendant", hi: "पेंडेंट" },
  { en: "Gents Kada", hi: "जेंट्स कड़ा" },
  { en: "Bangles", hi: "चूड़ियाँ" },
  { en: "Ring", hi: "अंगूठी" },
  { en: "Bracelet", hi: "ब्रेसलेट" },
];

/** Zewar Bartan, Zewar Murti and 999 Silver Coin lists */
const GIFTING: P[] = [
  { en: "Glass", hi: "गिलास" },
  { en: "Katori", hi: "कटोरी" },
  { en: "Spoon", hi: "चम्मच" },
  { en: "Deepak", hi: "दीपक" },
  { en: "Agarbatti Stand", hi: "अगरबत्ती स्टैंड" },
  { en: "Thali", hi: "थाली" },
  { en: "Ghanti", hi: "घंटी" },
  { en: "Dibbi", hi: "डिब्बी" },
  { en: "Fish", hi: "मछली" },
  { en: "Tortoise", hi: "कछुआ" },
  { en: "Cow with Calf", hi: "गाय बछड़ा" },
  { en: "Elephant", hi: "हाथी" },
  { en: "Gunguru", hi: "घुंघरू" },
  { en: "Swastik", hi: "स्वास्तिक" },
  { en: "Pagle", hi: "पगले" },
  { en: "Ganesh Laxmi", hi: "गणेश लक्ष्मी" },
  { en: "Ganesh Ji", hi: "गणेश जी" },
  { en: "Laxmi Ji", hi: "लक्ष्मी जी" },
  { en: "Krishna Ji", hi: "कृष्ण जी" },
  { en: "999 Coin 5 gm", hi: "999 सिक्का 5 ग्राम" },
  { en: "999 Coin 10 gm", hi: "999 सिक्का 10 ग्राम" },
  { en: "999 Coin 20 gm", hi: "999 सिक्का 20 ग्राम" },
  { en: "999 Coin 50 gm", hi: "999 सिक्का 50 ग्राम" },
  { en: "999 Coin 100 gm", hi: "999 सिक्का 100 ग्राम" },
];

/** German Silver list (sold at MRP) */
const GERMAN_SILVER: P[] = [
  { en: "Dry Fruit Box", hi: "ड्राई फ्रूट बॉक्स" },
  { en: "Dinner Set", hi: "डिनर सेट" },
  { en: "Pooja Thali", hi: "पूजा थाली" },
  { en: "Bowl Tray Set", hi: "बाउल ट्रे सेट" },
  { en: "Glass Set", hi: "गिलास सेट" },
  { en: "Tray Bowl Spoon Set", hi: "ट्रे बाउल चम्मच सेट" },
  { en: "Chopda", hi: "चोपड़ा" },
  { en: "Bottle Glass Set", hi: "बोतल गिलास सेट" },
  { en: "Bottle", hi: "बोतल" },
  { en: "Ice Cream Bowl Set", hi: "आइसक्रीम बाउल सेट" },
];

/** starting product list for each type; the shop adds its own from the bill screen */
export const PRESET_PRODUCTS: Record<BillType, P[]> = {
  "925": STERLING,
  jhewar: ZEWAR,
  gifting: GIFTING,
  mrp: GERMAN_SILVER,
  gold: [
    { en: "Ring", hi: "अंगूठी" },
    { en: "Chain", hi: "चेन" },
    { en: "Earrings", hi: "कान की बाली" },
    { en: "Nose pin", hi: "नथ" },
    { en: "Mangalsutra", hi: "मंगलसूत्र" },
    { en: "Pendant", hi: "पेंडेंट" },
  ],
};

/** names from the earlier starter lists, so bills already made with them still show in Hindi */
const OLD_NAMES: P[] = [
  { en: "Bichhiya", hi: "बिछिया" },
  { en: "Bangle", hi: "चूड़ी" },
  { en: "Necklace", hi: "हार" },
  { en: "Jhumka", hi: "झुमके" },
  { en: "Kamarband", hi: "कमरबंद" },
  { en: "Kids Kada", hi: "बच्चों का कड़ा" },
  { en: "Coin", hi: "सिक्का" },
  { en: "Bowl", hi: "कटोरी" },
  { en: "Plate", hi: "थाली" },
  { en: "Idol", hi: "मूर्ति" },
  { en: "Diya", hi: "दीपक" },
  { en: "Lota", hi: "लोटा" },
  { en: "Rakhi", hi: "राखी" },
];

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
  for (const list of [...Object.values(PRESET_PRODUCTS), OLD_NAMES]) {
    const p = list.find((x) => x.en.toLowerCase() === name.toLowerCase());
    if (p) return p.hi;
  }
  return name;
}
