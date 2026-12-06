import { requireModuleView } from "@/lib/studio/rbac-guard";
import { ClientDetailContent } from "../_components/ClientDetailContent";

export const metadata = { title: "Detalle cliente" };

/**
 * SDD-0715: el acceso directo conserva la composición server de la ficha.
 * Defensa en profundidad: la página comprueba ella misma la vista del módulo,
 * además del layout, antes de leer la ficha.
 */
export default async function ClienteDetallePage({
  params,
}: {
  params: Promise<{ markbox: string }>;
}) {
  await requireModuleView("clients");
  const { markbox } = await params;
  return ClientDetailContent({ markbox });
}
