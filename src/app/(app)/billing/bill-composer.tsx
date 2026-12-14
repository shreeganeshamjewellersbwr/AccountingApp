"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Banknote, Building2, Camera, Check, Clock, Plus, RotateCcw, ScanBarcode, Smartphone, Tag, Trash, X } from "lucide-react";
import { createBill } from "@/app/actions/bills";
import { addProduct } from "@/app/actions/products";
import { Dialog } from "@/components/client-ui";
import { ScannerDialog } from "@/components/scanner-dialog";
import { useLang, useT } from "@/components/lang";
import { useLiveSilver } from "@/components/live-silver";
import { AffixInput, Button, Card, Divider, Field, Input, StepTitle, cn } from "@/components/ui";
import { BILL_TYPES, billTotals, labourPerGram, lineCalc, type BillType } from "@/lib/billing";
import { addLineToDraft, blankLine, clearDraft, draftLineFromItem, updateDraft, useDraft, type DraftLine } from "@/lib/bill-draft";
import { productOptions } from "@/lib/products";
import { fmtDate, rs } from "@/lib/format";

const num = (s: string) => {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};
const dec = (s: string) => s.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
const int = (s: string) => s.replace(/\D/g, "");
const g3 = (n: number) => (Math.round(n * 1000) / 1000).toLocaleString("en-IN", { maximumFractionDigits: 3 });

export function BillComposer({
  nextBillNo,
  today,
  extraProducts,
  rateKg,
}: {
  nextBillNo: number;
  today: string;
  extraProducts: Record<BillType, string[]>;
  /** the shop's silver rate for today, ₹/kg (0 when not set) */
  rateKg: number;
}) {
  const router = useRouter();
  const t = useT();
  const d = useDraft();
  const [pending, start] = useTransition();
  const [clearOpen, setClearOpen] = useState(false);
  const [extra, setExtra] = useState(extraProducts);
  // a fresh bill always shows one empty line to type into (its key stays stable)
  const [firstLine] = useState(() => blankLine());
  const live = useLiveSilver();

  const lines = d.lines.length ? d.lines : [firstLine];
  const calcs = lines.map((l) => lineCalc(toInput(l)));
  const tot = billTotals(lines.map(toInput), { cash: num(d.cash), upi: num(d.upi), bank: num(d.bank) });

  function setLine(key: string, patch: Partial<DraftLine>) {
    updateDraft((x) => {
      const base = x.lines.length ? x.lines : [firstLine];
      return { ...x, lines: base.map((l) => (l.key === key ? { ...l, ...patch } : l)) };
    });
  }

  function addLine() {
    const last = lines[lines.length - 1];
    // the new line starts with the same type, and the rate last typed for that type
    const type = last?.type ?? "925";
    const rate = [...lines].reverse().find((l) => l.type === type && l.rate)?.rate ?? "";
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
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const c = calcs[i];
      const n = lines.length > 1 ? t(`Line ${i + 1}: `, `लाइन ${i + 1}: `) : "";
      if (!l.product.trim()) return n + t("choose the product.", "प्रोडक्ट चुनें।");
      if (num(l.qty) < 1) return n + t("enter the quantity.", "मात्रा डालें।");
      if (num(l.weight) <= 0 && l.type !== "mrp") return n + t("enter the weight.", "वज़न डालें।");
      if (num(l.rate) <= 0 && l.type !== "mrp") return n + t("enter the rate.", "भाव डालें।");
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
      const res = await createBill({
        customerName: d.customerName,
        mobile: d.mobile,
        lines: lines.map((l) => ({ ...toInput(l), type: l.type, product: l.product.trim(), itemId: l.itemId })),
        cash: num(d.cash),
        upi: num(d.upi),
        bank: num(d.bank),
        note: d.note,
      });
      if (!res.ok) return void toast.error(res.error);
      clearDraft();
      toast.success(t(`Bill #${res.data!.billNo} saved`, `बिल #${res.data!.billNo} सेव हुआ`));
      router.push(`/billing/bills/${res.data!.id}`);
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
                <div className="num font-display text-[22px] leading-tight font-semibold text-brand">#{nextBillNo}</div>
                <div className="num text-[12px] text-muted">{fmtDate(today)}</div>
              </div>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("Customer name", "ग्राहक का नाम")}>
              <Input value={d.customerName} onChange={(e) => updateDraft((x) => ({ ...x, customerName: e.target.value }))} placeholder={t("Name", "नाम")} />
            </Field>
            <Field label={t("Mobile no. (optional)", "मोबाइल नं. (ज़रूरी नहीं)")}>
              <AffixInput
                prefix="+91"
                inputMode="tel"
                value={d.mobile}
                onChange={(e) => updateDraft((x) => ({ ...x, mobile: int(e.target.value).slice(0, 10) }))}
                placeholder={t("10 digits", "10 अंक")}
                className="pl-12"
              />
            </Field>
          </div>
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
              // rate: the one already typed on the bill for this type, else the shop's rate, else live silver
              const typed = [...d.lines].reverse().find((l) => l.type === line.type && l.rate)?.rate;
              const kg = rateKg > 0 ? rateKg : live?.ok ? live.indiaKg : 0;
              line.rate = typed ?? (kg > 0 ? String(Math.round(kg / 10) / 100) : "");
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
                extra={extra[l.type] ?? []}
                onChange={(p) => setLine(l.key, p)}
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
            <div className="num text-[14px] font-semibold text-brand">#{nextBillNo}</div>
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
          <Button size="lg" className="flex-1" onClick={save} disabled={pending || tot.payable <= 0}>
            <Check /> {pending ? t("Saving…", "सेव हो रहा…") : `${t("Save bill", "बिल सेव करें")}${tot.payable > 0 ? ` · ${rs(tot.payable)}` : ""}`}
          </Button>
          <Button size="lg" variant="outline" onClick={() => setClearOpen(true)} disabled={pending} title={t("Start a new bill", "नया बिल शुरू करें")}>
            <RotateCcw /> <span className="hidden sm:inline">{t("Clear", "साफ़")}</span>
          </Button>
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
  extra,
  onChange,
  onRemove,
  onAddedProduct,
}: {
  n: number;
  line: DraftLine;
  calc: ReturnType<typeof lineCalc>;
  extra: string[];
  onChange: (p: Partial<DraftLine>) => void;
  onRemove?: () => void;
  onAddedProduct: (type: BillType, name: string) => void;
}) {
  const t = useT();
  const lang = useLang();
  const live = useLiveSilver();
  const liveG = live?.ok ? Math.round(live.indiaKg / 10) / 100 : 0;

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
        <div role="radiogroup" aria-label={t("Type", "प्रकार")} className="flex flex-wrap gap-1.5">
          {BILL_TYPES.map((b) => (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={l.type === b.id}
              onClick={() => l.type !== b.id && onChange({ type: b.id, product: "" })}
              className={cn(
                "h-10 rounded-xl border px-4 text-[15px] font-medium transition-all",
                l.type === b.id ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink-2 hover:border-ink/30 hover:text-ink",
              )}
            >
              {b[lang]}
            </button>
          ))}
        </div>
      </div>

      <ProductPicker type={l.type} value={l.product} extra={extra} onChange={(product) => onChange({ product })} onAdded={onAddedProduct} />

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Field label={t("Qty", "मात्रा")}>
          <Input inputMode="numeric" value={l.qty} onChange={(e) => onChange({ qty: int(e.target.value).slice(0, 5) })} className="num" />
        </Field>
        <Field label={t("Weight / pc", "वज़न / पीस")}>
          <AffixInput suffix="g" inputMode="decimal" value={l.weight} onChange={(e) => onChange({ weight: dec(e.target.value) })} placeholder="0.000" />
        </Field>
        <Field label={t("Rate @ ₹/g", "भाव @ ₹/g")}>
          <AffixInput prefix="₹" inputMode="decimal" value={l.rate} onChange={(e) => onChange({ rate: dec(e.target.value) })} placeholder="0" />
        </Field>
        <Field label={labourPerGram(l.type) ? t("Labour @ ₹/g", "मज़दूरी @ ₹/g") : t("Labour / pc", "मज़दूरी / पीस")}>
          <AffixInput prefix="₹" inputMode="decimal" value={l.labour} onChange={(e) => onChange({ labour: dec(e.target.value) })} placeholder="0" />
        </Field>
        <Field label={t("Discount ₹", "छूट ₹")} className="col-span-2 sm:col-span-1">
          <AffixInput prefix="₹" inputMode="decimal" value={l.discount} onChange={(e) => onChange({ discount: dec(e.target.value) })} placeholder="0" />
        </Field>
      </div>
      {l.type !== "gold" && l.type !== "mrp" && liveG > 0 && (
        <p className="mt-1.5 text-[13px] text-muted">{t(`Live market silver (999): ₹${liveG}/g`, `लाइव बाज़ार चाँदी (999): ₹${liveG}/g`)}</p>
      )}

      <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-line pt-3">
        <span className="num text-[13.5px] text-muted">
          {labourPerGram(l.type)
            ? `${num(l.qty)} × ${g3(num(l.weight))} g × (₹${num(l.rate)} + ₹${num(l.labour)})`
            : `${num(l.qty)} × (${g3(num(l.weight))} g × ₹${num(l.rate)} + ₹${num(l.labour)})`}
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

/* product name: pick from the type's list, or type a new one and add it to the list */
function ProductPicker({
  type,
  value,
  extra,
  onChange,
  onAdded,
}: {
  type: BillType;
  value: string;
  extra: string[];
  onChange: (v: string) => void;
  onAdded: (type: BillType, name: string) => void;
}) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [adding, startAdd] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const options = useMemo(() => productOptions(type, extra, lang), [type, extra, lang]);
  const selected = options.find((o) => o.name === value);
  const q = value.trim().toLowerCase();
  const shown = !q || selected ? options : options.filter((o) => o.label.toLowerCase().includes(q) || o.name.toLowerCase().includes(q));
  const exact = options.find((o) => o.name.toLowerCase() === q || o.label.toLowerCase() === q);
  const typeName = BILL_TYPES.find((b) => b.id === type)![lang];

  function pick(name: string) {
    onChange(name);
    setOpen(false);
  }

  function addNew() {
    const name = value.trim();
    if (!name) return;
    startAdd(async () => {
      const res = await addProduct({ type, name });
      if (!res.ok) return void toast.error(res.error);
      onAdded(type, res.data!.name);
      pick(res.data!.name);
      toast.success(t(`“${res.data!.name}” added to ${typeName}`, `“${res.data!.name}” ${typeName} में जोड़ा`));
    });
  }

  return (
    <div
      ref={box}
      className="relative"
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <Field label={t("Product", "प्रोडक्ट")}>
        <div className="relative">
          <Input
            value={selected ? selected.label : value}
            onChange={(e) => {
              onChange(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (exact) pick(exact.name);
                else if (shown.length === 1) pick(shown[0].name);
                else if (value.trim()) addNew();
              }
              if (e.key === "Escape") setOpen(false);
            }}
            placeholder={t(`Choose or type a ${typeName} product`, `${typeName} का प्रोडक्ट चुनें या लिखें`)}
            className="pr-10"
            autoComplete="off"
          />
          {value && (
            <button
              type="button"
              aria-label={t("Clear", "साफ़")}
              onClick={() => {
                onChange("");
                setOpen(true);
              }}
              className="absolute inset-y-0 right-2 my-auto flex size-8 items-center justify-center rounded-lg text-muted hover:bg-ink/5"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </Field>
      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-2xl border border-line bg-surface p-1.5 shadow-[var(--shadow-lift)]">
          {shown.map((o) => (
            <button
              key={o.name}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o.name)}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-surface-2",
                o.name === value && "bg-brand-50 text-brand",
              )}
            >
              {o.label}
              {o.name === value && <Check className="size-4" />}
            </button>
          ))}
          {value.trim() && !exact && (
            <button
              type="button"
              disabled={adding}
              onMouseDown={(e) => e.preventDefault()}
              onClick={addNew}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[15px] font-medium text-brand hover:bg-brand-50"
            >
              <Plus className="size-4" />
              {adding ? t("Adding…", "जोड़ रहा…") : t(`Add “${value.trim()}” to ${typeName}`, `“${value.trim()}” ${typeName} में जोड़ें`)}
            </button>
          )}
          {!shown.length && !value.trim() && (
            <p className="px-3 py-3 text-[14px] text-muted">
              {t(`No ${typeName} products yet — type a name to add one.`, `${typeName} में अभी कोई प्रोडक्ट नहीं — नाम लिखकर जोड़ें।`)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
