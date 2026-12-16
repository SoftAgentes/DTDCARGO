/**
 * Tesorería (SDD-0044) — el espejo de Cobranzas, lado del PAGO.
 *
 * Server component: deriva la cola de CxP de las supplier_bills con saldo,
 * computa KPIs, lista los pagos + proveedores + cuentas (gasto / caja), y
 * delega la UI a TesoreriaClient (CxP, pagos, pagos previos y proveedores).
 */

import { createClient } from "@/lib/db/server";
import {
  listPayments,
  listCashAccounts,
  listExpenseAccounts,
  payablesQueue,
  paymentTotalsUsd,
  treasuryKpis,
} from "@/lib/studio/treasury/bill-queries";
import { esId } from "@/lib/studio/treasury/pagos-previos";
import { listSuppliers } from "@/lib/studio/treasury/supplier-queries";
import { listCostLinkData } from "@/lib/studio/treasury/cost-link-queries";
import { TesoreriaClient } from "./_components/TesoreriaClient";
import { requireModuleView, moduleEditGate } from "@/lib/studio/rbac-guard";
import { tasasRecientes } from "@/lib/studio/fx-rates";

export const metadata = { title: "Tesorería" };

export default async function TesoreriaPage({ searchParams }: {
  searchParams: Promise<{ tab?: string | string[]; cxp?: string | string[] }>;
}) {
  // SDD-0624: el gate va también en la página, no sólo en el layout: un
  // layout compartido no se vuelve a ejecutar en la navegación parcial.
  await requireModuleView("treasury");

  const { tab, cxp } = await searchParams;
  const previos = tab === "previos" && (cxp === undefined || esId(cxp));
  const billId = previos && esId(cxp) ? cxp.toLowerCase() : null;
  const supabase = await createClient();
  const [gate, compras] = await Promise.all([
    moduleEditGate(supabase, "treasury"),
    moduleEditGate(supabase, "purchase-orders"),
  ]);

  const [queue, kpis, payments, suppliers, expenseAccounts, cashAccounts, costLinks, tasaVes, tasaCny] =
    await Promise.all([
      payablesQueue(supabase),
      treasuryKpis(supabase),
      listPayments(supabase),
      listSuppliers(supabase),
      listExpenseAccounts(supabase),
      listCashAccounts(supabase),
      // SDD-0631: contenedores/embarques para ligar la CxP. Si falla, Tesorería
      // sigue sin el selector en vez de caerse entera.
      listCostLinkData(supabase).catch((e: unknown) => {
        console.error("[tesoreria] vínculos de costo no disponibles:", e);
        return { available: false, containers: [], links: {} };
      }),
      // SDD-0687 §22: las filas recientes del catálogo, para decir en «Nueva
      // CxP» qué tasa congelará el servidor si se deja vacía (0569). El cliente
      // elige con la regla de fx_rate_on para la fecha de emisión.
      tasasRecientes(supabase, "VES").catch(() => []),
      tasasRecientes(supabase, "CNY").catch(() => []),
    ]);

  return (
    <TesoreriaClient
      key={billId ?? (previos ? "previos" : "cola")}
      previos={previos}
      billIdPrevios={billId}
      canPostBill={compras.ok}
      canPay={gate.ok && (gate.role === "admin" || gate.role === "accounting")}
      payables={queue}
      kpis={kpis}
      payments={payments}
      paymentTotals={paymentTotalsUsd(payments)}
      suppliers={suppliers}
      costLinks={costLinks}
      tasasRecientes={{ VES: tasaVes, CNY: tasaCny }}
      expenseAccounts={expenseAccounts.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
      }))}
      cashAccounts={cashAccounts.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
      }))}
    />
  );
}
