import { CargaVisible } from "./PresentacionCarga";
import type { FormaCarga } from "./EsqueletoOperacion";
export type { FormaCarga } from "./EsqueletoOperacion";
export function OperacionCargando({ forma }: { forma: FormaCarga }) {
  return <CargaVisible forma={forma} />;
}
