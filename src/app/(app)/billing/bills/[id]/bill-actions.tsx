"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cancelBill, deleteBill } from "@/app/actions/bills";
import { Dialog } from "@/components/client-ui";
import { useT } from "@/components/lang";
import { Button, ButtonLink } from "@/components/ui";

export function BillActions({ billId, billNo, isOwner, cancelled }: { billId: number; billNo: number; isOwner: boolean; cancelled: boolean }) {
  const router = useRouter();
  const t = useT();
  const [confirm, setConfirm] = useState<null | "cancel" | "delete">(null);
  const [pending, start] = useTransition();

  function cancel() {
    start(async () => {
      const res = await cancelBill(billId);
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`Bill #${billNo} cancelled`, `बिल #${billNo} रद्द हुआ`));
      setConfirm(null);
      router.refresh();
    });
  }

  function remove() {
    start(async () => {
      const res = await deleteBill(billId);
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`Bill #${billNo} deleted`, `बिल #${billNo} हटाया गया`));
      setConfirm(null);
      router.push("/billing/bills");
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <ButtonLink href={`/print/bill/${billId}`} variant="outline">
        <Printer /> {t("Receipt", "रसीद")}
      </ButtonLink>
      {isOwner && !cancelled && (
        <ButtonLink href={`/billing?edit=${billId}`} variant="outline">
          <Pencil /> {t("Edit", "बदलें")}
        </ButtonLink>
      )}
      <ButtonLink href="/billing">
        <Plus /> {t("New bill", "नया बिल")}
      </ButtonLink>
      {isOwner && !cancelled && (
        <Button variant="danger" onClick={() => setConfirm("cancel")}>
          <Ban /> {t("Cancel bill", "बिल रद्द करें")}
        </Button>
      )}
      {isOwner && (
        <Button variant="danger" onClick={() => setConfirm("delete")}>
          <Trash2 /> {t("Delete", "हटाएँ")}
        </Button>
      )}
      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === "delete" ? t(`Delete bill #${billNo}?`, `बिल #${billNo} हटाएँ?`) : t(`Cancel bill #${billNo}?`, `बिल #${billNo} रद्द करें?`)}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              {t("No", "नहीं")}
            </Button>
            {confirm === "delete" ? (
              <Button variant="danger" onClick={remove} disabled={pending}>
                {pending ? t("Deleting…", "हट रहा…") : t("Yes, delete", "हाँ, हटाएँ")}
              </Button>
            ) : (
              <Button variant="danger" onClick={cancel} disabled={pending}>
                {pending ? t("Cancelling…", "रद्द हो रहा…") : t("Yes, cancel", "हाँ, रद्द करें")}
              </Button>
            )}
          </>
        }
      >
        <p className="text-[15px] text-ink-2">
          {confirm === "delete"
            ? t(
                "The bill is removed for good, as if it was never made (use this for test or wrong bills). Stock items on it go back into stock. If it is the last bill, its number is used again for the next bill.",
                "बिल हमेशा के लिए हट जाएगा, जैसे बना ही नहीं (टेस्ट या गलत बिल के लिए)। इसके स्टॉक आइटम वापस स्टॉक में आ जाएँगे। अगर यह आख़िरी बिल है तो अगला बिल इसी नंबर से बनेगा।",
              )
            : t(
                "The bill number stays but the bill is struck through and left out of sales and balance due. Stock items on it go back into stock.",
                "बिल नंबर रहेगा पर बिल कटा दिखेगा और बिक्री व बाकी से हट जाएगा। इसके स्टॉक आइटम वापस स्टॉक में आ जाएँगे।",
              )}
        </p>
      </Dialog>
    </div>
  );
}
