/**
 * SDD-0729 · Precio público estimado en Embarques.
 *
 * - El cálculo reutiliza `calcularEnvioLCL` (misma fórmula de volumen/peso que
 *   la calculadora y los estimados de importación).
 * - Sin tarifa del cliente manda la tarifa pública; con tarifa del cliente
 *   manda la del cliente.
 * - Un embarque con fila en `invoices` (factura o pre-orden) no recibe estimado.
 * Datos inventados.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CIUDADES,
  CONSOLIDADO_CBM_RATE,
  CONSOLIDADO_DESTINO,
  DEFAULT_PARAMS,
  calcularEnvioLCL,
} from "@/lib/calculadora";
import type { ShipmentListRow } from "../shipment-queries";

const mocks = vi.hoisted(() => ({
  getPublicCbmRate: vi.fn(),
  getPublicCalculatorConfig: vi.fn(),
  getPublicCalculatorCities: vi.fn(),
  getPublicCarrierTariffs: vi.fn(),
  clientIdByMarkbox: vi.fn(),
  resolveRateForClient: vi.fn(),
}));

vi.mock("@/lib/public/rates-queries", async (original) => ({
  ...(await original<typeof import("@/lib/public/rates-queries")>()),
  getPublicCbmRate: (...a: unknown[]) => mocks.getPublicCbmRate(...a),
  getPublicCalculatorConfig: (...a: unknown[]) => mocks.getPublicCalculatorConfig(...a),
  getPublicCalculatorCities: (...a: unknown[]) => mocks.getPublicCalculatorCities(...a),
  getPublicCarrierTariffs: (...a: unknown[]) => mocks.getPublicCarrierTariffs(...a),
}));

vi.mock("../price-books/price-book-queries", () => ({
  clientIdByMarkbox: (...a: unknown[]) => mocks.clientIdByMarkbox(...a),
  resolveRateForClient: (...a: unknown[]) => mocks.resolveRateForClient(...a),
}));

import {
  estimarPrecioConTarifa,
  leerEstimadosDeEmbarques,
  resolverCiudadDeDestino,
} from "../embarques-precio-estimado";

function envio(over: Partial<ShipmentListRow> = {}): ShipmentListRow {
  return {
    id: "s1",
    code: "S-1",
    client_name: "Cliente Uno",
    client_markbox: "DTD-1001",
    origin: "Yiwu",
    destination: "La Guaira",
    shipment_service: "puerta_a_puerta_DDP",
    status: "in_transit",
    weight_kg: 2000,
    volume_m3: 2,
    created_at: "2026-10-02T10:00:00Z",
    ...over,
  };
}

const db = {} as SupabaseClient;

beforeEach(() => {
  mocks.getPublicCbmRate.mockReset();
  mocks.getPublicCalculatorConfig.mockReset();
  mocks.getPublicCalculatorCities.mockReset();
  mocks.getPublicCarrierTariffs.mockReset();
  mocks.clientIdByMarkbox.mockReset();
  mocks.resolveRateForClient.mockReset();
  mocks.getPublicCbmRate.mockResolvedValue({
    per_cbm: 800,
    min_charge: 100,
    valid_until: null,
  });
  mocks.getPublicCalculatorConfig.mockResolvedValue(DEFAULT_PARAMS);
  mocks.getPublicCalculatorCities.mockResolvedValue([]);
  mocks.getPublicCarrierTariffs.mockResolvedValue([]);
  mocks.clientIdByMarkbox.mockResolvedValue("client-1");
  mocks.resolveRateForClient.mockResolvedValue(null);
});

describe("SDD-0729 · cálculo estimado con la calculadora", () => {
  it("reutiliza calcularEnvioLCL con la misma lógica de volumen y peso", () => {
    const shipment = envio();
    const estimado = estimarPrecioConTarifa({
      shipment,
      tarifa: { per_cbm: 800, min_charge: 100, origen: "publico" },
      params: DEFAULT_PARAMS,
      ciudades: CIUDADES,
    });
    const esperado = calcularEnvioLCL(
      {
        modo: "ddp",
        cbmTotal: 2,
        pesoKg: 2000,
        embalaje: "estandar",
        ciudadId: "la-guaira",
        bateria: false,
        cargaEspecial: false,
        tarifaCBMOverride: 800,
        minChargeOverride: 100,
      },
      DEFAULT_PARAMS,
      CIUDADES,
    );
    expect(estimado).toEqual({ montoUsd: esperado.total, origen: "publico" });
  });

  it("sin peso deja que la calculadora aplique su regla `sinPeso`", () => {
    const shipment = envio({ weight_kg: null });
    const estimado = estimarPrecioConTarifa({
      shipment,
      tarifa: { per_cbm: 800, min_charge: 100, origen: "publico" },
      params: DEFAULT_PARAMS,
      ciudades: CIUDADES,
    });
    const esperado = calcularEnvioLCL(
      {
        modo: "ddp",
        cbmTotal: 2,
        pesoKg: null,
        embalaje: "estandar",
        ciudadId: "la-guaira",
        bateria: false,
        cargaEspecial: false,
        tarifaCBMOverride: 800,
        minChargeOverride: 100,
      },
      DEFAULT_PARAMS,
      CIUDADES,
    );
    expect(estimado).toEqual({
      montoUsd: esperado.total,
      origen: "publico",
      sinPeso: true,
    });
  });

  it("resuelve la ciudad por slug o etiqueta y no adivina destinos desconocidos", () => {
    expect(resolverCiudadDeDestino("La Guaira", CIUDADES)?.id).toBe("la-guaira");
    expect(resolverCiudadDeDestino("Valencia (sede)", CIUDADES)?.id).toBe("valencia");
    expect(resolverCiudadDeDestino("Maracaibo, Zulia", CIUDADES)?.id).toBe("maracaibo");
    expect(resolverCiudadDeDestino("Marte", CIUDADES)).toBeNull();
  });

  it("no estima servicios sin fórmula por volumen ni embarques sin CBM", () => {
    const tarifa = { per_cbm: 800, min_charge: 100, origen: "publico" as const };
    expect(
      estimarPrecioConTarifa({
        shipment: envio({ shipment_service: "fcl_directo" }),
        tarifa,
        ciudades: CIUDADES,
      }),
    ).toBeNull();
    expect(
      estimarPrecioConTarifa({
        shipment: envio({ shipment_service: "transporte_terrestre" }),
        tarifa,
        ciudades: CIUDADES,
      }),
    ).toBeNull();
    expect(
      estimarPrecioConTarifa({
        shipment: envio({ volume_m3: 0 }),
        tarifa,
        ciudades: CIUDADES,
      }),
    ).toBeNull();
  });

  it("el consolidado LCL usa el mismo motor con su destino sintético", () => {
    const shipment = envio({ shipment_service: "consolidado_lcl" });
    const estimado = estimarPrecioConTarifa({
      shipment,
      tarifa: { per_cbm: CONSOLIDADO_CBM_RATE, min_charge: null, origen: "publico" },
      params: DEFAULT_PARAMS,
      ciudades: CIUDADES,
    });
    const esperado = calcularEnvioLCL(
      {
        modo: "consolidado",
        cbmTotal: 2,
        pesoKg: 2000,
        embalaje: "estandar",
        ciudadId: CONSOLIDADO_DESTINO.id,
        bateria: false,
        cargaEspecial: false,
        tarifaCBMOverride: CONSOLIDADO_CBM_RATE,
        minChargeOverride: undefined,
      },
      DEFAULT_PARAMS,
      [CONSOLIDADO_DESTINO],
    );
    expect(estimado).toEqual({ montoUsd: esperado.total, origen: "publico" });
  });
});

describe("SDD-0729 · prioridad de tarifa y factura", () => {
  it("sin tarifa del cliente usa la tarifa pública", async () => {
    const r = await leerEstimadosDeEmbarques(db, [envio({ id: "s1" })]);
    const esperado = calcularEnvioLCL(
      {
        modo: "ddp",
        cbmTotal: 2,
        pesoKg: 2000,
        embalaje: "estandar",
        ciudadId: "la-guaira",
        bateria: false,
        cargaEspecial: false,
        tarifaCBMOverride: 800,
        minChargeOverride: 100,
      },
      DEFAULT_PARAMS,
      CIUDADES,
    );
    expect(r).toEqual({
      estado: "lista",
      porEmbarque: { s1: { montoUsd: esperado.total, origen: "publico" } },
    });
  });

  it("con tarifa del cliente manda la del cliente sobre la pública", async () => {
    mocks.resolveRateForClient.mockResolvedValue({
      rate: { per_cbm: 500, min_charge: 30 },
      origen: "propia",
    });
    const r = await leerEstimadosDeEmbarques(db, [envio({ id: "s1" })]);
    const esperado = calcularEnvioLCL(
      {
        modo: "ddp",
        cbmTotal: 2,
        pesoKg: 2000,
        embalaje: "estandar",
        ciudadId: "la-guaira",
        bateria: false,
        cargaEspecial: false,
        tarifaCBMOverride: 500,
        minChargeOverride: 30,
      },
      DEFAULT_PARAMS,
      CIUDADES,
    );
    const publico = calcularEnvioLCL(
      {
        modo: "ddp",
        cbmTotal: 2,
        pesoKg: 2000,
        embalaje: "estandar",
        ciudadId: "la-guaira",
        bateria: false,
        cargaEspecial: false,
        tarifaCBMOverride: 800,
        minChargeOverride: 100,
      },
      DEFAULT_PARAMS,
      CIUDADES,
    );
    expect(esperado.total).not.toBe(publico.total);
    expect(r).toEqual({
      estado: "lista",
      porEmbarque: { s1: { montoUsd: esperado.total, origen: "cliente" } },
    });
  });

  it("un embarque con fila en invoices no recibe estimado", async () => {
    const r = await leerEstimadosDeEmbarques(db, [envio({ id: "s1" })], {
      conFactura: new Set(["s1"]),
    });
    expect(r).toEqual({ estado: "lista", porEmbarque: {} });
    expect(mocks.getPublicCbmRate).not.toHaveBeenCalled();
  });
});
