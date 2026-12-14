import type { Metadata } from "next";
import { SubNav } from "@/components/client-ui";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { todayIST } from "@/lib/dates";
import { loadRate, loadSettings } from "@/server/settings";
import { shopProducts } from "@/server/products";
import { stockLevels } from "@/server/stock";
import { BillComposer } from "./bill-composer";
import { BILLING_NAV } from "./nav";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage() {
  const user = await requireUser();
  const t = makeT(user.lang);
  const [settings, extra, rate, stock] = await Promise.all([loadSettings(), shopProducts(), loadRate(), stockLevels()]);
  return (
    <>
      <PageHeader
        title={t("New bill", "नया बिल")}
        subtitle={t("Type the customer, add products, take payment.", "ग्राहक लिखें, प्रोडक्ट जोड़ें, पैसे लें।")}
      />
      <SubNav items={BILLING_NAV} />
      <BillComposer nextBillNo={settings.billSeq} today={todayIST()} extraProducts={extra} rateKg={rate.rateKg} stock={stock} />
    </>
  );
}
