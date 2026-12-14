import { vi } from "vitest";
import type { AccionesCobroManual } from "../../CobroManualRecovery";

export function lecturasCobroSinIntentos() {
  return {
    getManualCollectionIdentity: vi.fn<AccionesCobroManual["identidad"]>(async () => ({
      actor: "actor-de-prueba",
      tenant: "tenant-de-prueba",
    })),
    getManualCollectionReceipt: vi.fn<AccionesCobroManual["consultar"]>(async () => null),
    getManualCollectionBalance: vi.fn<AccionesCobroManual["saldo"]>(async () => null),
    recoverManualCollectionEntry: vi.fn<AccionesCobroManual["recuperarAsiento"]>(async () => "pendiente"),
  };
}

export function accionesCobroCobranzasSinIntentos(): AccionesCobroManual {
  const lecturas = lecturasCobroSinIntentos();
  return {
    modulo: "collections",
    identidad: lecturas.getManualCollectionIdentity,
    consultar: lecturas.getManualCollectionReceipt,
    saldo: lecturas.getManualCollectionBalance,
    recuperarAsiento: lecturas.recoverManualCollectionEntry,
    enviar: vi.fn<AccionesCobroManual["enviar"]>(async () => {
      throw new Error("Esta prueba del listado no confirma cobros.");
    }),
  };
}
