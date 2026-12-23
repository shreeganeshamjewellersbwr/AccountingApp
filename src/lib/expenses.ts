import { rs, rs2 } from "./format";

/** paise shown only when there are any: ₹20, ₹150.50 */
export const rupees = (n: number) => (Number.isInteger(Math.round(n * 100) / 100) ? rs(n) : rs2(n));

/** quick choices for the owner's daily expenses; anything else can be typed */
export const EXPENSE_PRESETS = [
  { id: "Chai", hi: "चाय" },
  { id: "Coffee", hi: "कॉफ़ी" },
  { id: "Juice", hi: "जूस" },
  { id: "Snacks", hi: "नाश्ता" },
  { id: "Water", hi: "पानी" },
  { id: "Auto", hi: "ऑटो" },
  { id: "Petrol", hi: "पेट्रोल" },
  { id: "Courier", hi: "कूरियर" },
  { id: "Cleaning", hi: "सफ़ाई" },
] as const;

export function expenseLabel(category: string, lang: string): string {
  const p = EXPENSE_PRESETS.find((x) => x.id.toLowerCase() === category.toLowerCase());
  return p ? (lang === "hi" ? p.hi : p.id) : category;
}
