import { describe, expect, it } from "vitest";
import { fichaLimpia, validarFicha, type FichaItem } from "../catalogo-venta";

const CUENTA = "00000000-0000-4000-8000-000000000001";
const GASTO = "00000000-0000-4000-8000-000000000004";

function base(): FichaItem {
  return {
    code: "MARITIMO-CBM", name: "Envío marítimo (CBM)", kind: "Flete", unit: "m³", currency: "USD",
    price: 800, account_id: CUENTA, tramos: [],
    sales_description: "", purchase_description: "", notes: "",
    sells: true, purchases: false, cost: null, expense_account_id: null, preferred_vendor: "",
  };
}

describe("SDD-0726 · ficha del catálogo con venta y compra", () => {
  it("acepta el marítimo a 800 por m³ solo con venta", () => {
    expect(validarFicha(base())).toBeNull();
  });

  it("acepta Mercancía y exige vender o comprar", () => {
    expect(validarFicha({ ...base(), kind: "Mercancía", unit: "unidad" })).toBeNull();
    expect(validarFicha({ ...base(), sells: false, purchases: false }))
      .toBe("Marca si el ítem se vende, se compra o ambos.");
  });

  it("compra y venta exige cuenta de gasto, con costo opcional", () => {
    expect(validarFicha({ ...base(), purchases: true, cost: 150 }))
      .toBe("Selecciona la cuenta de gasto o costo de la compra.");
    expect(validarFicha({ ...base(), purchases: true, cost: null, expense_account_id: GASTO })).toBeNull();
    expect(validarFicha({ ...base(), purchases: true, cost: 150, expense_account_id: GASTO })).toBeNull();
  });

  it("rechaza costo negativo o con más de dos decimales", () => {
    expect(validarFicha({ ...base(), purchases: true, cost: -1, expense_account_id: GASTO }))
      .toBe("El costo debe ser cero o positivo, con máximo dos decimales.");
    expect(validarFicha({ ...base(), purchases: true, cost: 1.005, expense_account_id: GASTO }))
      .toBe("El costo debe ser cero o positivo, con máximo dos decimales.");
  });

  it("sin compra limpia costo, cuenta de gasto y proveedor", () => {
    const limpia = fichaLimpia({ ...base(), purchases: false, cost: 150, expense_account_id: GASTO, preferred_vendor: "OFIDOC" });
    expect(limpia.cost).toBeNull();
    expect(limpia.expense_account_id).toBeNull();
    expect(limpia.preferred_vendor).toBe("");
    expect(validarFicha(limpia)).toBeNull();
  });

  it("limita textos y conserva las reglas del precio fijo", () => {
    expect(validarFicha({ ...base(), sales_description: "x".repeat(241) })).toContain("240");
    expect(validarFicha({ ...base(), notes: "x".repeat(501) })).toContain("500");
    expect(validarFicha({ ...base(), preferred_vendor: "x".repeat(121) })).toContain("120");
    expect(validarFicha({ ...base(), price: 0 })).toContain("precio positivo");
    expect(validarFicha({ ...base(), code: "minusculas" })).toContain("código");
  });
});
