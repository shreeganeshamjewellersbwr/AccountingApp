import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { catLabel } from "@/lib/categories";
import { makeT } from "@/lib/i18n";
import { getItem } from "@/server/items";
import { supplierList } from "@/server/suppliers";
import { shopProducts } from "@/server/products";
import { basisOf, loadRate, loadSettings } from "@/server/settings";
import { ItemForm } from "../../item-form";

export const metadata: Metadata = { title: "Edit item" };

export default async function EditItemPage({ params }: PageProps<"/goods/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser();
  const item = await getItem(Number(id));
  if (!item) notFound();
  const [settings, rate, suppliers, extra] = await Promise.all([loadSettings(), loadRate(), supplierList(), shopProducts()]);

  return (
    <>
      <Link href={`/goods/${item.id}`} className="mb-3 inline-flex items-center gap-1.5 text-[13.5px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> {item.tag}
      </Link>
      <PageHeader
        title={makeT(user.lang)("Edit item", "आइटम बदलें")}
        subtitle={`${catLabel(item.category, user.lang)}${item.name ? " · " + item.name : ""} · ${item.tag}`}
      />
      <ItemForm
        mode="edit"
        initial={item}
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
