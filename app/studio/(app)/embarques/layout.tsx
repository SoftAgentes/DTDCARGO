import { PresentacionCarga } from "@/app/studio/(app)/_components/PresentacionCarga";
import { requireModuleView } from "@/lib/studio/rbac-guard";

export default async function EmbarquesLayout({ children, ficha }: { children: React.ReactNode; ficha: React.ReactNode }) {
  await requireModuleView("shipments");
  return <><PresentacionCarga>{children}</PresentacionCarga>{ficha}</>;
}
