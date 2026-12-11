import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { formatTag, getItem, recentCategories, supplierNames } from "@/server/items";
import { basisOf, loadRate, loadSettings } from "@/server/settings";
import { ItemForm, type ItemFormInitial } from "../item-form";

export const metadata: Metadata = { title: "New item" };

export default async function NewItemPage({ searchParams }: PageProps<"/goods/new">) {
  const sp = await searchParams;
  const user = await requireUser();
  const t = makeT(user.lang);
  const copyId = Number(sp.copy);
  const [settings, rate, suppliers, recent, source] = await Promise.all([
    loadSettings(),
    loadRate(),
    supplierNames(),
    recentCategories(),
    copyId ? getItem(copyId) : Promise.resolve(null),
  ]);

  // "copy": everything except photo and tag
  const initial: ItemFormInitial = source
    ? {
        category: source.category,
        name: source.name,
        pcs: source.pcs,
        size: source.size,
        grossWt: source.grossWt,
        lessWt: source.lessWt,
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
    : {};

  return (
    <>
      <Link href="/goods" className="mb-3 inline-flex items-center gap-1.5 text-[13.5px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> {t("Goods", "माल")}
      </Link>
      <PageHeader
        title={source ? t("Copy item", "आइटम कॉपी करें") : t("New item", "नया आइटम")}
        subtitle={
          source
            ? t(`Filled from ${source.tag} — change the photo and weight`, `${source.tag} से भरा गया — फ़ोटो और वज़न बदलें`)
            : t("Photo → category → weight, purity → labour → purchase", "फ़ोटो → श्रेणी → वज़न, टंच → मज़दूरी → खरीद")
        }
      />
      <ItemForm
        mode="new"
        initial={initial}
        defaults={{ purity: settings.defaultPurity, labourType: settings.defaultLabourType, labour: settings.defaultLabour }}
        basis={basisOf(settings)}
        nextTag={formatTag(settings.tagPrefix, settings.tagSeq)}
        rateKg={rate.rateKg}
        today={rate.today}
        suppliers={suppliers}
        recentCategories={recent}
        extraCategories={settings.extraCategories}
        isOwner={user.isOwner}
      />
    </>
  );
}
