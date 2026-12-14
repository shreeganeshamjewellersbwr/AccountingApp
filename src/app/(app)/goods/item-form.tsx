"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, LoaderCircle, RotateCcw, Trash } from "lucide-react";
import { toast } from "sonner";
import { saveItem, uploadItemPhoto, type ItemInputType } from "@/app/actions/items";
import { Chip, Segmented } from "@/components/client-ui";
import { ProductPicker } from "@/components/product-picker";
import { useLang, useT } from "@/components/lang";
import { AffixInput, Button, Card, Divider, Field, Input, Row, Textarea, cn } from "@/components/ui";
import { PURITY_PRESETS, num, purchasePrice, salePrice, weights, type PricingBasis } from "@/lib/calc";
import { BILL_TYPES, type BillType } from "@/lib/billing";
import { grams, rs } from "@/lib/format";
import { compressPhoto } from "@/lib/image-client";

export type ItemFormInitial = Partial<{
  id: number;
  tag: string;
  type: string;
  category: string;
  name: string;
  pcs: number;
  size: string;
  grossWt: number;
  lessWt: number;
  purity: number;
  labourType: string;
  labour: number;
  stoneCharge: number;
  supplier: string;
  purchaseDate: string | null;
  purchaseBillNo: string;
  purchaseRateKg: number | null;
  purchaseLabourG: number | null;
  purchasePrice: number | null;
  purchasePriceManual: boolean;
  fixedSalePrice: number | null;
  note: string;
  photoUrl: string | null;
  thumbUrl: string | null;
}>;

type Props = {
  mode: "new" | "edit";
  initial: ItemFormInitial;
  defaults: { purity: number; labourType: string; labour: number };
  basis: PricingBasis;
  nextTag: string;
  rateKg: number;
  today: string;
  suppliers: string[];
  /** the shop's own products for each type */
  extraProducts: Record<BillType, string[]>;
  isOwner: boolean;
};

const s = (v: number | null | undefined) => (v == null || v === 0 ? "" : String(v));
const dec = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

export function ItemForm(p: Props) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const i = p.initial;
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [type, setType] = useState<BillType>(BILL_TYPES.some((b) => b.id === i.type) ? (i.type as BillType) : "925");
  const [category, setCategory] = useState(i.category ?? "");
  const [extra, setExtra] = useState(p.extraProducts);
  const [name, setName] = useState(i.name ?? "");
  const [tag, setTag] = useState(p.mode === "edit" ? (i.tag ?? "") : "");
  const [suggestedTag, setSuggestedTag] = useState(p.nextTag);
  const [pcs, setPcs] = useState(String(i.pcs ?? 1));
  const [size, setSize] = useState(i.size ?? "");
  const [gross, setGross] = useState(s(i.grossWt));
  const [less, setLess] = useState(s(i.lessWt));
  const [purity, setPurity] = useState(String(i.purity ?? p.defaults.purity));
  const [labourType, setLabourType] = useState<"per_gram" | "fixed">(
    (i.labourType ?? p.defaults.labourType) === "fixed" ? "fixed" : "per_gram",
  );
  const [labour, setLabour] = useState(s(i.labour ?? p.defaults.labour));
  const [stone, setStone] = useState(s(i.stoneCharge));
  const [supplier, setSupplier] = useState(i.supplier ?? "");
  const [pDate, setPDate] = useState(i.purchaseDate ?? p.today);
  const [pBill, setPBill] = useState(i.purchaseBillNo ?? "");
  const [pRate, setPRate] = useState(s(i.purchaseRateKg ?? (p.mode === "new" ? p.rateKg : null)));
  const [pLabour, setPLabour] = useState(s(i.purchaseLabourG));
  const [pPriceManual, setPPriceManual] = useState(Boolean(i.purchasePriceManual));
  const [pPrice, setPPrice] = useState(s(i.purchasePrice));
  const [fixed, setFixed] = useState(s(i.fixedSalePrice));
  const [note, setNote] = useState(i.note ?? "");
  const [photoUrl, setPhotoUrl] = useState(i.photoUrl ?? null);
  const [thumbUrl, setThumbUrl] = useState(i.thumbUrl ?? null);

  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  /* live calculation */
  const { net, fine } = weights(num(gross), num(less), num(purity));
  const sale = salePrice(
    {
      netWt: net,
      fineWt: fine,
      labourType,
      labour: num(labour),
      stoneCharge: num(stone),
      fixedSalePrice: num(fixed) > 0 ? num(fixed) : null,
    },
    p.rateKg,
    p.basis,
  );
  const autoCost =
    num(pRate) > 0
      ? purchasePrice({ netWt: net, fineWt: fine, purchaseRateKg: num(pRate), purchaseLabourG: num(pLabour) }, p.basis)
      : null;
  const cost = pPriceManual ? (num(pPrice) > 0 ? num(pPrice) : null) : autoCost;
  const profit = cost != null ? sale.total - cost : null;

  function pickType(next: BillType) {
    if (next === type) return;
    setType(next);
    setCategory("");
    // 92.5 stock is 92.5 % pure
    if (next === "925") setPurity("92.5");
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const { photo, thumb } = await compressPhoto(file);
      const fd = new FormData();
      fd.append("photo", new File([photo], "photo.jpg", { type: "image/jpeg" }));
      fd.append("thumb", new File([thumb], "thumb.jpg", { type: "image/jpeg" }));
      const res = await uploadItemPhoto(fd);
      if (!res.ok) throw new Error(res.error);
      setPhotoUrl(res.data!.photoUrl);
      setThumbUrl(res.data!.thumbUrl);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Photo upload failed", "फ़ोटो अपलोड नहीं हुई"));
    } finally {
      setUploading(false);
      if (camRef.current) camRef.current.value = "";
      if (galRef.current) galRef.current.value = "";
    }
  }

  function payload(): ItemInputType {
    return {
      id: p.mode === "edit" ? i.id : undefined,
      tag: tag.trim(),
      tagAuto: p.mode === "new" && !tag.trim(),
      type,
      category,
      name,
      pcs: Math.max(1, Math.round(num(pcs)) || 1),
      size,
      grossWt: num(gross),
      lessWt: num(less),
      purity: num(purity),
      labourType,
      labour: num(labour),
      stoneCharge: num(stone),
      supplier,
      purchaseDate: pDate || null,
      purchaseBillNo: pBill,
      purchaseRateKg: num(pRate) > 0 ? num(pRate) : null,
      purchaseLabourG: pLabour.trim() ? num(pLabour) : null,
      purchasePrice: pPriceManual ? (num(pPrice) > 0 ? num(pPrice) : null) : null,
      purchasePriceManual: pPriceManual,
      fixedSalePrice: num(fixed) > 0 ? num(fixed) : null,
      note,
      photoUrl,
      thumbUrl,
    };
  }

  function validate(): string | null {
    if (!category.trim()) return t("Choose the item.", "आइटम चुनें।");
    // MRP goods may be counted by pieces only
    const byPieces = type === "mrp" && num(gross) === 0;
    if (!byPieces && num(gross) <= 0) return t("Enter the gross weight.", "ग्रॉस वज़न डालें।");
    if (!byPieces && net <= 0) return t("Net weight must be more than 0.", "नेट वज़न 0 से ज़्यादा होना चाहिए।");
    if (num(purity) <= 0 || num(purity) > 100) return t("Enter a valid purity %.", "टंच % सही डालें।");
    return null;
  }

  function save(next: boolean) {
    const err = validate();
    if (err) return void toast.error(err);
    start(async () => {
      const res = await saveItem(payload());
      if (!res.ok) return void toast.error(res.error);
      const { id, tag: savedTag } = res.data!;
      if (next) {
        toast.success(`${t("Saved", "सेव हुआ")} · ${savedTag}`, {
          action: { label: t("View", "देखें"), onClick: () => router.push(`/goods/${id}`) },
        });
        // keep type, item, supplier, date, rates, purity and labour for the next entry
        setName("");
        setTag("");
        setSuggestedTag(bumpTag(savedTag) ?? suggestedTag);
        setPcs("1");
        setSize("");
        setGross("");
        setLess("");
        setStone("");
        setFixed("");
        setNote("");
        setPPrice("");
        setPPriceManual(false);
        setPhotoUrl(null);
        setThumbUrl(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        toast.success(p.mode === "edit" ? t("Changes saved", "बदलाव सेव हुए") : `${t("Saved", "सेव हुआ")} · ${savedTag}`);
        router.push(`/goods/${id}`);
      }
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(false);
      }}
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start"
    >
      <div className="space-y-4">
        {/* photo + category */}
        <Card className="p-4 sm:p-5">
          <div className="flex flex-col gap-5 sm:flex-row">
            <div className="shrink-0">
              <SectionTitle>{t("Photo", "फ़ोटो")}</SectionTitle>
              <div className="relative size-36 overflow-hidden rounded-2xl border border-line bg-surface-2 sm:size-40">
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoUrl} alt={t("Item", "आइटम")} className="size-full object-cover" />
                ) : (
                  <div className="flex size-full flex-col items-center justify-center gap-1 text-muted">
                    <ImagePlus className="size-7" strokeWidth={1.4} />
                    <span className="text-[12px]">{t("Add photo", "फ़ोटो लें")}</span>
                  </div>
                )}
                {uploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-surface/70">
                    <LoaderCircle className="size-6 animate-spin text-brand" />
                  </div>
                )}
                {photoUrl && !uploading && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoUrl(null);
                      setThumbUrl(null);
                    }}
                    className="absolute top-1.5 right-1.5 rounded-full bg-surface/90 p-1.5 text-danger shadow"
                    aria-label={t("Remove photo", "फ़ोटो हटाएँ")}
                  >
                    <Trash className="size-3.5" />
                  </button>
                )}
              </div>
              <div className="mt-2 flex gap-1.5">
                <Button size="sm" variant="outline" onClick={() => camRef.current?.click()} disabled={uploading}>
                  <Camera /> {t("Camera", "कैमरा")}
                </Button>
                <Button size="sm" variant="outline" onClick={() => galRef.current?.click()} disabled={uploading}>
                  <ImagePlus /> {t("Gallery", "गैलरी")}
                </Button>
              </div>
              <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
              <input ref={galRef} type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
            </div>

            <div className="min-w-0 flex-1">
              <SectionTitle required>{t("Type", "प्रकार")}</SectionTitle>
              <div role="radiogroup" aria-label={t("Type", "प्रकार")} className="mb-3 flex flex-wrap gap-1.5">
                {BILL_TYPES.map((b) => (
                  <Chip key={b.id} active={b.id === type} onClick={() => pickType(b.id)}>
                    {b[lang]}
                  </Chip>
                ))}
              </div>
              <ProductPicker
                type={type}
                value={category}
                extra={extra[type] ?? []}
                onChange={setCategory}
                onAdded={(ty, n) => setExtra((x) => ({ ...x, [ty]: [...(x[ty] ?? []), n] }))}
                label={t("Item", "आइटम")}
              />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Field label={t("Name / design", "नाम / डिज़ाइन")} className="col-span-2">
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. payal with ghungroo", "जैसे घुंघरू वाली पायल")} />
                </Field>
                <Field
                  label={t("Tag number", "टैग नंबर")}
                  hint={p.mode === "new" ? (tag ? t("Your own tag", "अपना टैग") : t(`Blank = auto ${suggestedTag}`, `खाली = अपने आप ${suggestedTag}`)) : undefined}
                >
                  <Input
                    value={tag}
                    onChange={(e) => setTag(e.target.value.toUpperCase())}
                    placeholder={p.mode === "new" ? suggestedTag : ""}
                    className="num uppercase"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Pcs / pairs", "पीस / जोड़ी")}>
                    <Input inputMode="numeric" value={pcs} onChange={(e) => setPcs(e.target.value.replace(/\D/g, ""))} className="num" />
                  </Field>
                  <Field label={t("Size", "साइज़")}>
                    <Input value={size} onChange={(e) => setSize(e.target.value)} />
                  </Field>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* weight + purity */}
        <Card className="p-4 sm:p-5">
          <SectionTitle>{t("Weight & purity", "वज़न और टंच")}</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field
              label={t("Gross weight", "ग्रॉस वज़न")}
              required={type !== "mrp"}
              hint={num(pcs) > 1 ? t(`Total of all ${num(pcs)} pcs`, `सभी ${num(pcs)} पीस का कुल`) : type === "mrp" ? t("0 = count by pieces", "0 = पीस से गिनें") : undefined}
            >
              <AffixInput suffix="g" inputMode="decimal" value={gross} onChange={(e) => setGross(dec(e.target.value))} placeholder="0.000" />
            </Field>
            <Field label={t("Less: stones/thread", "कम करें: नग/धागा")} hint={t("Stones, thread, lac, meena", "पत्थर, धागा, लाख, मीना")}>
              <AffixInput suffix="g" inputMode="decimal" value={less} onChange={(e) => setLess(dec(e.target.value))} placeholder="0.000" />
            </Field>
            <Field label={t("Net weight", "नेट वज़न")} className="col-span-2 sm:col-span-1">
              <div className="num flex h-11 items-center justify-between rounded-xl border border-line bg-surface-2 px-3.5 text-[15px] font-semibold">
                {net.toFixed(3)} <span className="text-[13px] font-normal text-muted">g</span>
              </div>
            </Field>
          </div>
          <div className="mt-4">
            <div className="mb-1.5 text-[13px] font-medium text-ink-2">{t("Purity (tunch) %", "टंच %")}</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {PURITY_PRESETS.map((pp) => (
                <Chip key={pp} active={num(purity) === pp} onClick={() => setPurity(String(pp))}>
                  {pp}
                </Chip>
              ))}
              <div className="w-28">
                <AffixInput suffix="%" inputMode="decimal" value={purity} onChange={(e) => setPurity(dec(e.target.value))} className="h-9 text-[14px]" />
              </div>
            </div>
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-gold-50 px-3 py-2 text-[13.5px] text-ink-2 ring-1 ring-gold/20">
              {t("Fine", "फाइन")} <span className="num font-semibold text-ink">{grams(fine)}</span>
            </div>
          </div>
        </Card>

        {/* labour */}
        <Card className="p-4 sm:p-5">
          <SectionTitle>{t("Labour & stones", "मज़दूरी और नग")}</SectionTitle>
          <Segmented
            value={labourType}
            onChange={setLabourType}
            options={[
              { value: "per_gram", label: t("Per gram", "प्रति ग्राम") },
              { value: "fixed", label: t("Fixed per piece", "फिक्स प्रति पीस") },
            ]}
          />
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field
              label={t("Labour ₹", "मज़दूरी ₹")}
              hint={
                labourType === "per_gram"
                  ? `${t("net × rate", "नेट × दर")} = ${rs(sale.fixed ? 0 : num(labour) * net)}`
                  : t("For the whole item", "पूरे आइटम की")
              }
            >
              <AffixInput prefix="₹" suffix={labourType === "per_gram" ? "/g" : t("/pc", "/पीस")} inputMode="decimal" value={labour} onChange={(e) => setLabour(dec(e.target.value))} />
            </Field>
            <Field label={t("Stone / meena ₹", "नग / मीना ₹")} hint={t("Added to the sale price", "बिक्री कीमत में जुड़ेगा")}>
              <AffixInput prefix="₹" inputMode="decimal" value={stone} onChange={(e) => setStone(dec(e.target.value))} />
            </Field>
          </div>
        </Card>

        {/* purchase (owner) */}
        {p.isOwner ? (
          <Card className="p-4 sm:p-5">
            <SectionTitle hint={t("Only the owner sees this", "सिर्फ़ मालिक को दिखता है")}>{t("Purchase", "खरीद")}</SectionTitle>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Field label={t("Bought from", "कहाँ से खरीदा")} className="col-span-2 sm:col-span-1">
                <Input list="supplier-list" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder={t("Supplier / karigar", "सप्लायर / कारीगर")} />
                <datalist id="supplier-list">
                  {p.suppliers.map((x) => (
                    <option key={x} value={x} />
                  ))}
                </datalist>
              </Field>
              <Field label={t("Purchase date", "खरीद तारीख")}>
                <Input type="date" value={pDate ?? ""} onChange={(e) => setPDate(e.target.value)} max={p.today} />
              </Field>
              <Field label={t("Purchase bill no.", "खरीद बिल नं.")}>
                <Input value={pBill} onChange={(e) => setPBill(e.target.value)} />
              </Field>
              <Field label={t("Purchase rate", "खरीद का भाव")} hint={t("₹ per kg", "₹ प्रति किलो")}>
                <AffixInput prefix="₹" suffix="/kg" inputMode="decimal" value={pRate} onChange={(e) => setPRate(dec(e.target.value))} />
              </Field>
              <Field label={t("Purchase labour", "खरीद मज़दूरी")}>
                <AffixInput prefix="₹" suffix="/g" inputMode="decimal" value={pLabour} onChange={(e) => setPLabour(dec(e.target.value))} />
              </Field>
              <Field
                label={t("Total cost", "कुल खरीद कीमत")}
                hint={
                  pPriceManual ? (
                    <button type="button" className="inline-flex items-center gap-1 text-brand" onClick={() => setPPriceManual(false)}>
                      <RotateCcw className="size-3" /> {t("Use formula", "फ़ॉर्मूला से")} ({autoCost != null ? rs(autoCost) : "—"})
                    </button>
                  ) : (
                    t("Automatic · you can type the real bill amount", "अपने आप · असली बिल की रकम डाल सकते हैं")
                  )
                }
              >
                <AffixInput
                  prefix="₹"
                  inputMode="decimal"
                  value={pPriceManual ? pPrice : autoCost != null ? String(autoCost) : ""}
                  onChange={(e) => {
                    setPPriceManual(true);
                    setPPrice(dec(e.target.value));
                  }}
                  className={cn(!pPriceManual && "text-ink-2")}
                />
              </Field>
            </div>
          </Card>
        ) : (
          <Card className="p-4 sm:p-5">
            <SectionTitle>{t("Source", "कहाँ से आया")}</SectionTitle>
            <Field label={t("Supplier / karigar", "सप्लायर / कारीगर")}>
              <Input list="supplier-list" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
              <datalist id="supplier-list">
                {p.suppliers.map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </Field>
          </Card>
        )}

        {/* extra */}
        <Card className="p-4 sm:p-5">
          <SectionTitle>{t("More", "और")}</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={t("Fixed sale price ₹", "फिक्स बिक्री कीमत ₹")}
              hint={t("If filled, used instead of the rate-based price (utensils, gifts)", "भरने पर भाव वाली कीमत की जगह यही लगेगी (बर्तन, गिफ़्ट)")}
            >
              <AffixInput prefix="₹" inputMode="decimal" value={fixed} onChange={(e) => setFixed(dec(e.target.value))} placeholder={t("Optional", "वैकल्पिक")} />
            </Field>
            <Field label={t("Note", "नोट")}>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="min-h-11" />
            </Field>
          </div>
        </Card>
      </div>

      {/* live panel */}
      <aside className="lg:sticky lg:top-24">
        <Card className="overflow-hidden">
          <div className="silver-sheen border-b border-line px-5 py-3.5">
            <div className="text-[12px] text-muted">{t("At today’s rate", "आज के भाव पर")}</div>
            <div className="num text-[15px] font-semibold">{p.rateKg > 0 ? `${rs(p.rateKg)}/kg` : t("Rate not entered", "भाव नहीं डाला")}</div>
          </div>
          <div className="px-5 py-3">
            <Row label={t("Net", "नेट")} value={grams(net)} muted />
            <Row label={t("Fine", "फाइन")} value={grams(fine)} muted />
            <Divider className="my-2" />
            {sale.fixed ? (
              <Row label={t("Fixed price", "फिक्स कीमत")} value={rs(sale.total)} />
            ) : (
              <>
                <Row
                  label={p.basis === "net" ? t("Silver (net × rate)", "चाँदी (नेट × भाव)") : t("Silver (fine × rate)", "चाँदी (फाइन × भाव)")}
                  value={rs(sale.silver)}
                />
                <Row label={t("Labour", "मज़दूरी")} value={rs(sale.labour)} />
                <Row label={t("Stone / meena", "नग / मीना")} value={rs(sale.stone)} />
              </>
            )}
            <div className="mt-2 flex items-baseline justify-between rounded-xl bg-brand-50 px-3 py-2.5">
              <span className="text-[14px] font-medium text-brand">{t("Sale price", "बिक्री कीमत")}</span>
              <span className="num font-display text-[24px] font-semibold text-brand">{rs(sale.total)}</span>
            </div>
            {p.isOwner && (
              <div className="mt-2">
                <Row label={t("Cost", "खरीद कीमत")} value={cost != null ? rs(cost) : "—"} muted />
                <Row
                  label={t("Profit", "मुनाफ़ा")}
                  value={
                    <span className={cn(profit == null ? "text-muted" : profit >= 0 ? "text-success" : "text-danger")}>
                      {profit != null ? rs(profit) : "—"}
                    </span>
                  }
                />
              </div>
            )}
            {p.rateKg <= 0 && !sale.fixed && (
              <p className="mt-2 rounded-lg bg-warn-50 px-3 py-2 text-[12.5px] text-warn">
                {t("Set the silver rate in Reports → Rates to see the price.", "कीमत देखने के लिए रिपोर्ट → भाव में चाँदी भाव डालें।")}
              </p>
            )}
          </div>
        </Card>

        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 mt-3 flex gap-2 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-lift)] lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
          <Button type="submit" className="flex-1" size="lg" disabled={pending || uploading}>
            {pending ? t("Saving…", "सेव हो रहा…") : t("Save", "सेव करें")}
          </Button>
          {p.mode === "new" && (
            <Button variant="outline" size="lg" className="flex-1" onClick={() => save(true)} disabled={pending || uploading}>
              {t("Save & next", "सेव करें, अगला")}
            </Button>
          )}
        </div>
      </aside>

    </form>
  );
}

function SectionTitle({ children, hint, required }: { children: ReactNode; hint?: string; required?: boolean }) {
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <h3 className="font-display text-[16px] font-semibold text-ink">
        {children}
        {required && <span className="ml-0.5 text-brand">*</span>}
      </h3>
      {hint && <span className="text-[11.5px] text-muted">{hint}</span>}
    </div>
  );
}

/** SG-0012 → SG-0013 (for the "next" suggestion after save) */
function bumpTag(tag: string): string | null {
  const m = tag.match(/^(.*?)(\d+)$/);
  if (!m) return null;
  return m[1] + String(Number(m[2]) + 1).padStart(m[2].length, "0");
}
