import { describe, expect, it } from "vitest";
import { fmtAmount, fmtMoney, fmtSigned } from "../_components/format";
import { comprobacionCsv, diarioCsv, type BalanceComprobacion } from "@/lib/studio/accounting/libro-control";

describe("SDD-0687 · lectura contable y frontera numérica", () => {
  it.each<[number, string, string]>([
    [12323.5, "12.323,50", "12,323.50"],
    [1234, "1.234,00", "1,234.00"],
    [0, "0,00", "0.00"],
    [-0, "0,00", "-0,00"],
    [-12323.5, "-12.323,50", "-12,323.50"],
    [1234567890.125, "1.234.567.890,13", "1,234,567,890.13"],
    [NaN, "0,00", "NaN"],
    [Infinity, "∞", "0,00"],
    [-Infinity, "-∞", "0,00"],
  ])("fmtAmount(%s) conserva magnitud, precisión y fallback", (n, esperado, anterior) => {
    expect(fmtAmount(n)).toBe(esperado);
    expect(fmtAmount(n)).not.toBe(anterior);
  });

  it.each<[number, string, string]>([
    [-12323.5, "(12.323,50)", "-12.323,50"],
    [12323.5, "12.323,50", "(12.323,50)"],
    [0, "0,00", "(0,00)"],
    [-0, "0,00", "(0,00)"],
    [NaN, "0,00", "(0,00)"],
  ])("fmtSigned(%s) conserva paréntesis solo en negativos", (n, esperado, incorrecto) => {
    expect(fmtSigned(n)).toBe(esperado);
    expect(fmtSigned(n)).not.toBe(incorrecto);
  });

  it("no amplía el tipo público aunque preserve el fallback runtime de ausencia", () => {
    // @ts-expect-error El contrato público exige number; null heredado no cambia a raya.
    expect(fmtAmount(null)).toBe("0,00");
    // @ts-expect-error El contrato público exige number; undefined mantiene su fallback.
    expect(fmtSigned(undefined)).toBe("0,00");
    expect(fmtMoney(12323.5)).toBe("12,324"); // Sin lectores: cuerpo histórico intacto.
  });

  it("comprobación, diario y JSON conservan números canónicos y bytes exactos", () => {
    const filas: BalanceComprobacion["filas"] = [{
      accountId: "prueba", code: "1.1", name: "Caja ficticia", type: "A",
      debe: 12323.5, haber: 12.5, saldoDeudor: 12311, saldoAcreedor: 0,
    }];
    const balance: BalanceComprobacion = {
      corte: "2025-03-31", filas, totalDebe: 12323.5, totalHaber: 12.5,
      totalDeudor: 12311, totalAcreedor: 0, diferencia: 12311, cuadra: false,
    };
    const antes = JSON.stringify(balance);
    expect(fmtAmount(filas[0].debe)).toBe("12.323,50");
    const csv = comprobacionCsv(balance, new Date("2025-04-01T12:00:00Z"));
    const esperado = "Cuenta,Nombre,Tipo,Debe,Haber,Saldo deudor,Saldo acreedor\r\n1.1,Caja ficticia,A,12323.5,12.5,12311,0";
    expect(Buffer.from(csv!.content)).toEqual(Buffer.from(esperado));
    expect(csv!.content).not.toContain("12.323,50");
    const diario = diarioCsv([{
      fecha: "2025-03-31", asiento: "A-PRUEBA", origen: "Manual", concepto: "Prueba",
      cuenta: "1.1", nombreCuenta: "Caja ficticia", debe: 12323.5, haber: 0, detalle: "Local",
    }]);
    expect(Buffer.from(diario)).toEqual(Buffer.from("\uFEFFFecha,Asiento,Origen,Concepto,Cuenta,Nombre de la cuenta,Debe,Haber,Detalle\r\n2025-03-31,A-PRUEBA,Manual,Prueba,1.1,Caja ficticia,12323.5,0,Local"));
    expect(JSON.stringify(balance)).toBe(antes);
    expect(JSON.parse(antes).filas[0].debe).toBe(12323.5);
    expect(filas.reduce((total, f) => total + f.debe - f.haber, 0)).toBe(12311);
  });
});
