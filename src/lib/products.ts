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

const P = (en: string, hi: string): P => ({ en, hi });

/** MRP Jewellery (price per piece) */
const MRP_JEWELLERY: P[] = [
  P("Ladies Chain", "लेडीज़ चेन"),
  P("Gents Chain", "जेंट्स चेन"),
  P("Pearl Mala", "मोती माला"),
  P("Pearl Tops", "मोती टॉप्स"),
  P("Mangalsutra", "मंगलसूत्र"),
  P("Tops", "टॉप्स"),
  P("Bracelet", "ब्रेसलेट"),
  P("Kada", "कड़ा"),
  P("Watch", "घड़ी"),
  P("Chain Pendant", "चेन पेंडेंट"),
  P("Pendant", "पेंडेंट"),
  P("Pendant Set", "पेंडेंट सेट"),
  P("Necklace", "नेकलेस"),
  P("Bangles", "चूड़ियाँ"),
  P("Rings", "अंगूठियाँ"),
  P("Anklet", "एंकलेट"),
  P("Payal", "पायल"),
  P("Toe Ring", "बिछिया"),
  P("Thread Payal", "धागा पायल"),
  P("Baby Kada", "बेबी कड़ा"),
  P("Baby Nazariya", "बेबी नज़रिया"),
  P("Baby Pendant Set", "बेबी पेंडेंट सेट"),
  P("Baby Chain Pendant", "बेबी चेन पेंडेंट"),
];

/** Gifting: frames and German silver (sold at MRP) */
const GIFTING: P[] = [
  P("Frame Ganesh Laxmi", "फ्रेम गणेश लक्ष्मी"),
  P("Frame Ganesh Ji", "फ्रेम गणेश जी"),
  P("Frame Laxmi Ji", "फ्रेम लक्ष्मी जी"),
  P("Frame Shreenath Ji", "फ्रेम श्रीनाथ जी"),
  P("Frame Khatushyam Ji", "फ्रेम खाटूश्याम जी"),
  P("Frame Hanuman Ji", "फ्रेम हनुमान जी"),
  P("Frame Kuber", "फ्रेम कुबेर"),
  P("Frame Krishna Ji", "फ्रेम कृष्ण जी"),
  P("Frame Radha Krishna", "फ्रेम राधा कृष्ण"),
  P("Frame Mahaveer Swami", "फ्रेम महावीर स्वामी"),
  P("Dry Fruit Box", "ड्राई फ्रूट बॉक्स"),
  P("Pooja Thali", "पूजा थाली"),
  P("Dinner Set", "डिनर सेट"),
  P("Tray", "ट्रे"),
  P("Tray Bowl Spoon Set", "ट्रे बाउल चम्मच सेट"),
  P("Glass Set", "गिलास सेट"),
  P("Ice Cream Bowl Set", "आइसक्रीम बाउल सेट"),
  P("Tray Bowl Set", "ट्रे बाउल सेट"),
  P("Bowl Spoon Set", "बाउल चम्मच सेट"),
  P("Bottle", "बोतल"),
  P("Bottle Glass Set", "बोतल गिलास सेट"),
  P("Chopda", "चोपड़ा"),
];

/** Zewar: jewellery and murti, (bhav + making) × weight */
const ZEWAR: P[] = [
  P("Baby Kada", "बेबी कड़ा"),
  P("Baby Nazariya", "बेबी नज़रिया"),
  P("Pendant", "पेंडेंट"),
  P("Baby Payal", "बेबी पायल"),
  P("Kada Payal", "कड़ा पायल"),
  P("Payal", "पायल"),
  P("Toe Ring", "बिछिया"),
  P("Bangles", "चूड़ियाँ"),
  P("Ring", "अंगूठी"),
  P("Chain", "चेन"),
  P("Kandora", "कंदोरा"),
  P("Kada", "कड़ा"),
  P("Bracelet", "ब्रेसलेट"),
  P("Handmade Payal", "हैंडमेड पायल"),
  P("Murti Ganesh Laxmi", "मूर्ति गणेश लक्ष्मी"),
  P("Murti Ganesh Ji", "मूर्ति गणेश जी"),
  P("Murti Laxmi Ji", "मूर्ति लक्ष्मी जी"),
  P("Murti Kuber", "मूर्ति कुबेर"),
  P("Murti Mahaveer Swami", "मूर्ति महावीर स्वामी"),
  P("Murti Krishna Ji", "मूर्ति कृष्ण जी"),
  P("Murti Radha Krishna", "मूर्ति राधा कृष्ण"),
  P("Murti Hanuman Ji", "मूर्ति हनुमान जी"),
  P("Murti Khatushyam Ji", "मूर्ति खाटूश्याम जी"),
  P("Murti Shreenath Ji", "मूर्ति श्रीनाथ जी"),
];

/** 999 pure silver murti: MRP or (bhav + making) × weight, chosen per item */
const MURTI_999: P[] = [
  P("Laxmi Ganesh", "लक्ष्मी गणेश"),
  P("Ganesh Ji", "गणेश जी"),
  P("Laxmi Ji", "लक्ष्मी जी"),
  P("Kuber", "कुबेर"),
  P("Radha Krishna", "राधा कृष्ण"),
  P("Krishna", "कृष्ण"),
  P("Hanuman Ji", "हनुमान जी"),
  P("Shreenath Ji", "श्रीनाथ जी"),
  P("Khatushyam Ji", "खाटूश्याम जी"),
  P("Mahaveer Swami", "महावीर स्वामी"),
  P("Shiv Pariwar", "शिव परिवार"),
  P("Ram Ji", "राम जी"),
  P("Ram Darbar", "राम दरबार"),
  P("Durga Maa", "दुर्गा माँ"),
  P("Shiv Ji", "शिव जी"),
  P("Panchmukhi Hanuman Ji", "पंचमुखी हनुमान जी"),
  P("Cow with Calf", "गाय बछड़ा"),
];

/** Bartan: (bhav + making) × weight */
const BARTAN: P[] = [
  P("Glass", "गिलास"),
  P("Katori", "कटोरी"),
  P("Spoon", "चम्मच"),
  P("Thali", "थाली"),
  P("Deepak", "दीपक"),
  P("Agarbatti Stand", "अगरबत्ती स्टैंड"),
  P("Ghanti", "घंटी"),
  P("Dibbi", "डिब्बी"),
  P("Fish", "मछली"),
  P("Elephant", "हाथी"),
  P("Cow with Calf", "गाय बछड़ा"),
  P("Swastik", "स्वास्तिक"),
  P("Pagle", "पगले"),
  P("Gunguru", "घुंघरू"),
];

/** Gold foil (sold at MRP) */
const GOLD_FOIL: P[] = [
  P("Laxmi Ji", "लक्ष्मी जी"),
  P("Ganesh Ji", "गणेश जी"),
  P("Laxmi Ganesh", "लक्ष्मी गणेश"),
  P("Khatushyam Ji", "खाटूश्याम जी"),
  P("Radha Krishna", "राधा कृष्ण"),
  P("Krishna Ji", "कृष्ण जी"),
  P("Hanuman Ji", "हनुमान जी"),
  P("Shreenath Ji", "श्रीनाथ जी"),
  P("Durga Maa", "दुर्गा माँ"),
  P("Peacock", "मोर"),
  P("Ram Pariwar", "राम परिवार"),
  P("Shiv Pariwar", "शिव परिवार"),
  P("Shiv Ji", "शिव जी"),
  P("Pen Box with Frame", "पेन बॉक्स फ्रेम के साथ"),
  P("Tortoise", "कछुआ"),
  P("Cow with Calf", "गाय बछड़ा"),
  P("Tea Cup Set", "टी कप सेट"),
  P("Juice Glass", "जूस गिलास"),
  P("Wine Glass", "वाइन गिलास"),
  P("Bowl Set", "बाउल सेट"),
  P("Elephant with Frames", "हाथी फ्रेम के साथ"),
  P("Elephant", "हाथी"),
  P("Horse", "घोड़ा"),
  P("Keychain", "चाबी का छल्ला"),
  P("Pen with Cards", "पेन कार्ड के साथ"),
];

/** silver coins, (bhav + making) × weight */
const COINS: P[] = [
  P("Coin 5 g", "सिक्का 5 ग्राम"),
  P("Coin 10 g", "सिक्का 10 ग्राम"),
  P("Coin 20 g", "सिक्का 20 ग्राम"),
  P("Coin 50 g", "सिक्का 50 ग्राम"),
  P("Coin 100 g", "सिक्का 100 ग्राम"),
];

/** typed on the bill only */
const REPAIR: P[] = [P("Repairing", "रिपेयरिंग"), P("Other value", "अन्य")];

/** ready-made item lists of the first segments; new segments start empty and the shop adds its own */
export const PRESET_PRODUCTS: Record<string, P[]> = {
  "925": STERLING,
  mrp: MRP_JEWELLERY,
  gifting: GIFTING,
  jhewar: ZEWAR,
  murti: MURTI_999,
  bartan: BARTAN,
  gold: GOLD_FOIL,
  coin: COINS,
  repair: REPAIR,
};

/** the coin weight in a coin product name ("Coin 10 g" → 10) */
export function coinGrams(name: string): number | null {
  const m = name.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gram)/i);
  return m ? Number(m[1]) : null;
}

/** names from the earlier starter lists, so bills already made with them still show in Hindi */
const OLD_NAMES: P[] = [
  { en: "999 Coin 5 gm", hi: "999 सिक्का 5 ग्राम" },
  { en: "999 Coin 10 gm", hi: "999 सिक्का 10 ग्राम" },
  { en: "999 Coin 20 gm", hi: "999 सिक्का 20 ग्राम" },
  { en: "999 Coin 50 gm", hi: "999 सिक्का 50 ग्राम" },
  { en: "999 Coin 100 gm", hi: "999 सिक्का 100 ग्राम" },
  { en: "Bowl Tray Set", hi: "बाउल ट्रे सेट" },
  { en: "Baby Kandora", hi: "बेबी कंदोरा" },
  { en: "Gents Kada", hi: "जेंट्स कड़ा" },
  { en: "Nose pin", hi: "नथ" },
  { en: "Earrings", hi: "कान की बाली" },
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
export function productOptions(type: string, extra: string[], lang: Lang): ProductOption[] {
  const presets = PRESET_PRODUCTS[type] ?? [];
  const seen = new Set(presets.map((p) => p.en.toLowerCase()));
  return [
    ...presets.map((p) => ({ name: p.en, label: p[lang], custom: false })),
    ...extra
      .filter((e) => e && !seen.has(e.toLowerCase()))
      .map((e) => ({ name: e, label: e, custom: true })),
  ];
}

/** ready-made items of a segment (none for segments made in Settings) */
export const presetsOf = (type: string): P[] => PRESET_PRODUCTS[type] ?? [];

/** display name of a stored product (presets are stored in English) */
export function productLabel(name: string, lang: Lang) {
  if (lang === "en") return name;
  for (const list of [...Object.values(PRESET_PRODUCTS), OLD_NAMES]) {
    const p = list.find((x) => x.en.toLowerCase() === name.toLowerCase());
    if (p) return p.hi;
  }
  return name;
}
