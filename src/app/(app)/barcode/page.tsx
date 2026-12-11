import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { SubNav } from "@/components/client-ui";
import { PageHeader } from "@/components/ui";
import type { LabelTemplate } from "@/components/labels";
import { getDb } from "@/db";
import { items } from "@/db/schema";
import { requireUser } from "@/server/auth";
import { asLang, makeT } from "@/lib/i18n";
import { loadSettings } from "@/server/settings";
import { LabelStudio } from "./label-studio";
import { BARCODE_NAV } from "./nav";

export const metadata: Metadata = { title: "Barcode" };

export default async function BarcodePage({ searchParams }: PageProps<"/barcode">) {
  const sp = await searchParams;
  const user = await requireUser();
  const t = makeT(user.lang);
  const preselect = String(sp.ids ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);

  const db = await getDb();
  const [settings, rows] = await Promise.all([
    loadSettings(db),
    db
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
        labelPrintedAt: items.labelPrintedAt,
      })
      .from(items)
      .where(eq(items.status, "stock"))
      .orderBy(desc(items.id))
      .limit(1000),
  ]);
  const template = (["tag", "label50", "a4"].includes(settings.labelTemplate) ? settings.labelTemplate : "tag") as LabelTemplate;

  return (
    <>
      <PageHeader
        eyebrow={t("Barcode", "बारकोड")}
        title={t("Barcode labels", "बारकोड प्रबंधन")}
        subtitle={t("Print a barcode / QR on every tag — scanning it at billing adds the item", "हर टैग पर बारकोड / QR छापें — बिलिंग में स्कैन करते ही आइटम जुड़ जाएगा")}
      />
      <SubNav items={BARCODE_NAV} />
      <LabelStudio
        items={rows.map((r) => ({ ...r, labelPrintedAt: r.labelPrintedAt ? r.labelPrintedAt.toISOString() : null }))}
        preselect={preselect}
        shopName={settings.shopName}
        printLang={asLang(settings.printLang)}
        defaultTemplate={template}
      />
    </>
  );
}
