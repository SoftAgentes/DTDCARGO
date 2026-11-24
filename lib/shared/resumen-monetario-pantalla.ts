import { normalizarMoneda, sumarEnUsd, toUsd } from "./fx";
import { leerImportePantalla } from "./importe-pantalla";

export type DocumentoMonetarioPantalla = {
  amount: unknown;
  currency: string | null | undefined;
  rate?: number | string | null;
};

export type GrupoMonetarioPantalla = {
  moneda: string;
  totalNativo: number | null;
  parcialNativo: number | null;
  documentos: number;
  importesNoDisponibles: number;
  sinTasa: number;
  monedaNoAdmitida: number;
  fueraDeRango: number;
  agregadoNativoFueraDeRango: boolean;
};

/** DTO serializable de lectura; nunca sustituye saldos ni totales canónicos. */
export type ResumenMonetarioPantalla = {
  totalUsd: number | null;
  parcialUsd: number | null;
  documentos: number;
  convertidos: number;
  positivos: number;
  faltantes: number;
  totalFueraDeRango: boolean;
  grupos: GrupoMonetarioPantalla[];
};

function sumaSegura(items: DocumentoMonetarioPantalla[]): number | null {
  try {
    const suma = sumarEnUsd(items.map(item => ({
      amount: leerImportePantalla(item.amount), currency: item.currency, rate: item.rate,
    })));
    return suma.sinConvertir === 0 ? suma.usd : null;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** Convierte cada documento con su propia tasa y suma centavos exactos. */
export function resumenMonetarioPantalla(items: DocumentoMonetarioPantalla[]): ResumenMonetarioPantalla {
  const conocidos: DocumentoMonetarioPantalla[] = [];
  const grupos = new Map<string, DocumentoMonetarioPantalla[]>();
  let faltantes = 0;
  let positivos = 0;
  for (const item of items) {
    const moneda = normalizarMoneda(item.currency) || item.currency?.trim().toUpperCase() || "Moneda no disponible";
    const grupo = grupos.get(moneda) ?? [];
    grupo.push(item);
    grupos.set(moneda, grupo);
    const monto = leerImportePantalla(item.amount);
    if (monto !== null && monto > 0) positivos += 1;
    const conversion = toUsd(monto, item.currency, item.rate);
    if (conversion.ok) conocidos.push(item);
    else faltantes += 1;
  }
  const suma = sumaSegura(conocidos);
  return {
    totalUsd: faltantes === 0 ? suma : null,
    parcialUsd: conocidos.length > 0 ? suma : null,
    documentos: items.length,
    convertidos: conocidos.length,
    positivos,
    faltantes,
    totalFueraDeRango: suma === null && conocidos.length > 0,
    grupos: [...grupos].map(([moneda, documentos]) => {
      const validos = documentos.filter(item => leerImportePantalla(item.amount) !== null);
      const nativos = validos.map(item => ({ amount: item.amount, currency: "USD" }));
      const sumaNativa = sumaSegura(nativos);
      return {
        moneda,
        totalNativo: validos.length === documentos.length ? sumaNativa : null,
        parcialNativo: validos.length > 0 ? sumaNativa : null,
        documentos: documentos.length,
        agregadoNativoFueraDeRango: sumaNativa === null && validos.length > 0,
        importesNoDisponibles: documentos.length - validos.length,
        sinTasa: documentos.filter(item => {
          const resultado = toUsd(leerImportePantalla(item.amount), item.currency, item.rate);
          return !resultado.ok && resultado.reason === "missing-fx-rate";
        }).length,
        monedaNoAdmitida: documentos.filter(item => {
          const resultado = toUsd(leerImportePantalla(item.amount), item.currency, item.rate);
          return !resultado.ok && resultado.reason === "unknown-currency";
        }).length,
        fueraDeRango: documentos.filter(item => {
          const monto = leerImportePantalla(item.amount);
          const resultado = toUsd(monto, item.currency, item.rate);
          return monto !== null && !resultado.ok && resultado.reason === "invalid-amount";
        }).length,
      };
    }),
  };
}
