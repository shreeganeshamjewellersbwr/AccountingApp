import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { getItem } from "@/server/items";
import { supplierList } from "@/server/suppliers";
import { shopProducts } from "@/server/products";
import { basisOf, loadRate, loadSettings } from "@/server/settings";
import { ItemForm, type ItemFormInitial } from "../item-form";
import { StockImport } from "../stock-import";
import { SuppliersButton } from "../suppliers-button";

export const metadata: Metadata = { title: "Add stock" };

export default async function NewItemPage({ searchParams }: PageProps<"/goods/new">) {
  const sp = await searchParams;
  const user = await requireUser();
  const t = makeT(user.lang);
  const copyId = Number(sp.copy);
  const [settings, rate, suppliers, extra, source] = await Promise.all([
    loadSettings(),
    loadRate(),
    supplierList(),
    shopProducts(),
    copyId ? getItem(copyId) : Promise.resolve(null),
  ]);

  // "copy": everything except photo and tag; ?type=&item= comes from the bill's "add stock" link
  const initial: ItemFormInitial = source
    ? {
        type: source.type,
        category: source.category,
        name: source.name,
        pcs: source.pcs,
        size: source.size,
        grossWt: source.grossWt,
        lessWt: source.lessWt,
        supplierNetWt: source.supplierNetWt,
        purity: source.purity,
        labourType: source.labourType,
        labour: source.labour,
        stoneCharge: source.stoneCharge,
        supplier: source.supplier,
        purchaseDate: source.purchaseDate,
        purchaseBillNo: source.purchaseBillNo,
        purchaseRateKg: source.purchaseRateKg,
        purchaseLabourG: source.purchaseLabourG,
        fixedSalePrice: source.fixedSalePrice,
        note: source.note,
      }
    : {
        type: typeof sp.type === "string" ? sp.type : undefined,
        category: typeof sp.item === "string" ? sp.item.slice(0, 80) : undefined,
        ...(sp.type === "925" ? { purity: 92.5 } : sp.type === "murti" || sp.type === "coin" ? { purity: 99.9 } : {}),
      };

  return (
    <>
      <Link href="/goods" className="mb-3 inline-flex items-center gap-1.5 text-[13.5px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> {t("Stock", "स्टॉक")}
      </Link>
      <PageHeader
        title={source ? t("Copy stock entry", "स्टॉक एंट्री कॉपी करें") : t("Add stock", "स्टॉक जोड़ें")}
        subtitle={
          source
            ? t(`Filled from ${source.tag} — change the photo and weight`, `${source.tag} से भरा गया — फ़ोटो और वज़न बदलें`)
            : t("Type → item → net weight → supplier. Each entry gets a tag to print.", "प्रकार → आइटम → नेट वज़न → सप्लायर। हर एंट्री को एक टैग मिलेगा।")
        }
      />
      <div className="flex flex-wrap items-start gap-x-2">
        <SuppliersButton suppliers={suppliers} isOwner={user.isOwner} />
        {!source && <StockImport defaultType={typeof sp.type === "string" ? sp.type : undefined} products={extra} suppliers={suppliers} isOwner={user.isOwner} />}
      </div>
      <ItemForm
        mode="new"
        initial={initial}
        defaults={{ purity: settings.defaultPurity, labourType: settings.defaultLabourType, labour: settings.defaultLabour }}
        basis={basisOf()}
        nextTagNo={settings.tagSeq}
        tagPrefix={settings.tagPrefix}
        rateKg={rate.rateKg}
        today={rate.today}
        suppliers={suppliers}
        extraProducts={extra}
        isOwner={user.isOwner}
      />
    </>
  );
}
