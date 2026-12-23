"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EyeOff, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { addProduct, removeProduct } from "@/app/actions/products";
import { addPurity, deleteSegment, removePurity, saveSegment } from "@/app/actions/segments";
import { Dialog, choiceKeys } from "@/components/client-ui";
import { useLang, useT } from "@/components/lang";
import { Badge, Button, Card, CardHeader, Field, Input, cn } from "@/components/ui";
import { presetsOf } from "@/lib/products";
import { PRICE_MODES, suggestTag, type PriceMode, type PurityOption, type Segment } from "@/lib/segments";
import type { T } from "@/lib/i18n";

function modeText(m: PriceMode, t: T) {
  switch (m) {
    case "weight":
      return {
        title: t("By weight", "वज़न से"),
        rule: t("(Bhav + making) × weight", "(भाव + मेकिंग) × वज़न"),
        eg: t("Like Zewar, Bartan, Silver Coin", "जैसे ज़ेवर, बर्तन, चाँदी सिक्का"),
      };
    case "mrp":
      return {
        title: t("Fixed price (MRP)", "तय कीमत (MRP)"),
        rule: t("Each piece has its own price", "हर पीस की अपनी कीमत"),
        eg: t("Like Gifting, Gold Foil", "जैसे गिफ्टिंग, गोल्ड फ़ॉइल"),
      };
    case "either":
      return {
        title: t("MRP or by weight", "MRP या वज़न से"),
        rule: t("Chosen for each item when adding stock", "स्टॉक डालते समय हर आइटम पर चुनें"),
        eg: t("Like 999 Murti", "जैसे 999 मूर्ति"),
      };
    default:
      return {
        title: t("Only on the bill", "सिर्फ़ बिल पर"),
        rule: t("Type the amount on the bill · no stock", "बिल पर रकम लिखें · स्टॉक नहीं"),
        eg: t("Like Repairing", "जैसे रिपेयरिंग"),
      };
  }
}

type Draft = { id?: string; en: string; hi: string; price: PriceMode; tag: string; barcode: boolean; active: boolean };

/** owner: the shop's segments — add, rename, change how they are sold, hide — and their items */
export function SegmentsCard({ segments, own }: { segments: Segment[]; own: Record<string, string[]> }) {
  const t = useT();
  const lang = useLang();
  const [edit, setEdit] = useState<Draft | null>(null);
  const [itemsOf, setItemsOf] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader
        title={t("Segments", "सेगमेंट")}
        subtitle={t("What the shop sells, and how each is priced. Tap one to change it.", "दुकान क्या बेचती है, और हर एक की कीमत कैसे बनती है। बदलने के लिए छुएँ।")}
        action={
          <Button size="sm" onClick={() => setEdit({ en: "", hi: "", price: "weight", tag: "", barcode: true, active: true })}>
            <Plus /> {t("Add new segment", "नया सेगमेंट")}
          </Button>
        }
      />
      <ul className="divide-y divide-line">
        {segments.map((s) => {
          const m = modeText(s.price, t);
          const mine = own[s.id] ?? [];
          const ready = presetsOf(s.id).length;
          return (
            <li key={s.id} className={cn("px-4 py-3 sm:px-5", !s.active && "opacity-60")}>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEdit({ id: s.id, en: s.en, hi: s.hi, price: s.price, tag: s.tag.replace(/-$/, ""), barcode: s.barcode, active: s.active })}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15.5px] font-semibold">{lang === "hi" && s.hi ? s.hi : s.en}</span>
                    {!s.active && (
                      <Badge tone="neutral">
                        <EyeOff className="size-3" /> {t("Hidden", "छिपा")}
                      </Badge>
                    )}
                  </div>
                  <div className="text-[13px] text-ink-2">
                    {m.title} · {m.rule}
                    {s.price !== "amount" && <span className="num text-muted"> · {t("tags", "टैग")} {s.tag}0001</span>}
                    {s.price !== "amount" && !s.barcode && <span className="text-muted"> · {t("no barcode", "बिना बारकोड")}</span>}
                  </div>
                </button>
                <Button size="sm" variant="outline" onClick={() => setItemsOf(s.id)}>
                  {t(`Items (${ready + mine.length})`, `आइटम (${ready + mine.length})`)}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={t(`Change ${s.en}`, `${s.en} बदलें`)}
                  onClick={() => setEdit({ id: s.id, en: s.en, hi: s.hi, price: s.price, tag: s.tag.replace(/-$/, ""), barcode: s.barcode, active: s.active })}
                >
                  <Pencil />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {edit && <SegmentDialog draft={edit} segments={segments} onClose={() => setEdit(null)} />}
      {itemsOf && <ItemsDialog segment={segments.find((s) => s.id === itemsOf)!} own={own[itemsOf] ?? []} onClose={() => setItemsOf(null)} />}
    </Card>
  );
}

function SegmentDialog({ draft, segments, onClose }: { draft: Draft; segments: Segment[]; onClose: () => void }) {
  const router = useRouter();
  const t = useT();
  const [d, setD] = useState(draft);
  // a new segment gets tag letters from its name until they are typed by hand
  const [tagTouched, setTagTouched] = useState(Boolean(draft.id));
  const [pending, start] = useTransition();
  const isNew = !d.id;
  const otherTags = segments.filter((s) => s.id !== d.id).map((s) => s.tag);
  const tag = tagTouched ? d.tag : suggestTag(d.en, otherTags).replace(/-$/, "");

  function save() {
    start(async () => {
      const res = await saveSegment({ id: d.id, en: d.en, hi: d.hi, price: d.price, tag, barcode: d.barcode, active: d.active });
      if (!res.ok) return void toast.error(res.error);
      toast.success(isNew ? t(`${d.en} added`, `${d.en} जोड़ा`) : t("Saved", "सेव हुआ"));
      onClose();
      router.refresh();
    });
  }

  function remove() {
    if (!d.id) return;
    start(async () => {
      const res = await deleteSegment(d.id!);
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`${d.en} deleted`, `${d.en} हटाया`));
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={isNew ? t("New segment", "नया सेगमेंट") : t(`Change ${draft.en}`, `${draft.en} बदलें`)}
      footer={
        <>
          {!isNew && (
            <Button variant="ghost" className="mr-auto text-danger" onClick={remove} disabled={pending}>
              <Trash2 /> {t("Delete", "हटाएँ")}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t("Cancel", "रद्द")}
          </Button>
          <Button onClick={save} disabled={pending || !d.en.trim()}>
            {pending ? t("Saving…", "सेव हो रहा…") : t("Save", "सेव करें")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("1. Name", "1. नाम")} required>
            <Input value={d.en} onChange={(e) => setD({ ...d, en: e.target.value })} placeholder={t("e.g. Silver Payal", "जैसे Silver Payal")} autoFocus={isNew} maxLength={40} />
          </Field>
          <Field label={t("Name in Hindi (optional)", "हिंदी में नाम (ज़रूरी नहीं)")}>
            <Input value={d.hi} onChange={(e) => setD({ ...d, hi: e.target.value })} placeholder={t("e.g. चाँदी पायल", "जैसे चाँदी पायल")} maxLength={40} />
          </Field>
        </div>

        <div>
          <div className="mb-1.5 text-[14px] font-medium">{t("2. How is it sold?", "2. कैसे बिकता है?")}</div>
          <div role="radiogroup" onKeyDown={choiceKeys} className="grid gap-2 sm:grid-cols-2">
            {PRICE_MODES.map((m) => {
              const x = modeText(m, t);
              const on = d.price === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setD({ ...d, price: m })}
                  className={cn(
                    "rounded-xl border px-3.5 py-2.5 text-left transition-all",
                    on ? "border-brand bg-brand-50 ring-2 ring-brand/15" : "border-line hover:border-line-strong",
                  )}
                >
                  <div className="text-[14.5px] font-semibold">{x.title}</div>
                  <div className="text-[12.5px] text-ink-2">{x.rule}</div>
                  <div className="text-[12px] text-muted">{x.eg}</div>
                </button>
              );
            })}
          </div>
          {!isNew && d.price !== draft.price && (
            <p className="mt-1.5 text-[12.5px] text-warn">
              {t("Only possible when nothing of this segment is in stock.", "तभी बदलेगा जब इस सेगमेंट का कुछ भी स्टॉक में न हो।")}
            </p>
          )}
        </div>

        {d.price !== "amount" && (
          <Field
            label={t("3. Tag letters", "3. टैग के अक्षर")}
            hint={t(`Tags will look like ${tag || "X"}-0025`, `टैग ऐसे दिखेंगे: ${tag || "X"}-0025`)}
          >
            <Input
              value={tag}
              onChange={(e) => {
                setTagTouched(true);
                setD({ ...d, tag: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) });
              }}
              className="num w-32 uppercase"
            />
          </Field>
        )}

        {d.price !== "amount" && (
          <label className="flex items-center gap-2.5 text-[14px]">
            <input type="checkbox" className="size-4.5 accent-[var(--color-brand)]" checked={d.barcode} onChange={(e) => setD({ ...d, barcode: e.target.checked })} />
            {t("Print a barcode on its tags", "इसके टैग पर बारकोड छापें")}
          </label>
        )}

        {!isNew && (
          <label className="flex items-center gap-2.5 text-[14px]">
            <input type="checkbox" className="size-4.5 accent-[var(--color-brand)]" checked={d.active} onChange={(e) => setD({ ...d, active: e.target.checked })} />
            {t("Show this segment on bills and Add stock", "यह सेगमेंट बिल और स्टॉक में दिखाएँ")}
          </label>
        )}
        {!isNew && (
          <p className="text-[12.5px] text-muted">
            {t(
              "A segment with stock or bills cannot be deleted — untick “Show” to hide it instead. Old bills keep its name.",
              "जिस सेगमेंट का स्टॉक या बिल है वो हटता नहीं — “दिखाएँ” हटाकर छिपा दें। पुराने बिल में नाम रहेगा।",
            )}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function ItemsDialog({ segment, own, onClose }: { segment: Segment; own: string[]; onClose: () => void }) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const presets = presetsOf(segment.id);

  function add() {
    const n = name.trim();
    if (!n) return;
    start(async () => {
      const res = await addProduct({ type: segment.id, name: n });
      if (!res.ok) return void toast.error(res.error);
      setName("");
      const isPreset = presets.some((p) => p.en === res.data!.name);
      toast.success(isPreset ? t(`${res.data!.name} is already in the list`, `${res.data!.name} पहले से सूची में है`) : t(`${res.data!.name} added`, `${res.data!.name} जोड़ा`));
      router.refresh();
    });
  }

  function remove(n: string) {
    start(async () => {
      const res = await removeProduct({ type: segment.id, name: n });
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`${n} removed (old bills and stock keep the name)`, `${n} हटाया (पुराने बिल और स्टॉक में नाम रहेगा)`));
      router.refresh();
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(`Items in ${segment.en}`, `${segment.hi || segment.en} के आइटम`)}
      footer={
        <Button variant="ghost" onClick={onClose}>
          {t("Done", "हो गया")}
        </Button>
      }
    >
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("New item name", "नए आइटम का नाम")} maxLength={60} autoFocus />
        <Button type="submit" disabled={pending || !name.trim()}>
          <Plus /> {t("Add", "जोड़ें")}
        </Button>
      </form>
      <div className="mb-1.5 text-[13px] font-medium text-ink-2">{t("Shop’s own items", "दुकान के अपने आइटम")}</div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {own.length === 0 && <span className="text-[13px] text-muted">{t("None yet", "अभी कोई नहीं")}</span>}
        {own.map((n) => (
          <span key={n} className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface py-0.5 pr-0.5 pl-2.5 text-[13.5px]">
            {n}
            <button
              type="button"
              disabled={pending}
              aria-label={t(`Remove ${n}`, `${n} हटाएँ`)}
              className="rounded-full p-1 text-muted hover:bg-danger-50 hover:text-danger"
              onClick={() => remove(n)}
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
      </div>
      {presets.length > 0 && (
        <>
          <div className="mb-1.5 text-[13px] font-medium text-ink-2">{t(`Ready items (${presets.length})`, `तैयार आइटम (${presets.length})`)}</div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <span key={p.en} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[12.5px] text-ink-2">
                {p[lang]}
              </span>
            ))}
          </div>
        </>
      )}
    </Dialog>
  );
}

/** owner: purity choices shown when adding stock */
export function PurityCard({ options }: { options: PurityOption[] }) {
  const router = useRouter();
  const t = useT();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");

  function add() {
    start(async () => {
      const res = await addPurity(text);
      if (!res.ok) return void toast.error(res.error);
      setText("");
      router.refresh();
    });
  }

  function remove(value: number) {
    start(async () => {
      const res = await removePurity(value);
      if (!res.ok) return void toast.error(res.error);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader
        title={t("Purity choices", "टंच के विकल्प")}
        subtitle={t("Shown when adding stock, and on tags and bills. The price does not change with purity.", "स्टॉक डालते समय, टैग और बिल पर दिखते हैं। टंच से कीमत नहीं बदलती।")}
      />
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap gap-1.5">
          {options.map((o) => (
            <span key={o.value} className="num inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface py-1 pr-1 pl-3 text-[14px] font-medium">
              {o.label}
              <button
                type="button"
                disabled={pending}
                aria-label={t(`Remove ${o.label}`, `${o.label} हटाएँ`)}
                className="rounded-full p-1 text-muted hover:bg-danger-50 hover:text-danger"
                onClick={() => remove(o.value)}
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("e.g. 80 or 50-60", "जैसे 80 या 50-60")} className="num w-44" aria-label={t("New purity", "नया टंच")} />
          <Button type="submit" variant="outline" disabled={pending || !text.trim()}>
            <Plus /> {t("Add", "जोड़ें")}
          </Button>
        </form>
      </div>
    </Card>
  );
}
