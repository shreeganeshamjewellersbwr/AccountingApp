"use client";

import { typeTag } from "@/lib/tag-prefix";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, LoaderCircle, RotateCcw, Trash } from "lucide-react";
import { toast } from "sonner";
import { saveItem, uploadItemPhoto, type ItemInputType } from "@/app/actions/items";
import { Chip } from "@/components/client-ui";
import { ProductPicker } from "@/components/product-picker";
import { useLang, useT } from "@/components/lang";
import { AffixInput, Button, Card, Field, Input, Row, Textarea, cn } from "@/components/ui";
import { num, purchaseBasis, purchasePrice, salePrice, weights, type PricingBasis } from "@/lib/calc";
import { isMrpItem, priceMode, type BillType } from "@/lib/billing";
import { purityOptions, stockSegments } from "@/lib/segments";
import { coinGrams } from "@/lib/products";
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
  /** the shared counter for auto tags */
  nextTagNo: number;
  tagPrefix: string;
  rateKg: number;
  today: string;
  suppliers: string[];
  /** the shop's own products for each type */
  extraProducts: Record<BillType, string[]>;
  isOwner: boolean;
};

const s = (v: number | null | undefined) => (v == null || v === 0 ? "" : String(v));
/** ₹/kg → ₹/g for the purchase rate box */
const perGramOf = (kg: number | null | undefined) => (kg == null || kg === 0 ? null : Math.round(kg / 10) / 100);
const dec = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

export function ItemForm(p: Props) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const i = p.initial;
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [type, setType] = useState<BillType>(i.type && (p.mode === "edit" || stockSegments().some((b) => b.id === i.type)) ? i.type : (stockSegments()[0]?.id ?? "925"));
  // 999 murti: sold at a price per piece (MRP) or by weight, chosen per item
  const [murtiMrp, setMurtiMrp] = useState(p.mode === "edit" && i.type === "murti" && isMrpItem({ type: "murti", netWt: (i.grossWt ?? 0) - (i.lessWt ?? 0) }));
  const [category, setCategory] = useState(i.category ?? "");
  const [extra, setExtra] = useState(p.extraProducts);
  const [name, setName] = useState(i.name ?? "");
  const [tag, setTag] = useState(p.mode === "edit" ? (i.tag ?? "") : "");
  const [nextNo, setNextNo] = useState(p.nextTagNo);
  const suggestedTag = typeTag(type, nextNo, p.tagPrefix);
  const [pcs, setPcs] = useState(String(i.pcs ?? 1));
  const [size, setSize] = useState(i.size ?? "");
  // only the net weight is entered; old entries with a "less" weight open with gross − less
  const [netIn, setNetIn] = useState(s(i.grossWt != null ? Math.round(((i.grossWt ?? 0) - (i.lessWt ?? 0)) * 1000) / 1000 : null));
  const [purity, setPurity] = useState(String(i.purity ?? p.defaults.purity));
  // new stock takes labour per gram; an older entry keeps its own kind
  const labourType: "per_gram" | "fixed" = p.mode === "edit" && i.labourType === "fixed" ? "fixed" : "per_gram";
  const [labour, setLabour] = useState(s(i.labour ?? p.defaults.labour));
  /* MRP goods: just a purchase price and a sale price, per piece */
  const initPcs = Math.max(1, i.pcs ?? 1);
  const [mrpSale, setMrpSale] = useState(s(i.fixedSalePrice != null ? Math.round((i.fixedSalePrice / initPcs) * 100) / 100 : null));
  const [mrpCost, setMrpCost] = useState(s(i.purchasePrice != null ? Math.round((i.purchasePrice / initPcs) * 100) / 100 : null));
  const [supplier, setSupplier] = useState(i.supplier ?? "");
  const [pDate, setPDate] = useState(i.purchaseDate ?? p.today);
  const [pBill, setPBill] = useState(i.purchaseBillNo ?? "");
  // purchase rate is typed per gram (stored per kg)
  const [pRate, setPRate] = useState(s(perGramOf(i.purchaseRateKg ?? (p.mode === "new" ? p.rateKg : null))));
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
  const mode = priceMode(type);
  const isMrp = mode === "mrp" || (mode === "either" && murtiMrp);
  const pieces = Math.max(1, Math.round(num(pcs)) || 1);
  const { net, fine } = isMrp ? { net: 0, fine: 0 } : weights(num(netIn), 0, num(purity));
  const mrpTotal = num(mrpSale) * pieces;
  // 92.5 is bought and sold on net weight × (rate + labour)
  const costBasis = purchaseBasis(type, p.basis);
  const sale = salePrice(
    {
      netWt: net,
      fineWt: fine,
      labourType,
      labour: num(labour),
      stoneCharge: isMrp ? 0 : num(i.stoneCharge ?? 0),
      fixedSalePrice: isMrp ? (mrpTotal > 0 ? mrpTotal : null) : num(fixed) > 0 ? num(fixed) : null,
    },
    p.rateKg,
    costBasis,
  );
  const autoCost =
    num(pRate) > 0
      ? purchasePrice({ netWt: net, fineWt: fine, purchaseRateKg: num(pRate) * 1000, purchaseLabourG: num(pLabour) }, costBasis)
      : null;
  const cost = isMrp ? (num(mrpCost) > 0 ? num(mrpCost) * pieces : null) : pPriceManual ? (num(pPrice) > 0 ? num(pPrice) : null) : autoCost;
  const profit = cost != null ? sale.total - cost : null;

  function pickType(next: BillType) {
    if (next === type) return;
    setType(next);
    setCategory("");
    // 92.5 stock is 92.5 % pure; murti and coins are 999
    if (next === "925") setPurity("92.5");
    if (next === "murti" || next === "coin") setPurity("99.9");
  }

  /** a coin's weight is in its name ("Coin 10 g"): fill the net weight for the pieces */
  function pickProduct(name: string) {
    setCategory(name);
    const g = type === "coin" ? coinGrams(name) : null;
    if (g) setNetIn(String(Math.round(g * pieces * 1000) / 1000));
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
    if (isMrp) {
      // counted by pieces; the sale price rides on fixed labour so a scanned piece bills at its MRP
      return {
        id: p.mode === "edit" ? i.id : undefined,
        tag: tag.trim(),
        tagAuto: p.mode === "new" && !tag.trim(),
        type,
        category,
        name,
        pcs: pieces,
        size,
        grossWt: 0,
        lessWt: 0,
        purity: num(purity) > 0 ? num(purity) : 100,
        labourType: "fixed",
        labour: mrpTotal,
        stoneCharge: 0,
        supplier,
        purchaseDate: pDate || null,
        purchaseBillNo: pBill,
        purchaseRateKg: null,
        purchaseLabourG: null,
        purchasePrice: num(mrpCost) > 0 ? num(mrpCost) * pieces : null,
        purchasePriceManual: num(mrpCost) > 0,
        fixedSalePrice: mrpTotal > 0 ? mrpTotal : null,
        note,
        photoUrl,
        thumbUrl,
      };
    }
    return {
      id: p.mode === "edit" ? i.id : undefined,
      tag: tag.trim(),
      tagAuto: p.mode === "new" && !tag.trim(),
      type,
      category,
      name,
      pcs: Math.max(1, Math.round(num(pcs)) || 1),
      size,
      grossWt: num(netIn),
      lessWt: 0,
      purity: num(purity),
      labourType,
      labour: num(labour),
      stoneCharge: num(i.stoneCharge ?? 0),
      supplier,
      purchaseDate: pDate || null,
      purchaseBillNo: pBill,
      purchaseRateKg: num(pRate) > 0 ? Math.round(num(pRate) * 1000 * 100) / 100 : null,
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
    if (isMrp) {
      if (num(mrpSale) <= 0) return t("Enter the sale price (MRP).", "बिक्री कीमत (MRP) डालें।");
      return null;
    }
    if (num(netIn) <= 0) return t("Enter the net weight.", "नेट वज़न डालें।");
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
        // an auto tag used the counter: the next one follows it
        if (!tag.trim()) setNextNo(tagNumber(savedTag) + 1 || nextNo);
        setPcs("1");
        setSize("");
        setNetIn("");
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
                {stockSegments().map((b) => (
                  <Chip key={b.id} active={b.id === type} onClick={() => pickType(b.id)}>
                    {b[lang] || b.en}
                  </Chip>
                ))}
              </div>
              {mode === "either" && (
                <div role="radiogroup" aria-label={t("Sold by", "कैसे बिकेगा")} className="mb-3 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[13px] font-medium text-ink-2">{t("Sold by", "कैसे बिकेगा")}:</span>
                  <Chip active={!murtiMrp} onClick={() => setMurtiMrp(false)}>
                    {t("Weight (bhav + making)", "वज़न (भाव + मेकिंग)")}
                  </Chip>
                  <Chip active={murtiMrp} onClick={() => setMurtiMrp(true)}>
                    {t("MRP (price per piece)", "MRP (प्रति पीस कीमत)")}
                  </Chip>
                </div>
              )}
              <ProductPicker
                type={type}
                value={category}
                extra={extra[type] ?? []}
                onChange={pickProduct}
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

        {isMrp ? (
          /* MRP: only what it cost and what it sells for */
          <Card className="p-4 sm:p-5">
            <SectionTitle>{t("Price", "कीमत")}</SectionTitle>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {p.isOwner && (
                <Field label={t("Purchase price", "खरीद कीमत")} hint={t("₹ per piece", "₹ प्रति पीस")}>
                  <AffixInput prefix="₹" suffix={t("/pc", "/पीस")} inputMode="decimal" value={mrpCost} onChange={(e) => setMrpCost(dec(e.target.value))} />
                </Field>
              )}
              <Field label={t("Sale price (MRP)", "बिक्री कीमत (MRP)")} required hint={t("₹ per piece", "₹ प्रति पीस")}>
                <AffixInput prefix="₹" suffix={t("/pc", "/पीस")} inputMode="decimal" value={mrpSale} onChange={(e) => setMrpSale(dec(e.target.value))} />
              </Field>
              <Field label={t("Bought from", "कहाँ से खरीदा")} className="col-span-2 sm:col-span-1">
                <Input list="supplier-list" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder={t("Supplier", "सप्लायर")} />
                <datalist id="supplier-list">
                  {p.suppliers.map((x) => (
                    <option key={x} value={x} />
                  ))}
                </datalist>
              </Field>
            </div>
          </Card>
        ) : (
          <>
            {/* weight, purity, labour */}
            <Card className="p-4 sm:p-5">
              <SectionTitle>{t("Weight & purity", "वज़न और टंच")}</SectionTitle>
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label={t("Net weight", "नेट वज़न")}
                  required
                  hint={pieces > 1 ? t(`Total of all ${pieces} pcs`, `सभी ${pieces} पीस का कुल`) : undefined}
                >
                  <AffixInput suffix="g" inputMode="decimal" value={netIn} onChange={(e) => setNetIn(dec(e.target.value))} placeholder="0.000" />
                </Field>
                <Field
                  label={type === "925" ? t("Labour (Sil+)", "मज़दूरी (Sil+)") : t("Making charge", "मेकिंग चार्ज")}
                  hint={t("Sale = (bhav + this) × weight · prints as Sil+", "बिक्री = (भाव + यह) × वज़न · टैग पर Sil+")}
                >
                  <AffixInput prefix="₹" suffix={labourType === "per_gram" ? "/g" : t("/pc", "/पीस")} inputMode="decimal" value={labour} onChange={(e) => setLabour(dec(e.target.value))} />
                </Field>
              </div>
              <div className="mt-4">
                <div className="mb-1.5 text-[13px] font-medium text-ink-2">{t("Purity (tunch)", "टंच")}</div>
                <div role="radiogroup" aria-label={t("Purity", "टंच")} className="flex flex-wrap items-center gap-1.5">
                  {purityOptions().map((o) => (
                    <Chip key={o.value} active={num(purity) === o.value} onClick={() => setPurity(String(o.value))}>
                      {o.label}
                    </Chip>
                  ))}
                  {/* an older entry with another purity keeps it */}
                  {!purityOptions().some((o) => o.value === num(purity)) && num(purity) > 0 && <Chip active>{purity}</Chip>}
                </div>
                <p className="mt-2 text-[12.5px] text-muted">{t("Shown on the tag and bill; the price is on net weight.", "टैग और बिल पर दिखेगा; कीमत नेट वज़न पर है।")}</p>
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
                  <Field label={t("Purchase rate", "खरीद का भाव")} hint={t("₹ per gram", "₹ प्रति ग्राम")}>
                    <AffixInput prefix="₹" suffix="/g" inputMode="decimal" value={pRate} onChange={(e) => setPRate(dec(e.target.value))} />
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
          </>
        )}
      </div>

      {/* live panel */}
      <aside className="lg:sticky lg:top-24">
        {/* what this stock cost: 92.5 = net × (rate + labour) */}
        {p.isOwner && (
          <Card className="mb-3 overflow-hidden">
            <div className="silver-sheen border-b border-line px-5 py-3.5">
              <div className="text-[12px] text-muted">{t("Stock purchase", "स्टॉक खरीद")}</div>
              <div className="font-display text-[16px] font-semibold">{t("Purchase total", "कुल खरीद")}</div>
            </div>
            <div className="px-5 py-3">
              {isMrp ? (
                <Row label={t(`₹${num(mrpCost) || 0} × ${pieces} pcs`, `₹${num(mrpCost) || 0} × ${pieces} पीस`)} value={cost != null ? rs(cost) : "—"} muted />
              ) : (
                <>
                  <Row label={t("Net", "नेट")} value={grams(net)} muted />
                  {costBasis === "fine" && <Row label={t("Fine", "फाइन")} value={grams(fine)} muted />}
                  <Row
                    label={
                      costBasis === "net"
                        ? t(`Silver (net × ₹${num(pRate) || 0}/g)`, `चाँदी (नेट × ₹${num(pRate) || 0}/g)`)
                        : t(`Silver (fine × ₹${num(pRate) || 0}/g)`, `चाँदी (फाइन × ₹${num(pRate) || 0}/g)`)
                    }
                    value={rs(Math.round((costBasis === "net" ? net : fine) * num(pRate)))}
                  />
                  <Row label={t(`Labour (net × ₹${num(pLabour) || 0}/g)`, `मज़दूरी (नेट × ₹${num(pLabour) || 0}/g)`)} value={rs(Math.round(net * num(pLabour)))} />
                </>
              )}
              <div className="mt-2 flex items-baseline justify-between rounded-xl bg-gold-50 px-3 py-2.5 ring-1 ring-gold/20">
                <span className="text-[14px] font-medium text-ink-2">
                  {pPriceManual && !isMrp ? t("Total (typed)", "कुल (लिखा हुआ)") : t("Total purchase", "कुल खरीद")}
                </span>
                <span className="num font-display text-[24px] font-semibold text-ink">{cost != null ? rs(cost) : "₹0"}</span>
              </div>
            </div>
          </Card>
        )}

        {/* what it sells for at today's rate */}
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-3">
            <div className="text-[12px] text-muted">{t("Sale at today’s rate", "आज के भाव पर बिक्री")}</div>
            <div className="num text-[14px] font-semibold">{isMrp ? "MRP" : p.rateKg > 0 ? `₹${Math.round(p.rateKg / 10) / 100}/g` : t("Rate not entered", "भाव नहीं डाला")}</div>
          </div>
          <div className="px-5 py-3">
            {sale.fixed || isMrp ? (
              <Row label={isMrp ? t(`MRP × ${pieces} pcs`, `MRP × ${pieces} पीस`) : t("Fixed price", "फिक्स कीमत")} value={rs(sale.total)} />
            ) : (
              <>
                <Row
                  label={costBasis === "net" ? t("Silver (net × rate)", "चाँदी (नेट × भाव)") : t("Silver (fine × rate)", "चाँदी (फाइन × भाव)")}
                  value={rs(sale.silver)}
                />
                <Row label={t("Labour (Sil+)", "मज़दूरी (Sil+)")} value={rs(sale.labour)} />
              </>
            )}
            <div className="mt-2 flex items-baseline justify-between rounded-xl bg-brand-50 px-3 py-2.5">
              <span className="text-[14px] font-medium text-brand">{t("Sale price", "बिक्री कीमत")}</span>
              <span className="num font-display text-[22px] font-semibold text-brand">{rs(sale.total)}</span>
            </div>
            {p.isOwner && (p.rateKg > 0 || sale.fixed || isMrp) && (
              <Row
                label={t("Profit", "मुनाफ़ा")}
                value={
                  <span className={cn(profit == null || sale.total <= 0 ? "text-muted" : profit >= 0 ? "text-success" : "text-danger")}>
                    {profit != null && sale.total > 0 ? rs(profit) : "—"}
                  </span>
                }
              />
            )}
            {p.rateKg <= 0 && !sale.fixed && !isMrp && (
              <p className="mt-2 text-[12px] text-muted">
                {t("Set today’s rate in Reports → Rates to see the sale price.", "बिक्री कीमत देखने के लिए रिपोर्ट → भाव में आज का भाव डालें।")}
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
function tagNumber(tag: string): number {
  const m = tag.match(/(\d+)$/);
  return m ? Number(m[1]) : NaN;
}
