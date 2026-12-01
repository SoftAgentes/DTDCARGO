/**
 * Tesorería (SDD-0044) — el espejo de Cobranzas, lado del PAGO.
 *
 * Server component: deriva la cola de CxP de las supplier_bills con saldo,
 * computa KPIs, lista los pagos + proveedores + cuentas (gasto / caja), y
 * delega la UI a TesoreriaClient (KPI strip + 3 tabs: CxP / Pagos / Proveedores).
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
import { listSuppliers } from "@/lib/studio/treasury/supplier-queries";
import { listCostLinkData } from "@/lib/studio/treasury/cost-link-queries";
import { TesoreriaClient } from "./_components/TesoreriaClient";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { ultimaTasa } from "@/lib/studio/fx-rates";

export const metadata = { title: "Tesorería" };

export default async function TesoreriaPage() {
  // SDD-0624: el gate va también en la página, no sólo en el layout: un
  // layout compartido no se vuelve a ejecutar en la navegación parcial.
  await requireModuleView("treasury");

  const supabase = await createClient();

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
      // SDD-0687 §22: la tasa vigente del catálogo, para decir en «Nueva CxP»
      // cuál se usará si se deja la tasa vacía (la congela el servidor, 0569).
      ultimaTasa(supabase, "VES").catch(() => null),
      ultimaTasa(supabase, "CNY").catch(() => null),
    ]);

  return (
    <TesoreriaClient
      payables={queue}
      kpis={kpis}
      payments={payments}
      paymentTotals={paymentTotalsUsd(payments)}
      suppliers={suppliers}
      costLinks={costLinks}
      tasasVigentes={{ VES: tasaVes, CNY: tasaCny }}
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
