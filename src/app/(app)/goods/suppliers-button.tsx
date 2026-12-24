"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { addSupplier, removeSupplier } from "@/app/actions/suppliers";
import { Dialog } from "@/components/client-ui";
import { useT } from "@/components/lang";
import { Button, Input } from "@/components/ui";

/** the supplier list: names added here are the choices in the form and in the Excel's Supplier dropdown */
export function SuppliersButton({ suppliers, isOwner }: { suppliers: string[]; isOwner: boolean }) {
  const router = useRouter();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pending, start] = useTransition();

  function add() {
    if (!name.trim()) return;
    start(async () => {
      const res = await addSupplier(name);
      if (!res.ok) return void toast.error(res.error);
      const n = res.data!.name;
      toast.success(res.data!.added ? t(`${n} added`, `${n} जोड़ा`) : t(`${n} is already in the list`, `${n} पहले से सूची में है`));
      setName("");
      router.refresh();
    });
  }

  function remove(n: string) {
    start(async () => {
      const res = await removeSupplier(n);
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`${n} removed (old stock keeps the name)`, `${n} हटाया (पुराने स्टॉक में नाम रहेगा)`));
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="outline" className="mb-4" onClick={() => setOpen(true)}>
        <Truck /> {t(`Suppliers (${suppliers.length})`, `सप्लायर (${suppliers.length})`)}
      </Button>
      {open && (
        <Dialog
          open
          onClose={() => setOpen(false)}
          title={t("Suppliers", "सप्लायर")}
          footer={
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("Done", "हो गया")}
            </Button>
          }
        >
          <form
            className="mb-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("New supplier name", "नए सप्लायर का नाम")} aria-label={t("New supplier name", "नए सप्लायर का नाम")} maxLength={80} autoFocus />
            <Button type="submit" disabled={pending || !name.trim()}>
              <Plus /> {t("Add", "जोड़ें")}
            </Button>
          </form>
          <p className="mb-4 text-[12.5px] text-muted">
            {t("These names come in the Excel's Supplier list. After adding a name, download the Excel again.", "ये नाम Excel की सप्लायर सूची में आते हैं। नया नाम जोड़ने के बाद Excel फिर से डाउनलोड करें।")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {suppliers.length === 0 && <span className="text-[13px] text-muted">{t("None yet", "अभी कोई नहीं")}</span>}
            {suppliers.map((n) => (
              <span key={n} className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line-strong bg-surface px-2.5 py-0.5 text-[14px]">
                {n}
                {isOwner && (
                  <button type="button" disabled={pending} aria-label={t(`Remove ${n}`, `${n} हटाएँ`)} className="-mr-1.5 rounded-full p-1 text-muted hover:bg-danger-50 hover:text-danger" onClick={() => remove(n)}>
                    <X className="size-3.5" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </Dialog>
      )}
    </>
  );
}
