"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { HandCoins, Trash } from "lucide-react";
import { toast } from "sonner";
import { addPayment, deletePayment } from "@/app/actions/payments";
import { Dialog, Segmented } from "@/components/client-ui";
import { useT } from "@/components/lang";
import { AffixInput, Button, Field, Input } from "@/components/ui";
import { rs } from "@/lib/format";

export function PaymentButton({
  customer,
  today,
  size = "md",
}: {
  customer?: { key: string; name: string; mobile: string; balance: number };
  today: string;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(customer?.name ?? "");
  const [mobile, setMobile] = useState(customer?.mobile ?? "");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"cash" | "upi" | "bank">("cash");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  function save() {
    start(async () => {
      const res = await addPayment({
        customerKey: customer?.key,
        customerName: name.trim(),
        mobile,
        amount: Number(amount),
        mode,
        payDate: date,
        note,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`${rs(Number(amount))} received`, `${rs(Number(amount))} जमा हुआ`));
      setOpen(false);
      setAmount("");
      setNote("");
      router.refresh();
    });
  }

  return (
    <>
      <Button size={size} onClick={() => setOpen(true)}>
        <HandCoins /> {t("Receive credit", "उधार जमा करें")}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("Credit payment", "उधार जमा")}
        subtitle={
          customer
            ? `${customer.name || customer.mobile} · ${t("balance", "बाकी")} ${rs(customer.balance)}`
            : t("The customer paid back credit", "ग्राहक ने उधार का पैसा दिया")
        }
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("Cancel", "रद्द")}
            </Button>
            <Button onClick={save} disabled={pending || !(Number(amount) > 0) || (!customer && !name.trim() && mobile.length !== 10)}>
              {pending ? t("Saving…", "सेव हो रहा…") : t("Save payment", "जमा करें")}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {!customer && (
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Customer name", "ग्राहक का नाम")}>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t("Mobile", "मोबाइल")}>
                <Input inputMode="tel" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))} />
              </Field>
            </div>
          )}
          <Field
            label={t("Amount", "रकम")}
            hint={
              customer && customer.balance > 0 ? (
                <button type="button" className="text-brand" onClick={() => setAmount(String(customer.balance))}>
                  {t("Full balance", "पूरा बाकी")} {rs(customer.balance)}
                </button>
              ) : undefined
            }
          >
            <AffixInput prefix="₹" inputMode="numeric" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} className="h-12 text-[19px] font-semibold" />
          </Field>
          <div className="flex items-end gap-3">
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: "cash", label: t("Cash", "नकद") },
                { value: "upi", label: "UPI" },
                { value: "bank", label: t("Bank", "बैंक") },
              ]}
            />
            <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="h-10 flex-1" />
          </div>
          <Field label={t("Note", "नोट")}>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </Dialog>
    </>
  );
}

export function DeletePaymentButton({ id }: { id: number }) {
  const router = useRouter();
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!confirm(t("Delete this payment entry?", "यह जमा एंट्री हटाएँ?"))) return;
        start(async () => {
          const res = await deletePayment(id);
          if (!res.ok) return void toast.error(res.error);
          toast.success(t("Entry deleted", "एंट्री हटाई गई"));
          router.refresh();
        });
      }}
      className="rounded-full p-1.5 text-muted hover:bg-danger-50 hover:text-danger"
      aria-label={t("Delete", "हटाएँ")}
    >
      <Trash className="size-3.5" />
    </button>
  );
}
