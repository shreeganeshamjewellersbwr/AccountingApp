import { Download } from "lucide-react";
import { SubNav } from "@/components/client-ui";
import { PageHeader, buttonClass } from "@/components/ui";
import { getT } from "@/server/i18n";
import { REPORTS_NAV } from "./nav";

export async function ReportsHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  const t = await getT();
  return (
    <>
      <PageHeader eyebrow={t("Reports", "हिसाब")} title={title} subtitle={subtitle} actions={actions} />
      <SubNav items={REPORTS_NAV} />
    </>
  );
}

export function CsvLink({ kind, label, query = "" }: { kind: string; label: string; query?: string }) {
  return (
    <a href={`/api/export/${kind}${query}`} className={buttonClass("outline", "sm")}>
      <Download /> {label}
    </a>
  );
}

