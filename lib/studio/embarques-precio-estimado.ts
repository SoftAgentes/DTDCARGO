/**
 * SDD-0729 · Precio público ESTIMADO para Embarques.
 *
 * La vista de Embarques sólo conocía `invoices` (facturas y pre-órdenes). Un
 * embarque sin fila ahí decía «Sin precio», aunque la calculadora pública ya
 * sabe calcular un precio por CBM con la tarifa vigente y la lógica de
 * volumen/peso (`calcularEnvioLCL`). Este módulo arma ese estimado para los
 * embarques que todavía no tienen factura ni pre-orden.
 *
 * Orden de la tarifa:
 *   1. La tarifa propia del cliente (lista propia, precio pactado o descuento,
 *      vía `resolveRateForClient`; origen `cliente`).
 *   2. El precio público que un cliente vería en `/tarifas`: `getPublicCbmRate`
 *      (origen `publico`) y, si falta, el mismo respaldo de `CONFIG` de
 *      `lib/calculadora.ts` que usa esa página (origen `configuracion`). No se
 *      usa la lista de la casa filtrada por ciudad porque puede dar un monto
 *      distinto del publicado. Para el consolidado LCL sin tarifa del cliente
 *      se usa la constante pública de la calculadora (`CONSOLIDADO_CBM_RATE`,
 *      origen `configuracion`).
 *
 * El monto sale SIEMPRE de `calcularEnvioLCL`: no se duplican fórmulas de
 * volumen, densidad, piso ni entrega nacional. Se admiten los servicios que la
 * calculadora cotiza por volumen (Puerta a Puerta DDP y Consolidado LCL); FCL
 * y transporte terrestre no tienen esa fórmula pública y se quedan sin
 * estimado.
 *
 * Es una lectura de dinero: la página decide el permiso antes de llamarla y no
 * la llama para roles sin Facturación. El resultado viaja en la prop
 * `estimados`, separada de `montos`.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CONFIG,
  CONSOLIDADO_CBM_RATE,
  CONSOLIDADO_DESTINO,
  DEFAULT_PARAMS,
  calcularEnvioLCL,
  type CalcModo,
  type CalcParams,
  type Ciudad,
} from "@/lib/calculadora";
import {
  combinarDestinos,
  getPublicCarrierTariffs,
  getPublicCalculatorCities,
  getPublicCalculatorConfig,
  getPublicCbmRate,
  type PublicCbmRate,
} from "@/lib/public/rates-queries";
import type {
  EstimadoDeEmbarque,
  EstimadosDeContenedores,
  OrigenPrecioEstimado,
} from "./embarques-contenedores";
import { clientIdByMarkbox, resolveRateForClient } from "./price-books/price-book-queries";
import type { ShipmentListRow } from "./shipment-queries";
import type { ShipmentService } from "./shipment-types";

/** Tarifa lista para alimentar `calcularEnvioLCL` (siempre por CBM). */
export type TarifaEstimable = {
  per_cbm: number;
  min_charge: number | null;
  origen: OrigenPrecioEstimado;
};

/** Sólo los servicios que la calculadora cotiza por volumen tienen estimado. */
export function modoDeServicioEstimable(
  service: ShipmentService | null | undefined,
): CalcModo | null {
  if (service === "puerta_a_puerta_DDP") return "ddp";
  if (service === "consolidado_lcl") return "consolidado";
  return null;
}

function plegarTexto(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Resuelve la ciudad del calculador a partir del destino del embarque.
 * Acepta el slug («la-guaira») o la etiqueta («La Guaira», «Valencia (sede)»)
 * sin acentos ni mayúsculas. Si el destino no es una ciudad conocida devuelve
 * `null`: no se adivina una entrega nacional que no está en el catálogo.
 */
export function resolverCiudadDeDestino(
  destino: string | null | undefined,
  ciudades: readonly Ciudad[],
): Ciudad | null {
  const raw = destino?.trim();
  if (!raw) return null;
  for (const parte of [raw, raw.split(",")[0] ?? ""]) {
    const q = plegarTexto(parte).replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (!q) continue;
    const qSlug = q
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const encontrada = ciudades.find((c) => {
      if (plegarTexto(c.id).replace(/\s+/g, "-") === qSlug) return true;
      const etiqueta = plegarTexto(c.label).replace(/\s*\([^)]*\)\s*$/, "").trim();
      return etiqueta === q;
    });
    if (encontrada) return encontrada;
  }
  return null;
}

/**
 * Calcula el monto estimado de UN embarque reutilizando `calcularEnvioLCL`.
 * Devuelve `null` cuando la calculadora no puede cotizar (sin CBM, ciudad
 * desconocida, alerta de la calculadora o servicio sin fórmula por volumen).
 */
export function estimarPrecioConTarifa(input: {
  shipment: Pick<
    ShipmentListRow,
    "shipment_service" | "destination" | "volume_m3" | "weight_kg"
  >;
  tarifa: TarifaEstimable;
  params?: CalcParams;
  ciudades?: readonly Ciudad[];
}): EstimadoDeEmbarque | null {
  const modo = modoDeServicioEstimable(input.shipment.shipment_service);
  if (!modo) return null;
  if (
    !input.tarifa ||
    !Number.isFinite(input.tarifa.per_cbm) ||
    input.tarifa.per_cbm <= 0
  ) {
    return null;
  }
  const cbm = Number(input.shipment.volume_m3);
  if (!Number.isFinite(cbm) || cbm <= 0) return null;

  const ciudades =
    input.ciudades && input.ciudades.length > 0
      ? input.ciudades
      : combinarDestinos([], []);
  let ciudad: Ciudad | null;
  let ciudadLista: readonly Ciudad[];
  if (modo === "consolidado") {
    // El consolidado llega hasta puerto: la calculadora usa su destino
    // sintético sin recargo nacional (mismo camino que la web).
    ciudad = CONSOLIDADO_DESTINO;
    ciudadLista = [CONSOLIDADO_DESTINO];
  } else {
    ciudad = resolverCiudadDeDestino(input.shipment.destination, ciudades);
    ciudadLista = ciudades;
    if (!ciudad) return null;
  }

  const pesoBruto =
    input.shipment.weight_kg == null ? null : Number(input.shipment.weight_kg);
  const pesoKg =
    pesoBruto != null && Number.isFinite(pesoBruto) && pesoBruto > 0
      ? pesoBruto
      : null;

  const cotizacion = calcularEnvioLCL(
    {
      modo,
      cbmTotal: cbm,
      pesoKg,
      embalaje: "estandar",
      ciudadId: ciudad.id,
      bateria: false,
      cargaEspecial: false,
      tarifaCBMOverride: input.tarifa.per_cbm,
      minChargeOverride:
        modo === "consolidado" ? undefined : (input.tarifa.min_charge ?? undefined),
    },
    input.params ?? DEFAULT_PARAMS,
    [...ciudadLista],
  );
  if (cotizacion.alerta || !Number.isFinite(cotizacion.total) || cotizacion.total <= 0) {
    return null;
  }
  return {
    montoUsd: cotizacion.total,
    origen: input.tarifa.origen,
    ...(cotizacion.sinPeso ? { sinPeso: true } : {}),
  };
}

/**
 * Lee los estimados de los embarques indicados.
 *
 * `conFactura` trae los ids que ya tienen fila viva en `invoices` (factura o
 * pre-orden), estén en contenedor o no: esos embarques nunca reciben estimado.
 * La lectura de tarifas del cliente usa la sesión (RLS por tenant); la pública
 * sale de las mismas RPCs anon que alimentan `/tarifas` y los estimados de
 * importación, con su mismo fallback de `CONFIG`.
 *
 * No lanza: ante un fallo global devuelve `no_disponible`; un fallo puntual de
 * la tarifa del cliente cae al precio público (o a `CONFIG`).
 */
export async function leerEstimadosDeEmbarques(
  supabase: SupabaseClient,
  shipments: readonly ShipmentListRow[],
  opts: { conFactura?: ReadonlySet<string> } = {},
): Promise<EstimadosDeContenedores> {
  const conFactura = opts.conFactura ?? new Set<string>();
  const candidatos = shipments.filter(
    (s) =>
      !conFactura.has(s.id) &&
      modoDeServicioEstimable(s.shipment_service) !== null &&
      Number.isFinite(Number(s.volume_m3)) &&
      Number(s.volume_m3) > 0,
  );
  if (candidatos.length === 0) return { estado: "lista", porEmbarque: {} };

  try {
    let params: CalcParams = DEFAULT_PARAMS;
    let ciudades: Ciudad[] = combinarDestinos([], []);
    let tarifaPublica: PublicCbmRate | null = null;
    try {
      const [rate, config, ciudadesDb, tarifas] = await Promise.all([
        getPublicCbmRate(),
        getPublicCalculatorConfig(),
        getPublicCalculatorCities(),
        getPublicCarrierTariffs(),
      ]);
      tarifaPublica = rate;
      if (config) params = config;
      ciudades = combinarDestinos(ciudadesDb, tarifas);
    } catch {
      // Sin la fuente pública se sigue intentando con la tarifa del cliente.
    }

    const clientePorMarkbox = new Map<string, string | null>();
    const tarifaPorLlave = new Map<string, TarifaEstimable | null>();
    const porEmbarque: Record<string, EstimadoDeEmbarque> = {};

    for (const shipment of candidatos) {
      const modo = modoDeServicioEstimable(shipment.shipment_service);
      if (!modo) continue;
      const markbox = shipment.client_markbox?.trim() ?? "";
      const destino = shipment.destination?.trim() ?? "";

      let tarifaCliente: TarifaEstimable | null = null;
      if (markbox && destino) {
        const llave = `${markbox.toUpperCase()}|${shipment.shipment_service}|${destino.toLowerCase()}`;
        if (!tarifaPorLlave.has(llave)) {
          if (!clientePorMarkbox.has(markbox)) {
            try {
              clientePorMarkbox.set(markbox, await clientIdByMarkbox(supabase, markbox));
            } catch {
              clientePorMarkbox.set(markbox, null);
            }
          }
          const clientId = clientePorMarkbox.get(markbox) ?? null;
          let resuelta: Awaited<ReturnType<typeof resolveRateForClient>> = null;
          if (clientId) {
            try {
              resuelta = await resolveRateForClient(supabase, {
                service: shipment.shipment_service,
                destination: destino,
                clientId,
              });
            } catch {
              resuelta = null;
            }
          }
          const perCbm = resuelta?.rate.per_cbm == null ? null : Number(resuelta.rate.per_cbm);
          if (
            resuelta &&
            resuelta.origen !== "casa" &&
            perCbm != null &&
            Number.isFinite(perCbm) &&
            perCbm > 0
          ) {
            const min = resuelta.rate.min_charge == null ? null : Number(resuelta.rate.min_charge);
            tarifaPorLlave.set(llave, {
              per_cbm: perCbm,
              min_charge: min != null && Number.isFinite(min) ? min : null,
              origen: "cliente",
            });
          } else {
            tarifaPorLlave.set(llave, null);
          }
        }
        tarifaCliente = tarifaPorLlave.get(llave) ?? null;
      }

      let tarifa: TarifaEstimable;
      if (tarifaCliente) {
        tarifa = tarifaCliente;
      } else if (modo === "ddp") {
        const perPublico =
          tarifaPublica && Number.isFinite(Number(tarifaPublica.per_cbm)) && Number(tarifaPublica.per_cbm) > 0
            ? Number(tarifaPublica.per_cbm)
            : null;
        if (perPublico != null) {
          // Mismo piso que /tarifas: el de la tarifa pública si es válido y,
          // si no, CONFIG.minimoFacturable.
          const minPublico =
            tarifaPublica?.min_charge == null ? null : Number(tarifaPublica.min_charge);
          tarifa = {
            per_cbm: perPublico,
            min_charge:
              minPublico != null && Number.isFinite(minPublico) && minPublico > 0
                ? minPublico
                : CONFIG.minimoFacturable,
            origen: "publico",
          };
        } else {
          // Mismo respaldo que CalculadoraForm cuando public_cbm_rate falla:
          // CONFIG.tarifaBaseCBM y CONFIG.minimoFacturable. No la lista de la
          // casa filtrada por ciudad (puede diferir de /tarifas).
          tarifa = {
            per_cbm: CONFIG.tarifaBaseCBM,
            min_charge: CONFIG.minimoFacturable,
            origen: "configuracion",
          };
        }
      } else {
        // El consolidado público de /tarifas usa la constante de la calculadora.
        tarifa = {
          per_cbm: CONSOLIDADO_CBM_RATE,
          min_charge: null,
          origen: "configuracion",
        };
      }

      const estimado = estimarPrecioConTarifa({
        shipment,
        tarifa,
        params,
        ciudades,
      });
      if (estimado) porEmbarque[shipment.id] = estimado;
    }

    return { estado: "lista", porEmbarque };
  } catch {
    return { estado: "no_disponible" };
  }
}
