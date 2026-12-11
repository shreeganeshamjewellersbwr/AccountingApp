import type { Metadata } from "next";
import { SubNav } from "@/components/client-ui";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { basisOf, loadRate, loadSettings } from "@/server/settings";
import { BARCODE_NAV } from "../nav";
import { ScanLookup } from "./scan-lookup";

export const metadata: Metadata = { title: "Scan" };

export default async function ScanPage() {
  const user = await requireUser();
  const t = makeT(user.lang);
  const [settings, rate] = await Promise.all([loadSettings(), loadRate()]);
  return (
    <>
      <PageHeader
        eyebrow={t("Barcode", "बारकोड")}
        title={t("Scan a tag", "टैग स्कैन करें")}
        subtitle={t("Read a tag with the camera or a barcode scanner — full item details and today’s price", "कैमरा या बारकोड स्कैनर से टैग पढ़ें — आइटम की पूरी जानकारी और आज की कीमत")}
      />
      <SubNav items={BARCODE_NAV} />
      <ScanLookup rateKg={rate.rateKg} basis={basisOf(settings)} />
    </>
  );
}
