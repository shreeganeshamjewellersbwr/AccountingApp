/** what can be printed on a label; the shop picks which */
export const LABEL_FIELDS = [
  { id: "shop", en: "Shop name", hi: "दुकान का नाम" },
  { id: "type", en: "Type", hi: "प्रकार" },
  { id: "item", en: "Item", hi: "आइटम" },
  { id: "design", en: "Name / design", hi: "नाम / डिज़ाइन" },
  { id: "weight", en: "Net weight", hi: "नेट वज़न" },
  { id: "gross", en: "Gross weight", hi: "ग्रॉस वज़न" },
  { id: "pcs", en: "Pieces", hi: "पीस" },
  { id: "purity", en: "Purity", hi: "टंच" },
  { id: "labour", en: "Labour", hi: "मज़दूरी" },
  { id: "price", en: "Fixed price", hi: "फिक्स कीमत" },
  { id: "supplier", en: "Purchased from", hi: "कहाँ से खरीदा", owner: true },
  { id: "prate", en: "Purchase rate", hi: "खरीद भाव", owner: true },
  { id: "plabour", en: "Purchase labour", hi: "खरीद मज़दूरी", owner: true },
] as const;

export type LabelField = (typeof LABEL_FIELDS)[number]["id"];
/** private by default: only the barcode and the tag number; the details show only when scanned in the app */
export const DEFAULT_LABEL_FIELDS: LabelField[] = [];
export const OWNER_LABEL_FIELDS = new Set<string>(LABEL_FIELDS.filter((f) => "owner" in f).map((f) => f.id));

export function parseLabelFields(v: unknown): LabelField[] {
  const ids = new Set<string>(LABEL_FIELDS.map((f) => f.id));
  const list = String(v ?? "")
    .split(",")
    .filter((x) => ids.has(x)) as LabelField[];
  return Array.from(new Set(list));
}

/** label sizes; the two-sided tag comes first */
export const LABEL_TEMPLATE_IDS = ["tag2", "tag", "label50", "a4"] as const;
export type LabelTemplate = (typeof LABEL_TEMPLATE_IDS)[number];
export const asLabelTemplate = (v: unknown): LabelTemplate =>
  (LABEL_TEMPLATE_IDS as readonly string[]).includes(String(v)) ? (v as LabelTemplate) : "tag2";
