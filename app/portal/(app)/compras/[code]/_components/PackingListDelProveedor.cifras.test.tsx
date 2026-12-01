/**
 * SDD-0687 fase 6a · El packing list del proveedor, en el Portal, con el
 * formateador único: punto de miles y coma decimal, con los decimales fijos de
 * cada magnitud (peso 1, CBM 3, importe 2).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { PackingListRow } from "@/lib/studio/prealertas/packlist-form";
import { PackingListDelProveedor } from "./PackingListDelProveedor";

afterEach(cleanup);

const fila: PackingListRow = {
  brand: "",
  code: "A-1",
  zh: "杯子",
  es: "Tazas",
  hs: "",
  carton: "",
  ctns: 1200,
  perctn: 10,
  unit: 1.5,
  wkg: 1.1,
  cbm: 0.01,
  same: false,
  qtyDirect: 0,
  qty: 12000,
  amount: 18000,
  weight: 1320.25,
  vol: 12.3456,
} as PackingListRow;

const packing = {
  id: "pl1",
  folio: "DTD-PL-2026-0001",
  version: 1,
  empresa: "Proveedor",
  contacto: null,
  moneda: "USD",
  fechaDocumento: null,
  nota: null,
  enviadoEl: "2026-12-01T12:00:00Z",
  filas: [fila],
  totales: { ctns: 1200, qty: 12000, amount: 1234.5, weight: 1320.25, cbm: 12.3456 },
};

describe("PackingListDelProveedor · cifras", () => {
  it("totales en 1.234,50 y medidas con coma decimal", () => {
    render(<PackingListDelProveedor packing={packing} cotejo={null} />);
    expect(screen.getAllByText("USD 1.234,50").length).toBeGreaterThan(0);
    expect(screen.getAllByText("1.320,3 kg").length).toBeGreaterThan(0);
    expect(screen.getAllByText("12,346 m³").length).toBeGreaterThan(0);
    expect(screen.getAllByText("1.200").length).toBeGreaterThan(0);
    // Ninguna cifra en el formato viejo.
    expect(screen.queryByText(/1,234\.50|1,320\.3|12\.346/)).toBeNull();
  });
});
