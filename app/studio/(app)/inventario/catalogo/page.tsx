/**
 * SDD-0726 · Productos y servicios dentro de Inventario.
 * La vista es del módulo Inventario; la lectura y las mutaciones exigen el mismo
 * permiso del catálogo de la SDD-0718 (admin/contabilidad con edición de Facturación).
 */

import { requireModuleView } from "@/lib/studio/rbac-guard";
import { cuentasDelCatalogo, listarCatalogo } from "./actions";
import { CatalogoClient } from "./_components/CatalogoClient";

export const metadata = { title: "Productos y servicios · Inventario" };

export default async function CatalogoPage() {
  await requireModuleView("inventory");
  const [items, cuentas] = await Promise.all([listarCatalogo(), cuentasDelCatalogo()]);
  return (
    <CatalogoClient
      items={items.ok ? items.dato : []}
      ingresos={cuentas.ok ? cuentas.dato.ingresos : []}
      gastos={cuentas.ok ? cuentas.dato.gastos : []}
      error={!items.ok ? items.error : !cuentas.ok ? cuentas.error : null}
    />
  );
}
