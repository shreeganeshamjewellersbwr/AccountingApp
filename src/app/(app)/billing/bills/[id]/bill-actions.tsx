"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, Plus } from "lucide-react";
import { toast } from "sonner";
import { cancelBill } from "@/app/actions/bills";
import { Dialog } from "@/components/client-ui";
import { useT } from "@/components/lang";
import { Button, ButtonLink } from "@/components/ui";

export function BillActions({ billId, billNo, canCancel }: { billId: number; billNo: number; canCancel: boolean }) {
  const router = useRouter();
  const t = useT();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();

  function cancel() {
    start(async () => {
      const res = await cancelBill(billId);
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`Bill #${billNo} cancelled`, `बिल #${billNo} रद्द हुआ`));
      setConfirm(false);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <ButtonLink href="/billing">
        <Plus /> {t("New bill", "नया बिल")}
      </ButtonLink>
      {canCancel && (
        <Button variant="danger" onClick={() => setConfirm(true)}>
          <Ban /> {t("Cancel bill", "बिल रद्द करें")}
        </Button>
      )}
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t(`Cancel bill #${billNo}?`, `बिल #${billNo} रद्द करें?`)}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              {t("No", "नहीं")}
            </Button>
            <Button variant="danger" onClick={cancel} disabled={pending}>
              {pending ? t("Cancelling…", "रद्द हो रहा…") : t("Yes, cancel", "हाँ, रद्द करें")}
            </Button>
          </>
        }
      >
        <p className="text-[15px] text-ink-2">
          {t(
            "The bill number stays but the bill is struck through and left out of sales and balance due. Stock items on it go back into stock.",
            "बिल नंबर रहेगा पर बिल कटा दिखेगा और बिक्री व बाकी से हट जाएगा। इसके स्टॉक आइटम वापस स्टॉक में आ जाएँगे।",
          )}
        </p>
      </Dialog>
    </div>
  );
}
