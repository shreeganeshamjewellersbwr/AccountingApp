"use client";

import { asLabelTemplate } from "@/lib/label-fields";
import { CODE_DIGITS, isValidPriceCode, prOnTag } from "@/lib/price-code";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { addUser, changeMyPin, removeCategory, resetUserPin, saveSettings, updateUser } from "@/app/actions/settings";
import { Dialog, Segmented } from "@/components/client-ui";
import { useT } from "@/components/lang";
import { AffixInput, Badge, Button, Card, CardHeader, Field, Input, Select, Textarea, cn } from "@/components/ui";
import { PURITY_PRESETS } from "@/lib/calc";
import { LANG_NAMES, type Lang } from "@/lib/i18n";
import { PIN_LENGTH, cleanPin } from "@/lib/pin-rules";

type S = {
  shopName: string;
  address: string;
  mobile: string;
  footer: string;
  tagPrefix: string;
  tagSeq: number;
  defaultPurity: number;
  defaultLabourType: string;
  defaultLabour: number;
  pricingBasis: string;
  paperSize: string;
  labelTemplate: string;
  priceCode: string;
  printLang: string;
  importDuty: number;
};

/** shows what each digit becomes, and a sample rate, so the owner can check the code */
function priceCodeHint(code: string, t: (en: string, hi: string) => string): string {
  if (!code) return t("Empty: tags show PR as plain numbers like 2.60", "खाली: टैग पर PR सीधे अंकों में, जैसे 2.60");
  if (!isValidPriceCode(code)) return t("Needs 10 different letters", "10 अलग-अलग अक्षर चाहिए");
  const map = [...CODE_DIGITS].map((d, i) => `${d}=${code[i]}`).join(" ");
  return `${map} · 2.60 → ${prOnTag(260_000, code)}`;
}

export function ShopSettingsForm({ initial }: { initial: S }) {
  const router = useRouter();
  const t = useT();
  const [s, setS] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof S>(k: K, v: S[K]) => setS((x) => ({ ...x, [k]: v }));

  function save() {
    start(async () => {
      const res = await saveSettings({
        ...s,
        tagSeq: Number(s.tagSeq),
        defaultPurity: Number(s.defaultPurity),
        defaultLabour: Number(s.defaultLabour),
        defaultLabourType: s.defaultLabourType === "fixed" ? "fixed" : "per_gram",
        pricingBasis: s.pricingBasis === "net" ? "net" : "fine",
        paperSize: (["58", "80", "a5"].includes(s.paperSize) ? s.paperSize : "58") as "58" | "80" | "a5",
        labelTemplate: asLabelTemplate(s.labelTemplate),
        printLang: s.printLang === "hi" ? "hi" : "en",
        importDuty: Number(s.importDuty) || 0,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(t("Settings saved", "सेटिंग सेव हुई"));
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="space-y-4"
    >
      <Card>
        <CardHeader title={t("Shop", "दुकान")} subtitle={t("Printed at the top and bottom of bills", "बिल के ऊपर और नीचे छपता है")} />
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <Field label={t("Shop name", "दुकान का नाम")}>
            <Input value={s.shopName} onChange={(e) => set("shopName", e.target.value)} />
          </Field>
          <Field label={t("Mobile", "मोबाइल")}>
            <Input value={s.mobile} onChange={(e) => set("mobile", e.target.value)} placeholder={t("Printed on bills", "बिल पर छपेगा")} />
          </Field>
          <Field label={t("Address", "पता")} className="sm:col-span-2">
            <Textarea value={s.address} onChange={(e) => set("address", e.target.value)} rows={2} />
          </Field>
          <Field label={t("Bill footer line", "बिल की आख़िरी लाइन")} className="sm:col-span-2">
            <Input value={s.footer} onChange={(e) => set("footer", e.target.value)} />
          </Field>
          <Field
            label={t("Print language", "छपाई की भाषा")}
            hint={t("For bills, WhatsApp text and labels — whoever prints them", "बिल, WhatsApp संदेश और लेबल के लिए — कोई भी छापे")}
            className="sm:col-span-2"
          >
            <Segmented
              value={s.printLang === "hi" ? "hi" : "en"}
              onChange={(v: Lang) => set("printLang", v)}
              options={[
                { value: "en", label: LANG_NAMES.en },
                { value: "hi", label: LANG_NAMES.hi },
              ]}
            />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title={t("Pricing method", "कीमत का तरीका")} subtitle={t("Which weight the silver price is charged on", "चाँदी की कीमत किस वज़न पर लगती है")} />
        <div className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5">
          {[
            {
              v: "fine",
              t: t("On fine weight (net × purity)", "फाइन वज़न पर (नेट × टंच)"),
              d: t("Silver = net × purity% × rate — the spec’s method", "चाँदी = नेट × टंच% × भाव — स्पेक का तरीका"),
            },
            {
              v: "net",
              t: t("On net weight", "नेट वज़न पर"),
              d: t("Silver = net × rate — purity is for information only", "चाँदी = नेट × भाव — टंच सिर्फ़ जानकारी के लिए"),
            },
          ].map((o) => (
            <button
              type="button"
              key={o.v}
              onClick={() => set("pricingBasis", o.v)}
              className={cn(
                "rounded-xl border px-4 py-3 text-left transition-all",
                s.pricingBasis === o.v ? "border-brand bg-brand-50 ring-2 ring-brand/15" : "border-line hover:border-line-strong",
              )}
            >
              <div className="text-[14.5px] font-medium">{o.t}</div>
              <div className="text-[12.5px] text-muted">{o.d}</div>
            </button>
          ))}
          <p className="text-[12px] text-muted sm:col-span-2">
            {t(
              "After a change, new bills and today’s prices use the new method. Old bills do not change.",
              "बदलने पर नए बिल और आज की कीमतें नए तरीके से बनेंगी। पुराने बिल नहीं बदलते।",
            )}
          </p>
        </div>
      </Card>

      <Card>
        <CardHeader
          title={t("Live market price", "लाइव बाज़ार भाव")}
          subtitle={t("Used only for the live price shown on screen — bills use your shop rate", "सिर्फ़ स्क्रीन पर दिखने वाले लाइव भाव के लिए — बिल आपके दुकान भाव से बनते हैं")}
        />
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <Field
            label={t("India import duty %", "भारत इम्पोर्ट ड्यूटी %")}
            hint={t("Added to the international price. 15% since May 2026 — change it if the government changes it.", "अंतरराष्ट्रीय भाव में जुड़ती है। मई 2026 से 15% — सरकार बदले तो यहाँ बदलें।")}
          >
            <AffixInput
              suffix="%"
              inputMode="decimal"
              value={String(s.importDuty)}
              onChange={(e) => set("importDuty", Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
            />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title={t("Defaults", "डिफ़ॉल्ट")} subtitle={t("Pre-filled when adding a new item", "नया आइटम डालते समय पहले से भरे रहेंगे")} />
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-5">
          <Field label={t("Tag prefix", "टैग प्रीफ़िक्स")} hint={`${t("Next tag", "अगला टैग")}: ${s.tagPrefix.toUpperCase()}${String(s.tagSeq).padStart(4, "0")}`}>
            <Input value={s.tagPrefix} onChange={(e) => set("tagPrefix", e.target.value.toUpperCase())} className="num uppercase" />
          </Field>
          <Field label={t("Next tag number", "अगला टैग नंबर")}>
            <Input inputMode="numeric" value={String(s.tagSeq)} onChange={(e) => set("tagSeq", Number(e.target.value.replace(/\D/g, "")) || 1)} className="num" />
          </Field>
          <Field label={t("Default purity %", "डिफ़ॉल्ट टंच %")}>
            <Select value={String(s.defaultPurity)} onChange={(e) => set("defaultPurity", Number(e.target.value))}>
              {Array.from(new Set([...PURITY_PRESETS, s.defaultPurity])).map((p) => (
                <option key={p} value={p}>
                  {p}%
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("Labour type", "मज़दूरी प्रकार")}>
            <Select value={s.defaultLabourType} onChange={(e) => set("defaultLabourType", e.target.value)}>
              <option value="per_gram">{t("Per gram", "प्रति ग्राम")}</option>
              <option value="fixed">{t("Fixed per piece", "फिक्स प्रति पीस")}</option>
            </Select>
          </Field>
          <Field label={t("Default labour ₹", "डिफ़ॉल्ट मज़दूरी ₹")}>
            <AffixInput prefix="₹" inputMode="decimal" value={String(s.defaultLabour)} onChange={(e) => set("defaultLabour", Number(e.target.value.replace(/[^\d.]/g, "")) || 0)} />
          </Field>
          <Field label={t("Bill paper", "बिल पेपर")}>
            <Select value={s.paperSize} onChange={(e) => set("paperSize", e.target.value)}>
              <option value="58">{t("58 mm thermal", "58 mm थर्मल")}</option>
              <option value="80">{t("80 mm thermal", "80 mm थर्मल")}</option>
              <option value="a5">A5 / A4</option>
            </Select>
          </Field>
          <Field label={t("Label size", "लेबल साइज़")}>
            <Select value={s.labelTemplate} onChange={(e) => set("labelTemplate", e.target.value)}>
              <option value="tag2">{t("Two-sided folding tag (front + back)", "दो तरफ़ा मोड़ने वाला टैग (आगे + पीछे)")}</option>
              <option value="tag">{t("Jewellery tag 95×12", "ज्वेलरी टैग 95×12")}</option>
              <option value="label50">{t("Thermal label 50×25", "थर्मल लेबल 50×25")}</option>
              <option value="a4">{t("A4 sheet, 24 labels", "A4 शीट 24 लेबल")}</option>
            </Select>
          </Field>
          <Field
            label={t("Secret price code", "गुप्त भाव कोड")}
            hint={priceCodeHint(s.priceCode, t)}
          >
            <Input
              value={s.priceCode}
              maxLength={10}
              autoComplete="off"
              spellCheck={false}
              placeholder={t("10 letters, e.g. BLACKHORSE", "10 अक्षर, जैसे BLACKHORSE")}
              onChange={(e) => set("priceCode", e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
              className="num uppercase tracking-[0.2em]"
            />
          </Field>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t("Saving…", "सेव हो रहा…") : t("Save settings", "सेटिंग सेव करें")}
        </Button>
      </div>
    </form>
  );
}

export function CategoryManager({ extra }: { extra: string[] }) {
  const router = useRouter();
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader
        title={t("Shop’s own categories", "दुकान की अपनी श्रेणियाँ")}
        subtitle={t("Added from “All / new” when entering an item", "नया आइटम डालते समय “सभी / नई” से जोड़ी गई")}
      />
      <div className="flex flex-wrap gap-2 p-4 sm:p-5">
        {extra.length === 0 && (
          <span className="text-[13px] text-muted">
            {t("None yet — the 42 preset categories are always available.", "अभी कोई नहीं — 42 तैयार श्रेणियाँ हमेशा मिलती हैं।")}
          </span>
        )}
        {extra.map((c) => (
          <span key={c} className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-2 py-1 pr-1 pl-3 text-[13.5px]">
            {c}
            <button
              type="button"
              disabled={pending}
              aria-label={t(`Remove ${c}`, `${c} हटाएँ`)}
              className="rounded-full p-1 text-muted hover:bg-danger-50 hover:text-danger"
              onClick={() =>
                start(async () => {
                  const res = await removeCategory(c);
                  if (!res.ok) return void toast.error(res.error);
                  router.refresh();
                })
              }
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
      </div>
    </Card>
  );
}

type U = { id: number; name: string; role: string; active: boolean };

export function UserManager({ users, meId }: { users: U[]; meId: number }) {
  const router = useRouter();
  const t = useT();
  const [pending, start] = useTransition();
  const [addOpen, setAddOpen] = useState(false);
  const [pinFor, setPinFor] = useState<U | null>(null);
  const [renameFor, setRenameFor] = useState<U | null>(null);
  const [newName, setNewName] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"staff" | "owner">("staff");
  const [pin, setPin] = useState("");
  const [newLang, setNewLang] = useState<Lang>("en");

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, msg: string, after?: () => void) {
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error ?? t("Failed", "नहीं हुआ"));
      toast.success(msg);
      after?.();
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader
        title={t("Users & PINs", "यूज़र और PIN")}
        subtitle={t("Staff never see purchase prices or profit", "स्टाफ़ को खरीद कीमत और मुनाफ़ा नहीं दिखता")}
        action={
          <Button size="sm" variant="soft" onClick={() => setAddOpen(true)}>
            <Plus /> {t("New user", "नया यूज़र")}
          </Button>
        }
      />
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {users.map((u) => (
          <li key={u.id} className={cn("flex flex-wrap items-center gap-3 px-5 py-3", !u.active && "opacity-55")}>
            <span className="flex size-9 items-center justify-center rounded-full bg-gold-50 font-display font-semibold text-gold ring-1 ring-gold/20">
              {u.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[14.5px] font-medium">
                {u.name} {u.id === meId && <span className="text-[12px] text-muted">{t("(you)", "(आप)")}</span>}
              </div>
              <div className="flex gap-1.5">
                <Badge tone={u.role === "owner" ? "brand" : "silver"}>{u.role === "owner" ? t("Owner", "मालिक") : t("Staff", "स्टाफ़")}</Badge>
                {!u.active && <Badge tone="danger">{t("Inactive", "बंद")}</Badge>}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setNewName(u.name);
                  setRenameFor(u);
                }}
              >
                <Pencil /> {t("Rename", "नाम बदलें")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPinFor(u)}>
                <KeyRound /> PIN
              </Button>
              {u.id !== meId && (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => run(() => updateUser({ id: u.id, role: u.role === "owner" ? "staff" : "owner" }), t("Role changed", "भूमिका बदली"))}
                  >
                    {u.role === "owner" ? t("Make staff", "स्टाफ़ बनाएँ") : t("Make owner", "मालिक बनाएँ")}
                  </Button>
                  <Button
                    size="sm"
                    variant={u.active ? "danger" : "soft"}
                    disabled={pending}
                    onClick={() =>
                      run(
                        () => updateUser({ id: u.id, active: !u.active }),
                        u.active ? t("User deactivated", "यूज़र बंद किया") : t("User activated", "यूज़र चालू किया"),
                      )
                    }
                  >
                    {u.active ? t("Deactivate", "बंद करें") : t("Activate", "चालू करें")}
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Dialog
        open={!!renameFor}
        onClose={() => setRenameFor(null)}
        title={t("Rename", "नाम बदलें")}
        size="sm"
        footer={
          <Button
            disabled={pending || !newName.trim() || newName.trim() === renameFor?.name}
            onClick={() =>
              renameFor &&
              run(() => updateUser({ id: renameFor.id, name: newName }), t(`Renamed to ${newName.trim()}`, `नाम बदलकर ${newName.trim()} किया`), () =>
                setRenameFor(null),
              )
            }
          >
            {t("Save name", "नाम सेव करें")}
          </Button>
        }
      >
        <Field label={t("Name", "नाम")} hint={t("Shown on the login screen and on bills they make", "लॉगिन स्क्रीन और उनके बनाए बिल पर दिखेगा")}>
          <Input value={newName} maxLength={60} onChange={(e) => setNewName(e.target.value)} autoFocus />
        </Field>
      </Dialog>

      <Dialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t("New user", "नया यूज़र")}
        size="sm"
        footer={
          <Button
            disabled={pending || !name.trim() || pin.length < 4}
            onClick={() =>
              run(() => addUser({ name, role, pin, lang: newLang }), t(`${name} added`, `${name} जोड़ा गया`), () => {
                setAddOpen(false);
                setName("");
                setPin("");
              })
            }
          >
            {t("Add", "जोड़ें")}
          </Button>
        }
      >
        <div className="space-y-3">
          <Field label={t("Name", "नाम")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Segmented
            value={role}
            onChange={setRole}
            options={[
              { value: "staff", label: t("Staff", "स्टाफ़") },
              { value: "owner", label: t("Owner", "मालिक") },
            ]}
          />
          <Field label={t("App language", "ऐप की भाषा")}>
            <Segmented
              value={newLang}
              onChange={setNewLang}
              options={[
                { value: "en", label: LANG_NAMES.en },
                { value: "hi", label: LANG_NAMES.hi },
              ]}
            />
          </Field>
          <Field label={t("PIN (4 digits)", "PIN (4 अंक)")}>
            <Input inputMode="numeric" maxLength={PIN_LENGTH} value={pin} onChange={(e) => setPin(cleanPin(e.target.value))} className="num tracking-[0.3em]" />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={pinFor != null}
        onClose={() => setPinFor(null)}
        title={t(`New PIN for ${pinFor?.name ?? ""}`, `${pinFor?.name ?? ""} का नया PIN`)}
        subtitle={t("They will be logged out on their other devices", "उसके बाकी फ़ोन से लॉग आउट हो जाएगा")}
        size="sm"
        footer={
          <Button
            disabled={pending || pin.length < 4}
            onClick={() =>
              pinFor &&
              run(() => resetUserPin({ id: pinFor.id, pin }), t("PIN changed", "PIN बदला गया"), () => {
                setPinFor(null);
                setPin("");
              })
            }
          >
            {t("Save PIN", "PIN सेव करें")}
          </Button>
        }
      >
        <Field label={t("New PIN (4 digits)", "नया PIN (4 अंक)")}>
          <Input inputMode="numeric" maxLength={PIN_LENGTH} value={pin} onChange={(e) => setPin(cleanPin(e.target.value))} className="num tracking-[0.3em]" autoFocus />
        </Field>
      </Dialog>
    </Card>
  );
}

export function ChangeMyPin() {
  const t = useT();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader title={t("Change my PIN", "मेरा PIN बदलें")} />
      <form
        className="grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await changeMyPin({ current, next });
            if (!res.ok) return void toast.error(res.error);
            toast.success(t("PIN changed", "PIN बदल गया"));
            setCurrent("");
            setNext("");
          });
        }}
      >
        <Field label={t("Current PIN", "पुराना PIN")}>
          <Input type="password" inputMode="numeric" maxLength={PIN_LENGTH} value={current} onChange={(e) => setCurrent(cleanPin(e.target.value))} />
        </Field>
        <Field label={t("New PIN (4 digits)", "नया PIN (4 अंक)")}>
          <Input type="password" inputMode="numeric" maxLength={PIN_LENGTH} value={next} onChange={(e) => setNext(cleanPin(e.target.value))} />
        </Field>
        <Button type="submit" variant="secondary" disabled={pending || current.length !== PIN_LENGTH || next.length !== PIN_LENGTH}>
          {t("Change", "बदलें")}
        </Button>
      </form>
    </Card>
  );
}
