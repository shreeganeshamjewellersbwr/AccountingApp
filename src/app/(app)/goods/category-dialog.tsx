"use client";

import { useMemo, useState, useTransition } from "react";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { addCategory } from "@/app/actions/items";
import { Dialog } from "@/components/client-ui";
import { useLang, useT } from "@/components/lang";
import { Button, Input, cn } from "@/components/ui";
import { CATEGORY_GROUPS, PRESET_CATEGORIES } from "@/lib/categories";

export function CategoryDialog({
  open,
  onClose,
  value,
  onPick,
  extra,
}: {
  open: boolean;
  onClose: () => void;
  value: string;
  onPick: (c: string) => void;
  extra: string[];
}) {
  const t = useT();
  const lang = useLang();
  const [q, setQ] = useState("");
  const [newName, setNewName] = useState("");
  const [pending, start] = useTransition();

  // value = stored name; label = shown name; search matches English and Hindi
  const groups = useMemo(() => {
    const all = CATEGORY_GROUPS.map((g) => ({
      title: g.title[lang],
      items: g.items.map((c) => ({ value: c.en, label: c[lang], terms: `${c.en} ${c.hi}`.toLowerCase() })),
    }));
    const custom = extra.filter((c) => !PRESET_CATEGORIES.includes(c));
    if (custom.length) {
      all.push({
        title: t("Shop’s own", "दुकान की अपनी"),
        items: custom.map((c) => ({ value: c, label: c, terms: c.toLowerCase() })),
      });
    }
    const term = q.trim().toLowerCase();
    if (!term) return all;
    return all.map((g) => ({ ...g, items: g.items.filter((c) => c.terms.includes(term)) })).filter((g) => g.items.length);
  }, [q, extra, lang, t]);

  function pick(c: string) {
    onPick(c);
    setQ("");
    onClose();
  }

  function add() {
    const name = (newName || q).trim();
    if (!name) return;
    start(async () => {
      const res = await addCategory(name);
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`"${res.data!.name}" added`, `"${res.data!.name}" जोड़ा गया`));
      setNewName("");
      pick(res.data!.name);
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("What is the item?", "आइटम क्या है?")}
      subtitle={t("Choose a category or add a new one", "एक श्रेणी चुनें या नई जोड़ें")}
      size="lg"
    >
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search… e.g. payal", "खोजें… जैसे पायल")} className="pl-10" />
      </div>
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={g.title}>
            <div className="mb-2 text-[12px] font-medium tracking-wide text-gold">{g.title}</div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {g.items.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => pick(c.value)}
                  className={cn(
                    "rounded-xl border px-2 py-2.5 text-[14px] font-medium transition-all",
                    c.value === value
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-surface-2 text-ink hover:border-brand/40 hover:bg-brand-50",
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        ))}
        {groups.length === 0 && (
          <p className="py-4 text-center text-[13.5px] text-muted">
            {t(`“${q}” not found — add it as a new category below.`, `“${q}” नहीं मिला — नीचे नई श्रेणी जोड़ें।`)}
          </p>
        )}
      </div>
      <div className="mt-5 rounded-2xl border border-dashed border-line-strong bg-surface-2 p-3">
        <div className="mb-2 text-[12.5px] font-medium text-ink-2">{t("New category", "नई श्रेणी")}</div>
        <div className="flex gap-2">
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={q || t("e.g. Patla", "जैसे पाटला")} />
          <Button variant="secondary" onClick={add} disabled={pending || !(newName || q).trim()}>
            <Plus /> {t("Add", "जोड़ें")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
