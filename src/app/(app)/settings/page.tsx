import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { Download, LogOut } from "lucide-react";
import { Card, CardHeader, PageHeader, buttonClass } from "@/components/ui";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { logout } from "@/app/login/actions";
import { requireUser } from "@/server/auth";
import { LanguageToggle } from "@/components/shell/language-toggle";
import { makeT } from "@/lib/i18n";
import { loadSettings } from "@/server/settings";
import { ChangeMyPin, ShopSettingsForm, UserManager } from "./settings-forms";
import { PurityCard, SegmentsCard } from "./segments-card";
import { allSegments, purityOptions } from "@/lib/segments";
import { shopProducts } from "@/server/products";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await requireUser();
  const t = makeT(me.lang);
  const db = await getDb();
  const [s, own] = await Promise.all([loadSettings(db), shopProducts()]);
  const userList = me.isOwner
    ? await db.select({ id: users.id, name: users.name, role: users.role, active: users.active }).from(users).orderBy(asc(users.id))
    : [];

  return (
    <>
      <PageHeader
        eyebrow={t("Settings", "सेटिंग")}
        title={t("Settings", "सेटिंग")}
        subtitle={me.isOwner ? t("Shop, bills, tags, users and data", "दुकान, बिल, टैग, यूज़र और डेटा") : `${me.name} · ${t("Staff", "स्टाफ़")}`}
        actions={
          <form action={logout}>
            <button type="submit" className={buttonClass("outline", "sm")}>
              <LogOut /> {t("Log out", "लॉग आउट")}
            </button>
          </form>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="space-y-4">
          {me.isOwner ? (
            <ShopSettingsForm
              initial={{
                shopName: s.shopName,
                address: s.address,
                mobile: s.mobile,
                footer: s.footer,
                tagPrefix: s.tagPrefix,
                tagSeq: s.tagSeq,
                defaultPurity: s.defaultPurity,
                defaultLabourType: s.defaultLabourType,
                defaultLabour: s.defaultLabour,
                pricingBasis: s.pricingBasis,
                paperSize: s.paperSize,
                labelTemplate: s.labelTemplate,
                priceCode: s.priceCode,
                printLang: s.printLang,
              }}
            />
          ) : (
            <Card className="px-5 py-6 text-[14px] text-ink-2">{t("Only the owner can change shop settings.", "दुकान की सेटिंग सिर्फ़ मालिक बदल सकते हैं।")}</Card>
          )}
          {me.isOwner && <SegmentsCard segments={allSegments()} own={own} />}
          {me.isOwner && <PurityCard options={purityOptions()} />}
        </div>
        <div className="space-y-4 lg:sticky lg:top-24">
          <Card>
            <CardHeader title={t("My language", "मेरी भाषा")} subtitle={t("For the app screens on all your devices", "आपकी सभी स्क्रीन के लिए")} />
            <div className="p-4 sm:p-5">
              <LanguageToggle className="text-[14px]" />
            </div>
          </Card>
          {me.isOwner && <UserManager users={userList} meId={me.id} />}
          <ChangeMyPin />
          {me.isOwner && (
            <Card>
              <CardHeader
                title={t("Backup your data", "डेटा का बैकअप")}
                subtitle={t("Downloads a file that opens in Excel. Do this once a week and keep it safe.", "Excel में खुलने वाली फ़ाइल डाउनलोड होगी। हफ़्ते में एक बार करें और संभालकर रखें।")}
              />
              <div className="flex flex-wrap gap-2 p-4 sm:p-5">
                {[
                  ["stock", t("Full stock", "पूरा स्टॉक")],
                  ["bills", t("All bills", "सभी बिल")],
                  ["lines", t("Bill items", "बिल के आइटम")],
                  ["payments", t("Credit payments", "उधार जमा")],
                ].map(([k, l]) => (
                  <a key={k} href={`/api/export/${k}`} className={buttonClass("outline", "sm")}>
                    <Download /> {l}
                  </a>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
