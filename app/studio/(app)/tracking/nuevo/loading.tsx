import { OperacionCargando } from "@/app/studio/(app)/_components/OperacionCargando";

/**
 * SDD-0688 · esqueleto de carga. La puerta de Tracking vive en `tracking/layout.tsx`,
 * por encima de este límite; la página no redirige: ver el contrato esqueleto-carga.
 */
export default function Loading() {
  return <OperacionCargando forma="form" />;
}
