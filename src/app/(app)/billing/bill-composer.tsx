"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Banknote, Building2, Camera, TriangleAlert, Check, Clock, Plus, RotateCcw, ScanBarcode, Smartphone, Tag, Trash } from "lucide-react";
import { createBill, updateBill } from "@/app/actions/bills";
import type { CustomerHit } from "@/app/api/customers/route";
import { Dialog, choiceKeys } from "@/components/client-ui";
import { ScannerDialog } from "@/components/scanner-dialog";
import { useLang, useT } from "@/components/lang";
import { AffixInput, Button, Card, Divider, Field, Input, StepTitle, cn } from "@/components/ui";
import { billSegments } from "@/lib/segments";
import { billTotals, billTypeLabel, isStockType, lineCalc, priceMode, type BillType } from "@/lib/billing";
import { addLineToDraft, blankLine, clearDraft, draftLineFromItem, updateDraft, useDraft, type Draft, type DraftLine } from "@/lib/bill-draft";
import { DateInput } from "@/components/date-input";
import { FIRST_BILL_DATE, isYmd, ymdToDmy } from "@/lib/dates";
import { ProductPicker } from "@/components/product-picker";
import { fmtDate, grams, rs } from "@/lib/format";
import { productLabel } from "@/lib/products";
import { lineNeed, stockKey, type StockLevel } from "@/lib/stock";
import Link from "next/link";

const num = (s: string) => {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};
const dec = (s: string) => s.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
const int = (s: string) => s.replace(/\D/g, "");
const g3 = (n: number) => (Math.round(n * 1000) / 1000).toLocaleString("en-IN", { maximumFractionDigits: 3 });

/** a saved bill opened for changes (owner) */
export type EditingBill = { id: number; billNo: number; draft: Draft };

export function BillComposer({
  nextBillNo,
  today,
  extraProducts,
  rateKg,
  stock,
  editing = null,
}: {
  nextBillNo: number;
  today: string;
  extraProducts: Record<BillType, string[]>;
  /** the shop's silver rate for today, ₹/kg (0 when not set) */
  rateKg: number;
  /** stock left per type + item (stockKey) */
  stock: Record<string, StockLevel>;
  editing?: EditingBill | null;
}) {
  const router = useRouter();
  const t = useT();
  const d = useDraft();
  const [pending, start] = useTransition();
  const [clearOpen, setClearOpen] = useState(false);
  const [extra, setExtra] = useState(extraProducts);
  // editing a saved bill: put it on the counter once; leaving without saving gives a clean bill again
  useEffect(() => {
    if (!editing) return;
    updateDraft((x) => (x.editId === editing.id ? x : { ...editing.draft, editId: editing.id }));
  }, [editing]);
  const editId = editing?.id;
  useEffect(() => {
    if (editId == null) return;
    return () => clearDraft();
  }, [editId]);
  const loaded = !editing || d.editId === editing.id;
  // a fresh bill always shows one empty line to type into (its key stays stable)
  const [firstLine] = useState(() => blankLine());
  const lines = d.lines.length ? d.lines : [firstLine];
  const calcs = lines.map((l) => lineCalc(toInput(l)));
  // an untouched empty line is not a product yet: keep it out of the totals ("1 pc · 0 g")
  const filled = lines.filter((l) => l.product.trim() || num(l.weight) > 0 || num(l.labour) > 0);
  const tot = billTotals(filled.map(toInput), { cash: num(d.cash), upi: num(d.upi), bank: num(d.bank) });

  // what the whole bill needs of each item, to warn when stock is less
  const needs = new Map<string, { wt: number; pcs: number }>();
  for (const l of lines) {
    if (!l.product.trim()) continue;
    const k = stockKey(l.type, l.product);
    const n = lineNeed(num(l.qty), num(l.weight));
    const prev = needs.get(k) ?? { wt: 0, pcs: 0 };
    needs.set(k, { wt: prev.wt + n.wt, pcs: prev.pcs + n.pcs });
  }
  function shortOf(l: DraftLine): StockShort | null {
    if (!l.product.trim() || !isStockType(l.type)) return null;
    const k = stockKey(l.type, l.product);
    const need = needs.get(k)!;
    const have = stock[k];
    if (!have) return { none: true, left: 0, need: need.wt, weighed: true };
    if (have.weighed ? need.wt > have.wt + 0.0005 : need.pcs > have.pcs) {
      return { none: false, left: have.weighed ? have.wt : have.pcs, need: have.weighed ? need.wt : need.pcs, weighed: have.weighed };
    }
    return null;
  }

  function setLine(key: string, patch: Partial<DraftLine>) {
    updateDraft((x) => {
      const base = x.lines.length ? x.lines : [firstLine];
      const typedRate = patch.rate;
      return {
        ...x,
        lines: base.map((l) =>
          l.key === key ? { ...l, ...patch } : typedRate && !l.rate && lineByWeight(l) ? { ...l, rate: typedRate } : l,
        ),
      };
    });
  }

  /** the bhav already typed on this bill, else the shop's rate for today (silver is one bhav) */
  function billBhav(): string {
    const typed = [...d.lines].reverse().find((l) => l.rate)?.rate;
    return typed ?? (rateKg > 0 ? String(Math.round(rateKg / 10) / 100) : "");
  }

  function addLine() {
    const last = lines[lines.length - 1];
    // the new line starts with the same type, and the rate last typed for that type
    const type = last?.type ?? "925";
    const rate = billBhav();
    updateDraft((x) => ({ ...x, lines: [...(x.lines.length ? x.lines : [firstLine]), blankLine(type, rate)] }));
  }

  function removeLine(key: string) {
    updateDraft((x) => ({ ...x, lines: x.lines.filter((l) => l.key !== key) }));
  }

  function payAll(mode: "cash" | "upi" | "bank" | "later") {
    const p = String(Math.max(0, tot.payable));
    updateDraft((x) => ({ ...x, cash: mode === "cash" ? p : "", upi: mode === "upi" ? p : "", bank: mode === "bank" ? p : "" }));
  }

  function problem(): string | null {
    if (d.date && (!isYmd(d.date) || d.date < FIRST_BILL_DATE)) return t("Enter the bill date like " + ymdToDmy(today) + ".", "बिल की तारीख ऐसे लिखें: " + ymdToDmy(today));
    if (d.date > today) return t("The bill date cannot be after today.", "बिल की तारीख आज के बाद की नहीं हो सकती।");
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const c = calcs[i];
      const n = lines.length > 1 ? t(`Line ${i + 1}: `, `लाइन ${i + 1}: `) : "";
      if (!l.product.trim()) return n + t("choose the product.", "प्रोडक्ट चुनें।");
      if (num(l.qty) < 1) return n + t("enter the quantity.", "मात्रा डालें।");
      const m = priceMode(l.type);
      if (num(l.weight) <= 0 && lineByWeight(l)) return n + t("enter the weight.", "वज़न डालें।");
      if (num(l.rate) <= 0 && lineByWeight(l)) return n + t("enter today’s silver bhav (₹ per gram).", "आज का चाँदी का भाव डालें (₹ प्रति ग्राम)।");
      if (num(l.labour) <= 0 && !lineByWeight(l)) {
        return n + (m === "amount" ? t("enter the amount.", "रकम डालें।") : t("enter the price (MRP).", "कीमत (MRP) डालें।"));
      }
      if (c.gross <= 0) return n + t("the amount is zero.", "रकम शून्य है।");
      if (c.amount < 0) return n + t("the discount is more than the price.", "छूट कीमत से ज़्यादा है।");
    }
    if (d.mobile && d.mobile.length !== 10) return t("Enter a 10-digit mobile number (or leave it empty).", "मोबाइल 10 अंक का डालें (या खाली छोड़ें)।");
    if (tot.due > 0 && !d.customerName.trim() && !d.mobile) {
      return t("Money is still due — enter the customer’s name or mobile.", "पैसे बाकी हैं — ग्राहक का नाम या मोबाइल डालें।");
    }
    return null;
  }

  function save() {
    const err = problem();
    if (err) return void toast.error(err);
    start(async () => {
      const input = {
        // not changed = today by the server's clock (the page may be open since yesterday)
        billDate: d.date || (editing ? today : undefined),
        customerName: d.customerName,
        mobile: d.mobile,
        lines: lines.map((l) => ({ ...toInput(l), type: l.type, product: l.product.trim(), itemId: l.itemId })),
        cash: num(d.cash),
        upi: num(d.upi),
        bank: num(d.bank),
        note: d.note,
      };
      const res = editing ? await updateBill(editing.id, input) : await createBill(input);
      if (!res.ok) return void toast.error(res.error);
      clearDraft();
      toast.success(editing ? t(`Bill #${res.data!.billNo} updated`, `बिल #${res.data!.billNo} बदला गया`) : t(`Bill #${res.data!.billNo} saved`, `बिल #${res.data!.billNo} सेव हुआ`));
      // the receipt opens by itself, ready to print
      router.push(`/print/bill/${res.data!.id}?auto=1`);
    });
  }

  const [c0, u0, b0] = [num(d.cash), num(d.upi), num(d.bank)];
  const paidMode =
    tot.payable <= 0
      ? null
      : c0 === tot.payable && !u0 && !b0
        ? "cash"
        : u0 === tot.payable && !c0 && !b0
          ? "upi"
          : b0 === tot.payable && !c0 && !u0
            ? "bank"
            : !c0 && !u0 && !b0
              ? "later"
              : null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="space-y-4">
        {/* bill no + customer */}
        <Card className="p-4 sm:p-5">
          <StepTitle
            n={1}
            title={t("Customer", "ग्राहक")}
            hint={t("Mobile is optional", "मोबाइल ज़रूरी नहीं")}
            action={
              <div className="text-right">
                <div className="text-[12.5px] text-muted">{t("Bill No.", "बिल नं.")}</div>
                <div className="num font-display text-[22px] leading-tight font-semibold text-brand">#{editing ? editing.billNo : nextBillNo}</div>
              </div>
            }
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t("Bill date", "बिल की तारीख")} htmlFor="bill-date">
              {/* an emptied box is " ", because "" means today */}
              <DateInput id="bill-date" value={(d.date || today).trim()} max={today} onChange={(v) => updateDraft((x) => ({ ...x, date: v === today ? "" : v || " " }))} />
            </Field>
            <Field label={t("Customer name", "ग्राहक का नाम")}>
              <Input
                value={d.customerName}
                onChange={(e) => updateDraft((x) => ({ ...x, customerName: e.target.value }))}
                placeholder={t("Name", "नाम")}
                autoComplete="off"
              />
            </Field>
            <Field label={t("Mobile no. (optional)", "मोबाइल नं. (ज़रूरी नहीं)")}>
              <AffixInput
                prefix="+91"
                inputMode="tel"
                value={d.mobile}
                onChange={(e) => updateDraft((x) => ({ ...x, mobile: int(e.target.value).slice(0, 10) }))}
                placeholder={t("10 digits", "10 अंक")}
                className="pl-12"
                autoComplete="off"
              />
            </Field>
          </div>
          <PastCustomers
            name={d.customerName}
            mobile={d.mobile}
            onPick={(c) => updateDraft((x) => ({ ...x, customerName: c.name || x.customerName, mobile: c.mobile || x.mobile }))}
          />
        </Card>

        {/* products */}
        <Card className="p-4 sm:p-5">
          <StepTitle
            n={2}
            title={
              <>
                {t("Products", "प्रोडक्ट")} <span className="num text-[15px] font-normal text-muted">({lines.length})</span>
              </>
            }
            hint={t("Scan a tag to fill a line by itself, or type the product", "टैग स्कैन करें तो लाइन अपने आप भर जाएगी, या प्रोडक्ट लिखें")}
          />
          <TagScan
            onItem={(it) => {
              const line = draftLineFromItem(it);
              if (lineByWeight(line)) line.rate = billBhav();
              return addLineToDraft(line);
            }}
          />
          <ol className="space-y-3">
            {lines.map((l, i) => (
              <LineEditor
                key={l.key}
                n={i + 1}
                line={l}
                calc={calcs[i]}
                short={shortOf(l)}
                extra={extra[l.type] ?? []}
                bhav={billBhav}
                onChange={(p) => {
                  // picking an item that is in stock fills its labour (when none typed yet)
                  const lab = p.product && !l.itemId && !l.labour.trim() ? stock[stockKey(p.type ?? l.type, p.product)]?.labour : null;
                  setLine(l.key, lab ? { ...p, labour: String(lab) } : p);
                }}
                onRemove={lines.length > 1 ? () => removeLine(l.key) : undefined}
                onAddedProduct={(type, name) => setExtra((x) => ({ ...x, [type]: [...(x[type] ?? []), name] }))}
              />
            ))}
          </ol>
          <Button variant="outline" className="mt-3 w-full border-dashed" onClick={addLine}>
            <Plus /> {t("Add another product", "एक और प्रोडक्ट जोड़ें")}
          </Button>
        </Card>

        {/* payment */}
        <Card className="p-4 sm:p-5">
          <StepTitle n={3} title={t("Payment", "भुगतान")} hint={t("How did the customer pay?", "ग्राहक ने कैसे पैसे दिए?")} />
          <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ["cash", t("All cash", "पूरा नकद"), Banknote],
                ["upi", t("All UPI", "पूरा UPI"), Smartphone],
                ["bank", t("All bank", "पूरा बैंक"), Building2],
                ["later", t("Pay later", "बाद में"), Clock],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                type="button"
                disabled={tot.payable <= 0}
                aria-pressed={paidMode === k}
                onClick={() => payAll(k)}
                className={cn(
                  "flex h-13 items-center justify-center gap-2 rounded-2xl border text-[15px] font-medium transition-all disabled:opacity-45",
                  paidMode === k ? "border-brand bg-brand-50 text-brand ring-2 ring-brand/15" : "border-line-strong bg-surface text-ink hover:border-ink/30",
                )}
              >
                <Icon className="size-5" strokeWidth={1.8} />
                {label}
              </button>
            ))}
          </div>
          <p className="mb-2 text-[13.5px] text-muted">
            {t("Or type the amounts — anything not paid stays as balance due:", "या रकम लिखें — जो नहीं मिला वह बाकी रहेगा:")}
          </p>
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                ["cash", t("Cash ₹", "नकद ₹")],
                ["upi", "UPI ₹"],
                ["bank", t("Bank ₹", "बैंक ₹")],
              ] as const
            ).map(([k, label]) => (
              <Field key={k} label={label}>
                <AffixInput prefix="₹" inputMode="numeric" value={d[k]} onChange={(e) => updateDraft((x) => ({ ...x, [k]: int(e.target.value) }))} />
              </Field>
            ))}
            <Field label={t("Note", "नोट")} className="col-span-3">
              <Input value={d.note} onChange={(e) => updateDraft((x) => ({ ...x, note: e.target.value }))} placeholder={t("Optional", "ज़रूरी नहीं")} />
            </Field>
          </div>
        </Card>
      </div>

      {/* totals */}
      <aside className="lg:sticky lg:top-24">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-surface-2 px-5 py-3.5">
            <div className="font-display text-[19px] font-semibold">{t("Bill summary", "बिल का हिसाब")}</div>
            <div className="num text-[14px] font-semibold text-brand">#{editing ? editing.billNo : nextBillNo}</div>
          </div>
          <div className="px-5 py-3">
            <TotalRow
              label={t(`Products (${tot.pieces} pc · ${g3(tot.totalWeight)} g)`, `प्रोडक्ट (${tot.pieces} पीस · ${g3(tot.totalWeight)} g)`)}
              value={rs(tot.itemTotal)}
            />
            {tot.discount > 0 && <TotalRow label={t("Discount", "छूट")} value={`−${rs(tot.discount)}`} />}
            <Divider className="my-2" />
            <div className="flex items-baseline justify-between py-1">
              <span className="text-[16px] font-semibold">{t("Final amount", "कुल रकम")}</span>
              <span className="num font-display text-[32px] font-semibold text-brand">{rs(tot.payable)}</span>
            </div>
            {tot.paid > 0 && <TotalRow label={t("Received", "मिला")} value={rs(tot.paid)} />}
            {tot.due > 0 && (
              <div className="mt-1.5 flex items-baseline justify-between rounded-xl bg-warn-50 px-3 py-2">
                <span className="text-[14.5px] font-medium text-warn">{t("Balance due", "बाकी")}</span>
                <span className="num text-[19px] font-semibold text-warn">{rs(tot.due)}</span>
              </div>
            )}
            {tot.change > 0 && (
              <div className="mt-1.5 flex items-baseline justify-between rounded-xl bg-success-50 px-3 py-2">
                <span className="text-[14.5px] font-medium text-success">{t("Return change", "वापस करें")}</span>
                <span className="num text-[19px] font-semibold text-success">{rs(tot.change)}</span>
              </div>
            )}
          </div>
        </Card>
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 mt-3 flex gap-2 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-lift)] lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
          <Button size="lg" className="flex-1" onClick={save} disabled={pending || !loaded || tot.payable <= 0}>
            <Check /> {pending ? t("Saving…", "सेव हो रहा…") : `${editing ? t("Save changes", "बदलाव सेव करें") : t("Save bill", "बिल सेव करें")}${tot.payable > 0 ? ` · ${rs(tot.payable)}` : ""}`}
          </Button>
          {editing ? (
            <Button size="lg" variant="outline" onClick={() => router.push(`/billing/bills/${editing.id}`)} disabled={pending}>
              {t("Don’t change", "न बदलें")}
            </Button>
          ) : (
            <Button size="lg" variant="outline" onClick={() => setClearOpen(true)} disabled={pending} title={t("Start a new bill", "नया बिल शुरू करें")}>
              <RotateCcw /> <span className="hidden sm:inline">{t("Clear", "साफ़")}</span>
            </Button>
          )}
        </div>
      </aside>

      <Dialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title={t("Clear this bill?", "बिल साफ़ करें?")}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setClearOpen(false)}>
              {t("No", "नहीं")}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                clearDraft();
                setClearOpen(false);
              }}
            >
              {t("Yes, clear", "हाँ, साफ़ करें")}
            </Button>
          </>
        }
      >
        <p className="text-[15px] text-ink-2">{t("Everything typed on this bill will be removed.", "इस बिल में लिखा सब कुछ हट जाएगा।")}</p>
      </Dialog>
    </div>
  );
}

function toInput(l: DraftLine) {
  return { qty: num(l.qty), weight: num(l.weight), rate: num(l.rate), labour: num(l.labour), discount: num(l.discount), type: l.type };
}

type ScannedItem = Parameters<typeof draftLineFromItem>[0] & { status: string; billNo: number | null };

/* scan a stock tag (camera, or a USB/Bluetooth scanner typing into the box) to add it as a filled line */
function TagScan({ onItem }: { onItem: (it: ScannedItem) => boolean }) {
  const t = useT();
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function find(raw: string) {
    const tag = raw.trim();
    if (!tag || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/items/search?tag=${encodeURIComponent(tag)}&all=1`);
      if (!res.ok) return void toast.error(t("Could not look up the tag. Try again.", "टैग नहीं ढूँढ पाए। फिर कोशिश करें।"));
      const it = ((await res.json()) as { items: ScannedItem[] }).items[0];
      if (!it) return void toast.error(t(`No item has the tag ${tag}.`, `टैग ${tag} किसी आइटम पर नहीं मिला।`));
      if (it.status !== "stock") return void toast.error(t(`${it.tag} is already sold (bill #${it.billNo}).`, `${it.tag} पहले ही बिक चुका है (बिल #${it.billNo})।`));
      if (!onItem(it)) return void toast.error(t(`${it.tag} is already on this bill.`, `${it.tag} इस बिल में पहले से है।`));
      toast.success(t(`${it.tag} added`, `${it.tag} जोड़ा`));
      setCode("");
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }

  return (
    <>
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          find(code);
        }}
      >
        <div className="relative flex-1">
          <ScanBarcode className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-gold" />
          <Input
            ref={input}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t("Scan or type a tag (e.g. SG-0001)", "टैग स्कैन करें या लिखें (जैसे SG-0001)")}
            aria-label={t("Tag", "टैग")}
            className="num pl-10 uppercase"
            autoComplete="off"
            enterKeyHint="go"
          />
        </div>
        <Button type="submit" variant="secondary" disabled={!code.trim() || busy}>
          {t("Add", "जोड़ें")}
        </Button>
        <Button type="button" variant="outline" onClick={() => setCamera(true)} aria-label={t("Scan with camera", "कैमरा से स्कैन करें")}>
          <Camera />
        </Button>
      </form>
      <ScannerDialog
        open={camera}
        onClose={() => setCamera(false)}
        onDetect={(text) => {
          setCamera(false);
          find(text);
        }}
      />
    </>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-[14.5px] text-ink-2">{label}</span>
      <span className="num text-[15.5px]">{value}</span>
    </div>
  );
}

/* ───────────── one product line ───────────── */

function LineEditor({
  n,
  line: l,
  calc: c,
  short,
  extra,
  bhav,
  onChange,
  onRemove,
  onAddedProduct,
}: {
  n: number;
  line: DraftLine;
  calc: ReturnType<typeof lineCalc>;
  short: StockShort | null;
  extra: string[];
  bhav: () => string;
  onChange: (p: Partial<DraftLine>) => void;
  onRemove?: () => void;
  onAddedProduct: (type: BillType, name: string) => void;
}) {
  const t = useT();
  const mode = priceMode(l.type);
  // weight + bhav boxes: weight segments, and a 999 murti sold by weight
  const weighed = lineByWeight(l);
  const byWeight = weighed;
  const lang = useLang();

  return (
    <li className="rounded-2xl border border-line bg-surface-2/60 p-3.5 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="num flex size-7 items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-white">{n}</span>
          {l.tag && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold-50 px-2 py-0.5 text-[12.5px] font-medium text-gold ring-1 ring-gold/25">
              <Tag className="size-3.5" /> {l.tag}
            </span>
          )}
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13.5px] text-muted hover:bg-danger-50 hover:text-danger"
          >
            <Trash className="size-4" /> {t("Remove", "हटाएँ")}
          </button>
        )}
      </div>

      {/* type */}
      <div className="mb-3">
        <div className="mb-1.5 text-[14.5px] font-medium">{t("Type", "प्रकार")}</div>
        <div role="radiogroup" onKeyDown={choiceKeys} aria-label={t("Type", "प्रकार")} className="flex flex-wrap gap-1.5">
          {billSegments().map((b) => (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={l.type === b.id}
              onClick={() =>
                l.type !== b.id &&
                onChange(
                  b.price === "mrp" || b.price === "amount"
                    ? { type: b.id, product: "", weight: "", rate: "" }
                    : { type: b.id, product: "", mrp: false, rate: l.rate || bhav() },
                )
              }
              className={cn(
                "h-10 rounded-xl border px-4 text-[15px] font-medium transition-all",
                l.type === b.id ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink-2 hover:border-ink/30 hover:text-ink",
              )}
            >
              {b[lang] || b.en}
            </button>
          ))}
        </div>
      </div>

      {mode === "either" && (
        <div className="mb-3">
          <div className="mb-1.5 text-[14.5px] font-medium">{t("Sold by", "कैसे बेचें")}</div>
          <div role="radiogroup" onKeyDown={choiceKeys} aria-label={t("Sold by", "कैसे बेचें")} className="grid grid-cols-2 gap-2 sm:max-w-md">
            {(
              [
                [false, t("Weight", "वज़न से"), t("(bhav + making) × g", "(भाव + मेकिंग) × g")],
                [true, "MRP", t("fixed price per piece", "प्रति पीस फिक्स कीमत")],
              ] as const
            ).map(([isMrp, title, sub]) => (
              <button
                key={String(isMrp)}
                type="button"
                role="radio"
                aria-checked={Boolean(l.mrp) === isMrp}
                onClick={() =>
                  Boolean(l.mrp) !== isMrp && onChange(isMrp ? { mrp: true, weight: "", rate: "", labour: "" } : { mrp: false, rate: bhav(), labour: "" })
                }
                className={cn(
                  "rounded-xl border px-3 py-2 text-left transition-all",
                  Boolean(l.mrp) === isMrp ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink-2 hover:border-ink/30",
                )}
              >
                <div className="text-[15px] font-semibold">{title}</div>
                <div className={cn("text-[12px]", Boolean(l.mrp) === isMrp ? "text-white/75" : "text-muted")}>{sub}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <ProductPicker type={l.type} value={l.product} extra={extra} onChange={(product) => onChange({ product })} onAdded={onAddedProduct} />

      <div className={cn("mt-3 grid grid-cols-2 gap-3", weighed ? "sm:grid-cols-5" : "sm:grid-cols-3")}>
        <Field label={t("Qty", "मात्रा")}>
          <Input inputMode="numeric" value={l.qty} onChange={(e) => onChange({ qty: int(e.target.value).slice(0, 5) })} className="num" />
        </Field>
        {weighed && (
          <>
            <Field label={t("Weight / pc", "वज़न / पीस")}>
              <AffixInput suffix="g" inputMode="decimal" value={l.weight} onChange={(e) => onChange({ weight: dec(e.target.value) })} placeholder="0.000" />
            </Field>
            <Field label={t("Bhav @ ₹/g", "भाव @ ₹/g")}>
              <AffixInput prefix="₹" inputMode="decimal" value={l.rate} onChange={(e) => onChange({ rate: dec(e.target.value) })} placeholder="0" />
            </Field>
          </>
        )}
        <Field
          label={
            byWeight
              ? l.type === "925"
                ? t("Labour @ ₹/g", "मज़दूरी @ ₹/g")
                : t("Making @ ₹/g", "मेकिंग @ ₹/g")
              : mode === "amount"
                ? t("Amount ₹", "रकम ₹")
                : t("Price (MRP) / pc", "कीमत (MRP) / पीस")
          }
        >
          <AffixInput prefix="₹" inputMode="decimal" value={l.labour} onChange={(e) => onChange({ labour: dec(e.target.value) })} placeholder="0" />
        </Field>
        <Field label={t("Discount ₹", "छूट ₹")} className="col-span-2 sm:col-span-1">
          <AffixInput prefix="₹" inputMode="decimal" value={l.discount} onChange={(e) => onChange({ discount: dec(e.target.value) })} placeholder="0" />
        </Field>
      </div>
      {short && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-danger/30 bg-danger-50 px-3 py-2.5 text-[13.5px] text-danger">
          <TriangleAlert className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">
            {short.none
              ? t(
                  `No ${productLabel(l.product, "en")} (${typeName(l.type, "en")}) in stock — add stock first.`,
                  `${productLabel(l.product, "hi")} (${typeName(l.type, "hi")}) स्टॉक में नहीं है — पहले स्टॉक जोड़ें।`,
                )
              : short.weighed
                ? t(
                    `Stock is less: only ${grams(short.left)} left, this bill needs ${grams(short.need)}. Add more stock.`,
                    `स्टॉक कम है: सिर्फ़ ${grams(short.left)} बचा है, इस बिल में ${grams(short.need)} चाहिए। और स्टॉक जोड़ें।`,
                  )
                : t(
                    `Stock is less: only ${short.left} pcs left, this bill needs ${short.need}. Add more stock.`,
                    `स्टॉक कम है: सिर्फ़ ${short.left} पीस बचे हैं, इस बिल में ${short.need} चाहिए। और स्टॉक जोड़ें।`,
                  )}
          </span>
          <Link
            href={`/goods/new?${new URLSearchParams({ type: l.type, item: l.product.trim() })}`}
            className="rounded-lg bg-danger px-2.5 py-1 text-[12.5px] font-semibold text-white hover:opacity-90"
          >
            {t("Add stock", "स्टॉक जोड़ें")}
          </Link>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-line pt-3">
        <span className="num text-[13.5px] text-muted">
          {byWeight
            ? `${num(l.qty)} × ${g3(num(l.weight))} g × (₹${num(l.rate)} + ₹${num(l.labour)})`
            : `${num(l.qty)} × ₹${num(l.labour)}`}
          {c.discount ? ` − ₹${c.discount}` : ""}
        </span>
        <span className="flex items-baseline gap-2">
          <span className="text-[14px] text-ink-2">{t("Amount", "रकम")}</span>
          <span className={cn("num text-[22px] font-semibold", c.amount < 0 ? "text-danger" : "text-ink")}>{rs(c.amount)}</span>
        </span>
      </div>
    </li>
  );
}

type StockShort = { none: boolean; left: number; need: number; weighed: boolean };

const typeName = (id: string, lang: "en" | "hi") => billTypeLabel(id, lang);

/** is this line priced (bhav + making) × weight? A 999 Murti line is unless MRP is chosen */
function lineByWeight(l: DraftLine): boolean {
  const m = priceMode(l.type);
  return m === "weight" || (m === "either" && !l.mrp);
}

/* past customers: typing a name (or mobile) shows people who bought before; a tap fills name + mobile */
function PastCustomers({ name, mobile, onPick }: { name: string; mobile: string; onPick: (c: CustomerHit) => void }) {
  const t = useT();
  const [hits, setHits] = useState<CustomerHit[]>([]);
  const q = mobile.length >= 3 && !name.trim() ? mobile : name.trim();

  useEffect(() => {
    if (q.length < 2) return;
    const ctl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/customers?q=${encodeURIComponent(q)}`, { signal: ctl.signal });
        if (res.ok) setHits(((await res.json()) as { customers: CustomerHit[] }).customers);
      } catch {
        /* typing went on, or offline */
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q]);

  const norm = (x: string) => x.trim().toLowerCase();
  // hide once the bill already has this customer's name and mobile
  const show = hits.filter((c) => !(norm(c.name) === norm(name) && c.mobile === mobile));
  if (q.length < 2 || !show.length) return null;
  return (
    <div className="mt-3">
      <div className="mb-1.5 text-[12.5px] text-muted">{t("Bought before — tap to fill", "पहले खरीदा है — भरने के लिए छुएँ")}</div>
      <div className="flex flex-wrap gap-2">
        {show.map((c) => (
          <button
            key={`${c.name}|${c.mobile}`}
            type="button"
            onClick={() => onPick(c)}
            className="rounded-xl border border-line-strong bg-surface px-3 py-1.5 text-left text-[14px] transition-colors hover:border-brand hover:bg-brand-50"
          >
            <span className="font-medium">{c.name || t("(no name)", "(नाम नहीं)")}</span>
            {c.mobile && <span className="num ml-1.5 text-ink-2">{c.mobile}</span>}
            <span className="ml-1.5 text-[12px] text-muted">
              · {c.bills} {c.bills === 1 ? t("bill", "बिल") : t("bills", "बिल")} · {fmtDate(c.lastDate)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
