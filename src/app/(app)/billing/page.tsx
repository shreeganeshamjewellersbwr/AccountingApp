import type { Metadata } from "next";
import { SubNav } from "@/components/client-ui";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { todayIST } from "@/lib/dates";
import { isBillType, labourPerGram } from "@/lib/billing";
import { lineNeed, stockKey } from "@/lib/stock";
import { loadRate, loadSettings } from "@/server/settings";
import { shopProducts } from "@/server/products";
import { stockLevels } from "@/server/stock";
import { getBill } from "@/server/bills";
import { BillComposer, type EditingBill } from "./bill-composer";
import { BILLING_NAV } from "./nav";

export const metadata: Metadata = { title: "Billing" };

const s = (n: number) => (n ? String(n) : "");

/** bills made before Zewar etc. charged making per gram kept labour per piece: turn it into ₹/g for the editor */
function labourOnLine(l: { type: string; qty: number; weight: number; rate: number; labour: number; gross: number }) {
  if (!labourPerGram(l.type) || l.weight <= 0 || l.qty <= 0) return l.labour;
  if (Math.round(l.qty * l.weight * (l.rate + l.labour)) === l.gross) return l.labour;
  const metal = Math.round(l.qty * l.weight * l.rate);
  return Math.round(((l.gross - metal) / (l.qty * l.weight)) * 100) / 100;
}

export default async function BillingPage({ searchParams }: PageProps<"/billing">) {
  const sp = await searchParams;
  const user = await requireUser();
  const t = makeT(user.lang);
  const editId = user.isOwner ? Number(sp.edit) : NaN;
  const [settings, extra, rate, stock, found] = await Promise.all([
    loadSettings(),
    shopProducts(),
    loadRate(),
    stockLevels(),
    Number.isInteger(editId) && editId > 0 ? getBill(editId) : Promise.resolve(null),
  ]);

  let editing: EditingBill | null = null;
  if (found && !found.bill.cancelled) {
    const { bill, lines } = found;
    editing = {
      id: bill.id,
      billNo: bill.billNo,
      date: bill.billDate,
      draft: {
        customerName: bill.customerName,
        mobile: bill.mobile,
        cash: s(bill.cash),
        upi: s(bill.upi),
        bank: s(bill.bank),
        note: bill.note,
        lines: lines.map((l) => ({
          key: `edit-${l.id}`,
          type: isBillType(l.type) ? l.type : "925",
          product: l.product,
          qty: String(l.qty),
          weight: s(l.weight),
          rate: s(l.rate),
          labour: s(labourOnLine(l)),
          discount: s(l.discount),
          itemId: l.itemId,
          tag: l.tag,
          // a 999 Murti billed without weight was sold at MRP
          mrp: !(Number(l.weight) > 0),
        })),
      },
    };
    // what this bill took is back in stock while it is being changed
    for (const l of lines) {
      const k = stockKey(l.type, l.product);
      const n = lineNeed(l.qty, l.weight);
      const have = stock[k] ?? { wt: 0, pcs: 0, weighed: n.wt > 0, labour: null };
      stock[k] = { ...have, wt: have.wt + n.wt, pcs: have.pcs + n.pcs };
    }
  }

  return (
    <>
      <PageHeader
        title={editing ? t(`Edit bill #${editing.billNo}`, `बिल #${editing.billNo} बदलें`) : t("New bill", "नया बिल")}
        subtitle={
          editing
            ? t("Change what you need and save. The bill keeps its number and date.", "जो बदलना है बदलें और सेव करें। बिल नंबर और तारीख वही रहेंगे।")
            : t("Type the customer, add products, take payment.", "ग्राहक लिखें, प्रोडक्ट जोड़ें, पैसे लें।")
        }
      />
      <SubNav items={BILLING_NAV} />
      <BillComposer
        key={editing ? `edit-${editing.id}` : "new"}
        nextBillNo={settings.billSeq}
        today={todayIST()}
        extraProducts={extra}
        rateKg={rate.rateKg}
        stock={stock}
        editing={editing}
      />
    </>
  );
}
