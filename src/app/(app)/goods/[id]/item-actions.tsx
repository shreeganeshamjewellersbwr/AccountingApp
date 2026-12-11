"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Pencil, ReceiptText, Tag, Trash } from "lucide-react";
import { toast } from "sonner";
import { deleteItem } from "@/app/actions/items";
import { Dialog } from "@/components/client-ui";
import { useLang, useT } from "@/components/lang";
import { Button, ButtonLink } from "@/components/ui";
import { catLabel } from "@/lib/categories";
import { addLineToDraft, draftLineFromItem } from "@/lib/bill-draft";

type ItemLite = Parameters<typeof draftLineFromItem>[0] & { status: string };

export function ItemActions({ item, isOwner }: { item: ItemLite; isOwner: boolean }) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();

  function addToBill() {
    const added = addLineToDraft(draftLineFromItem(item));
    toast.success(
      added ? t(`${item.tag} added to the bill`, `${item.tag} बिल में जोड़ा`) : t(`${item.tag} is already on the bill`, `${item.tag} पहले से बिल में है`),
    );
    router.push("/billing");
  }

  function remove() {
    start(async () => {
      const res = await deleteItem(item.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`${item.tag} deleted`, `${item.tag} डिलीट हुआ`));
      setConfirm(false);
      router.push("/goods");
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {item.status === "stock" && (
        <Button onClick={addToBill}>
          <ReceiptText /> {t("Add to bill", "बिल में जोड़ें")}
        </Button>
      )}
      <ButtonLink href={`/goods/${item.id}/edit`} variant="outline">
        <Pencil /> {t("Edit", "बदलें")}
      </ButtonLink>
      <ButtonLink href={`/goods/new?copy=${item.id}`} variant="outline">
        <Copy /> {t("Copy", "कॉपी")}
      </ButtonLink>
      <ButtonLink href={`/barcode?ids=${item.id}`} variant="outline">
        <Tag /> {t("Label", "लेबल")}
      </ButtonLink>
      {isOwner && item.status === "stock" && (
        <Button variant="danger" onClick={() => setConfirm(true)}>
          <Trash /> {t("Delete", "डिलीट")}
        </Button>
      )}
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("Delete this item?", "आइटम डिलीट करें?")}
        subtitle={`${catLabel(item.category, lang)} · ${item.tag}`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              {t("No", "नहीं")}
            </Button>
            <Button variant="danger" onClick={remove} disabled={pending}>
              {pending ? t("Deleting…", "डिलीट हो रहा…") : t("Yes, delete", "हाँ, डिलीट करें")}
            </Button>
          </>
        }
      >
        <p className="text-[14px] text-ink-2">
          {t("This item will be removed from stock permanently. It cannot be undone.", "यह आइटम स्टॉक से हमेशा के लिए हट जाएगा। यह वापस नहीं आएगा।")}
        </p>
      </Dialog>
    </div>
  );
}
