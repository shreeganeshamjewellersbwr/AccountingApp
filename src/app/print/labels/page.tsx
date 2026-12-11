import type { Metadata } from "next";
import { Suspense } from "react";
import { inArray } from "drizzle-orm";
import type { CodeType, LabelTemplate } from "@/components/labels";
import { getDb } from "@/db";
import { items } from "@/db/schema";
import { LangProvider } from "@/components/lang";
import { asLang } from "@/lib/i18n";
import { requireUser } from "@/server/auth";
import { loadSettings } from "@/server/settings";
import { PrintLabels } from "./print-labels";

export const metadata: Metadata = { title: "Print labels" };

async function LabelsData({ searchParams }: { searchParams: PageProps<"/print/labels">["searchParams"] }) {
  const sp = await searchParams;
  const user = await requireUser();
  const ids = String(sp.ids ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 1000);
  const template = (["tag", "label50", "a4"].includes(String(sp.tpl)) ? sp.tpl : "tag") as LabelTemplate;
  const code = (sp.code === "qr" ? "qr" : "barcode") as CodeType;

  const db = await getDb();
  const [settings, rows] = await Promise.all([
    loadSettings(db),
    ids.length
      ? db
          .select({
            id: items.id,
            tag: items.tag,
            category: items.category,
            name: items.name,
            grossWt: items.grossWt,
            netWt: items.netWt,
            purity: items.purity,
            pcs: items.pcs,
            fixedSalePrice: items.fixedSalePrice,
          })
          .from(items)
          .where(inArray(items.id, ids))
      : Promise.resolve([]),
  ]);
  // keep the order the user picked
  const order = new Map(ids.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  return (
    <LangProvider lang={user.lang}>
      <PrintLabels
        items={rows}
        template={template}
        code={code}
        showPrice={sp.price === "1"}
        shopName={settings.shopName}
        printLang={asLang(settings.printLang)}
      />
    </LangProvider>
  );
}

export default function PrintLabelsPage(props: PageProps<"/print/labels">) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted">Preparing labels…</div>}>
      <LabelsData searchParams={props.searchParams} />
    </Suspense>
  );
}
