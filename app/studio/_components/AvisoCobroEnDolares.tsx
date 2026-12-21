import { Aviso } from "@/app/studio/_components/ui/Aviso";

/** Estados del contrato de cobro SDD-0687 §25, compartidos por ambos formularios. */
export function AvisoCobroEnDolares({
  mensajeOriginal,
  sinSaldo,
}: {
  mensajeOriginal: string | null;
  sinSaldo: boolean;
}) {
  if (sinSaldo) {
    return <Aviso tono="error" compacto>La factura no tiene saldo disponible para cobrar.</Aviso>;
  }
  if (mensajeOriginal) {
    return <Aviso tono="info" compacto>{mensajeOriginal}</Aviso>;
  }
  return null;
}
