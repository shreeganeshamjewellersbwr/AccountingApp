import type { Metadata } from "next";
import { asLabelTemplate } from "@/lib/label-fields";
import { Suspense } from "react";
import { inArray } from "drizzle-orm";
import type { CodeType } from "@/components/labels";
import { OWNER_LABEL_FIELDS, parseLabelFields } from "@/lib/label-fields";
import { getDb } from "@/db";
import { items } from "@/db/schema";
import { LangProvider } from "@/components/lang";
import { RegistryProvider } from "@/components/registry-provider";
import { allSegments, purityOptions } from "@/lib/segments";
import { asLang } from "@/lib/i18n";
import { requireUser } from "@/server/auth";
import { loadSettings } from "@/server/settings";
import { labelColumns } from "@/server/items";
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
  const template = asLabelTemplate(sp.tpl);
  const code = (sp.code === "qr" ? "qr" : "barcode") as CodeType;
  // purchase details print only for the owner
  const fields = parseLabelFields(sp.f).filter((f) => user.isOwner || !OWNER_LABEL_FIELDS.has(f));

  const db = await getDb();
  const [settings, rows] = await Promise.all([
    loadSettings(db),
    ids.length
      ? db
          .select(labelColumns(user.isOwner))
          .from(items)
          .where(inArray(items.id, ids))
      : Promise.resolve([]),
  ]);
  // keep the order the user picked
  const order = new Map(ids.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  return (
    <LangProvider lang={user.lang}>
      <RegistryProvider segments={allSegments()} purity={purityOptions()}>
      <PrintLabels
        items={rows}
        template={template}
        code={code}
        fields={fields}
        shopName={settings.shopName}
        priceCode={user.isOwner ? settings.priceCode : ""}
        printLang={asLang(settings.printLang)}
      />
      </RegistryProvider>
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
