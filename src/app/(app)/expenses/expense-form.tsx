"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash } from "lucide-react";
import { toast } from "sonner";
import { addExpense, deleteExpense } from "@/app/actions/expenses";
import { Chip, Segmented, choiceKeys } from "@/components/client-ui";
import { useLang, useT } from "@/components/lang";
import { AffixInput, Button, Field, Input } from "@/components/ui";
import { EXPENSE_PRESETS, expenseLabel, rupees } from "@/lib/expenses";

/** pick what it was for, type the amount, Enter */
export function ExpenseForm({ day, own }: { day: string; own: string[] }) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [kind, setKind] = useState("");
  const [other, setOther] = useState(false);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"cash" | "upi">("cash");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const amountRef = useRef<HTMLInputElement>(null);
  const kinds = [...EXPENSE_PRESETS.map((p) => p.id as string), ...own];

  function pick(k: string) {
    setOther(false);
    setKind(k);
    amountRef.current?.focus();
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    start(async () => {
      const res = await addExpense({ spentOn: day, category: kind, amount: Number(amount) || 0, mode, note });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${expenseLabel(kind.trim(), lang)} · ${rupees(Number(amount))}`);
      setKind("");
      setOther(false);
      setAmount("");
      setNote("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div>
        <div className="mb-1.5 text-[14.5px] font-medium">{t("What for?", "किसलिए?")}</div>
        <div role="radiogroup" aria-label={t("What for?", "किसलिए?")} onKeyDown={choiceKeys} className="flex flex-wrap gap-1.5">
          {kinds.map((k) => (
            <Chip key={k} active={!other && kind === k} onClick={() => pick(k)}>
              {expenseLabel(k, lang)}
            </Chip>
          ))}
          <Chip
            active={other}
            onClick={() => {
              setOther(true);
              setKind("");
            }}
          >
            {t("Other…", "अन्य…")}
          </Chip>
        </div>
        {other && (
          <Input
            autoFocus
            value={kind}
            maxLength={60}
            onChange={(e) => setKind(e.target.value)}
            aria-label={t("Name of the expense", "खर्च का नाम")}
            placeholder={t("Write what it was for", "किसलिए खर्च हुआ, लिखें")}
            className="mt-2"
          />
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Amount", "रकम")} htmlFor="expense-amount">
          <AffixInput
            id="expense-amount"
            ref={amountRef}
            prefix="₹"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
          />
        </Field>
        <Field label={t("Note (optional)", "नोट (ज़रूरी नहीं)")} htmlFor="expense-note">
          <Input id="expense-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "cash", label: t("Cash", "नकद") },
            { value: "upi", label: "UPI" },
          ]}
        />
        <Button type="submit" disabled={pending || !kind.trim() || !(Number(amount) > 0)}>
          <Plus /> {pending ? t("Saving…", "सेव हो रहा…") : t("Add expense", "खर्च जोड़ें")}
        </Button>
      </div>
    </form>
  );
}

/** jump to any day */
export function DayPicker({ day, today }: { day: string; today: string }) {
  const router = useRouter();
  const t = useT();
  return (
    <div className="w-44">
    <Input
      type="date"
      aria-label={t("Day", "दिन")}
      value={day}
      max={today}
      onChange={(e) => e.target.value && router.push(e.target.value >= today ? "/expenses" : `/expenses?day=${e.target.value}`)}
      className="h-11"
    />
    </div>
  );
}

export function DeleteExpenseButton({ id, label }: { id: number; label: string }) {
  const router = useRouter();
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!confirm(t(`Delete “${label}”?`, `“${label}” हटाएँ?`))) return;
        start(async () => {
          const res = await deleteExpense(id);
          if (!res.ok) return void toast.error(res.error);
          toast.success(t("Expense deleted", "खर्च हटाया गया"));
          router.refresh();
        });
      }}
      className="rounded-full p-2 text-muted hover:bg-danger-50 hover:text-danger"
      aria-label={t(`Delete ${label}`, `${label} हटाएँ`)}
    >
      <Trash className="size-4" />
    </button>
  );
}
