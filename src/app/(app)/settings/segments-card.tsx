"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { addProduct, removeProduct } from "@/app/actions/products";
import { useLang, useT } from "@/components/lang";
import { Button, Card, CardHeader, Input } from "@/components/ui";
import { BILL_TYPES, type BillType, type PriceMode } from "@/lib/billing";
import { PRESET_PRODUCTS } from "@/lib/products";
import { TYPE_TAG_PREFIX } from "@/lib/tag-prefix";
import type { T } from "@/lib/i18n";

function ruleText(m: PriceMode, t: T) {
  if (m === "weight") return t("(Bhav + making) × weight", "(भाव + मेकिंग) × वज़न");
  if (m === "mrp") return t("Fixed price per piece (MRP)", "प्रति पीस तय कीमत (MRP)");
  if (m === "either") return t("MRP or by weight, chosen per item", "MRP या वज़न से, हर आइटम पर चुनें");
  return t("Amount typed on the bill · not in stock", "बिल पर रकम लिखें · स्टॉक में नहीं");
}

/** owner: every segment, how it is priced, its ready items and the shop's own items (add / remove) */
export function SegmentsCard({ own }: { own: Record<BillType, string[]> }) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [pending, start] = useTransition();
  const [typed, setTyped] = useState<Partial<Record<BillType, string>>>({});

  function add(type: BillType) {
    const name = (typed[type] ?? "").trim();
    if (!name) return;
    start(async () => {
      const res = await addProduct({ type, name });
      if (!res.ok) return void toast.error(res.error);
      setTyped((x) => ({ ...x, [type]: "" }));
      const isPreset = PRESET_PRODUCTS[type].some((p) => p.en === res.data!.name);
      toast.success(isPreset ? t(`${res.data!.name} is already in the list`, `${res.data!.name} पहले से सूची में है`) : t(`${res.data!.name} added`, `${res.data!.name} जोड़ा`));
      router.refresh();
    });
  }

  function remove(type: BillType, name: string) {
    start(async () => {
      const res = await removeProduct({ type, name });
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`${name} removed (old bills and stock keep the name)`, `${name} हटाया (पुराने बिल और स्टॉक में नाम रहेगा)`));
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader
        title={t("Segments & products", "सेगमेंट और प्रोडक्ट")}
        subtitle={t(
          "How each segment is priced, and the items to pick from. Add your own items here or from the bill screen.",
          "हर सेगमेंट की कीमत कैसे बनती है, और चुनने के आइटम। अपने आइटम यहाँ या बिल स्क्रीन से जोड़ें।",
        )}
      />
      <div className="divide-y divide-line">
        {BILL_TYPES.map((b) => {
          const presets = PRESET_PRODUCTS[b.id];
          const mine = own[b.id] ?? [];
          return (
            <section key={b.id} className="px-4 py-4 sm:px-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="text-[15.5px] font-semibold">{b[lang]}</h3>
                <span className="text-[12.5px] text-muted">
                  {ruleText(b.price, t)}
                  {TYPE_TAG_PREFIX[b.id] ? ` · ${t("tags", "टैग")} ${TYPE_TAG_PREFIX[b.id]}0001` : ""}
                </span>
              </div>
              <details className="mt-1.5 text-[13px]">
                <summary className="cursor-pointer text-ink-2 select-none">
                  {t(`${presets.length} ready items`, `${presets.length} तैयार आइटम`)}
                </summary>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {presets.map((p) => (
                    <span key={p.en} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[12.5px] text-ink-2">
                      {p[lang]}
                    </span>
                  ))}
                </div>
              </details>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {mine.map((name) => (
                  <span key={name} className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface py-0.5 pr-0.5 pl-2.5 text-[13px]">
                    {name}
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={t(`Remove ${name}`, `${name} हटाएँ`)}
                      className="rounded-full p-1 text-muted hover:bg-danger-50 hover:text-danger"
                      onClick={() => remove(b.id, name)}
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                <form
                  className="flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    add(b.id);
                  }}
                >
                  <Input
                    value={typed[b.id] ?? ""}
                    onChange={(e) => setTyped((x) => ({ ...x, [b.id]: e.target.value }))}
                    placeholder={t("Add an item", "आइटम जोड़ें")}
                    aria-label={t(`Add an item to ${b.en}`, `${b.hi} में आइटम जोड़ें`)}
                    className="h-8 w-40 text-[13px]"
                    maxLength={60}
                  />
                  <Button type="submit" size="sm" variant="outline" disabled={pending || !(typed[b.id] ?? "").trim()}>
                    <Plus /> {t("Add", "जोड़ें")}
                  </Button>
                </form>
              </div>
            </section>
          );
        })}
      </div>
    </Card>
  );
}
