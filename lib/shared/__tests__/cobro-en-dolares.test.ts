/**
 * SDD-0687 §25 · Cobro en dólares de una factura en otra moneda. Montos y tasas
 * inventados.
 */
import { describe, expect, it } from "vitest";
import { toUsd } from "../fx";
import { montoDeFacturaDesdeUsd, saldoParaCobroEnDolares } from "../cobro-en-dolares";

/** PRNG determinista (mulberry32): la misma secuencia en cada corrida. */
function prng(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Una tasa entre 1 y 1.000 con hasta 8 decimales, como numeric(20,8). */
function tasaAlAzar(r: () => number): string {
  const decimales = Math.floor(r() * 9);
  const unidades = 1 + Math.floor(r() * 999 * 10 ** decimales) / 10 ** decimales;
  return Math.min(unidades, 1000).toFixed(decimales);
}

function centavos(n: number): number {
  return Math.round(n * 100);
}

describe("montoDeFacturaDesdeUsd · ida y vuelta exacta", () => {
  it("con tasas de 1 a 1.000, los USD escritos vuelven exactos y el monto no liquida", () => {
    const r = prng(687_25);
    const tasasFijas = ["1", "1.00000001", "1.5", "7.2", "36.5", "36.12345678", "999.99999999", "1000"];
    let casos = 0;
    for (let i = 0; i < 4000; i++) {
      const tasa = i < tasasFijas.length * 50 ? tasasFijas[i % tasasFijas.length] : tasaAlAzar(r);
      const usd = (1 + Math.floor(r() * 5_000_000)) / 100; // 0,01 a 50.000,00
      // Un saldo que en USD queda por lo menos un centavo por encima.
      const saldo = ((Math.round(usd * 100) + 1 + Math.floor(r() * 100_000)) / 100) * Number(tasa);
      const total = Math.ceil(saldo * 100) / 100;
      const res = montoDeFacturaDesdeUsd({ usd, currency: "VES", fxRate: tasa, total, paid: 0 });
      expect(res, `usd=${usd} tasa=${tasa} total=${total}`).toMatchObject({ ok: true, liquida: false });
      if (!res.ok) continue;
      const vuelta = toUsd(res.montoFactura, "VES", tasa);
      expect(vuelta.ok && vuelta.usd, `usd=${usd} tasa=${tasa}`).toBe(usd);
      expect(centavos(res.montoFactura) / 100).toBe(res.montoFactura);
      expect(res.montoFactura).toBeLessThan(total);
      const restante = (centavos(total) - centavos(res.montoFactura)) / 100;
      const restanteUsd = toUsd(restante, "VES", tasa);
      expect(restanteUsd.ok && restanteUsd.usd, `restante=${restante} tasa=${tasa}`).toBeGreaterThan(0);
      casos++;
    }
    expect(casos).toBe(4000);
  });

  it("convierte con la tasa de la factura, mitad lejos de cero", () => {
    expect(montoDeFacturaDesdeUsd({ usd: 10, currency: "VES", fxRate: 36.5, total: 3650, paid: 0 }))
      .toEqual({ ok: true, montoFactura: 365, liquida: false, usdSaldo: 100 });
    // 15,66 · 7,2 = 112,752 → 112,75; en CNY igual que en VES.
    expect(montoDeFacturaDesdeUsd({ usd: "15.66", currency: "CNY", fxRate: "7.2", total: 720, paid: 0 }))
      .toEqual({ ok: true, montoFactura: 112.75, liquida: false, usdSaldo: 100 });
    // 0,03 · 36,5 = 1,095 → 1,10; redondeando hacia abajo daría 1,09.
    expect(montoDeFacturaDesdeUsd({ usd: 0.03, currency: "VES", fxRate: 36.5, total: 3650, paid: 0 }))
      .toMatchObject({ ok: true, montoFactura: 1.1 });
  });

  it("descuenta lo cobrado del saldo", () => {
    expect(montoDeFacturaDesdeUsd({ usd: 50, currency: "VES", fxRate: 40, total: 4000, paid: "1000" }))
      .toEqual({ ok: true, montoFactura: 2000, liquida: false, usdSaldo: 75 });
  });
});

describe("saldo y abonos próximos a cero USD", () => {
  const factura = { currency: "VES", fxRate: "36.50", total: "0.55", paid: 0 };

  it("rechaza el abono de USD 0,01 que dejaría Bs. 0,18 y permite liquidar con USD 0,02", () => {
    expect(montoDeFacturaDesdeUsd({ ...factura, usd: "0.01" })).toEqual({
      ok: false,
      motivo: "abono-deja-saldo-redondeado-a-cero",
      usdSaldo: 0.02,
      mensaje: "El abono dejaría un saldo que se redondea a USD 0,00. Ingresa el saldo completo para liquidar la factura.",
    });
    expect(montoDeFacturaDesdeUsd({ ...factura, usd: "0.02" }))
      .toEqual({ ok: true, montoFactura: 0.55, liquida: true, usdSaldo: 0.02 });
  });

  it.each([
    { fxRate: "36.50", total: "0.56", montoFactura: 0.37 }, // Resta 0,19, el primer centavo cobrable a esta tasa.
    { fxRate: "36.00", total: "0.54", montoFactura: 0.36 }, // Resta 0,18, exactamente medio centavo USD.
  ])("permite el abono si el saldo restante se redondea a USD 0,01 ($fxRate, $total)", ({ fxRate, total, montoFactura }) => {
    expect(montoDeFacturaDesdeUsd({ ...factura, fxRate, total, usd: "0.01" }))
      .toEqual({ ok: true, montoFactura, liquida: false, usdSaldo: 0.02 });
  });

  it.each([
    { currency: "VES", moneda: "VES", monedaTexto: "bolívares" },
    { currency: "RMB", moneda: "CNY", monedaTexto: "yuanes" },
  ])("entrega el saldo residual existente en la moneda original ($currency)", ({ currency, moneda, monedaTexto }) => {
    const conResidual = { ...factura, currency, paid: 0.37 };
    const esperado = {
      ok: false,
      motivo: "saldo-redondea-a-cero",
      moneda,
      saldoFactura: 0.18,
      mensaje: `El saldo se redondea a USD 0,00. Registra el cobro en ${monedaTexto}.`,
    };
    expect(saldoParaCobroEnDolares(conResidual)).toEqual(esperado);
    expect(montoDeFacturaDesdeUsd({ ...conResidual, usd: "0.01" })).toEqual(esperado);
  });

  it("un saldo liquidado o pagado de más no habilita el cobro en la moneda original", () => {
    expect(saldoParaCobroEnDolares({ ...factura, paid: 0.55 }))
      .toEqual({ ok: true, saldoFactura: 0, usdSaldo: 0 });
    expect(saldoParaCobroEnDolares({ ...factura, paid: 0.92 }))
      .toEqual({ ok: true, saldoFactura: -0.37, usdSaldo: -0.01 });
    expect(montoDeFacturaDesdeUsd({ ...factura, paid: 0.56, usd: "0.01" }))
      .toMatchObject({ ok: false, motivo: "excede" });
  });

  it("muestra el saldo en USD después de restar en la moneda original y liquida por ese valor", () => {
    // Convertir por separado daría 0,02 − 0,00 = 0,02 USD.
    const conAbono = { ...factura, paid: 0.18 };
    expect(saldoParaCobroEnDolares(conAbono)).toEqual({ ok: true, saldoFactura: 0.37, usdSaldo: 0.01 });
    expect(montoDeFacturaDesdeUsd({ ...conAbono, usd: "0.01" }))
      .toEqual({ ok: true, montoFactura: 0.37, liquida: true, usdSaldo: 0.01 });
  });
});

describe("montoDeFacturaDesdeUsd · saldo exacto", () => {
  it("si el USD es el saldo redondeado, manda el saldo exacto en la moneda de la factura", () => {
    // 1.000,00 Bs a 36,5 = 27,3972… → 27,40 USD; 27,40 · 36,5 = 1.000,10 Bs, que excedería.
    expect(montoDeFacturaDesdeUsd({ usd: 27.4, currency: "VES", fxRate: 36.5, total: 1000, paid: 0 }))
      .toEqual({ ok: true, montoFactura: 1000, liquida: true, usdSaldo: 27.4 });
    // 999,90 Bs a 36,5 = 27,3945… → 27,39 USD; 27,39 · 36,5 = 999,74 Bs, que dejaría 0,16 Bs.
    expect(montoDeFacturaDesdeUsd({ usd: "27.39", currency: "VES", fxRate: "36.5", total: 1500, paid: 500.1 }))
      .toEqual({ ok: true, montoFactura: 999.9, liquida: true, usdSaldo: 27.39 });
  });

  it("con muchas tasas y saldos, el saldo en USD liquida exactamente", () => {
    const r = prng(25_0687);
    for (let i = 0; i < 2000; i++) {
      const tasa = tasaAlAzar(r);
      const total = (1 + Math.floor(r() * 50_000_000)) / 100;
      const paid = Math.floor(r() * total * 100) / 100;
      const saldo = Math.round((total - paid) * 100) / 100;
      const usdSaldo = toUsd(saldo, "VES", tasa);
      if (!usdSaldo.ok || usdSaldo.usd <= 0) continue;
      const res = montoDeFacturaDesdeUsd({ usd: usdSaldo.usd, currency: "VES", fxRate: tasa, total, paid });
      expect(res, `tasa=${tasa} total=${total} paid=${paid}`)
        .toEqual({ ok: true, montoFactura: saldo, liquida: true, usdSaldo: usdSaldo.usd });
    }
  });
});

describe("montoDeFacturaDesdeUsd · rechazo por exceso", () => {
  it("un centavo por encima del saldo en USD se rechaza y dice el saldo", () => {
    expect(montoDeFacturaDesdeUsd({ usd: 27.41, currency: "VES", fxRate: 36.5, total: 1000, paid: 0 }))
      .toEqual({ ok: false, motivo: "excede", usdSaldo: 27.4 });
    expect(montoDeFacturaDesdeUsd({ usd: 1, currency: "VES", fxRate: 36.5, total: 1000, paid: 1000 }))
      .toEqual({ ok: false, motivo: "excede", usdSaldo: 0 });
    expect(montoDeFacturaDesdeUsd({ usd: 100.01, currency: "USD", fxRate: null, total: 100, paid: 0 }))
      .toEqual({ ok: false, motivo: "excede", usdSaldo: 100 });
  });
});

describe("montoDeFacturaDesdeUsd · USD y USDT pasan 1:1", () => {
  it.each(["USD", "USDT", "usdt"])("%s no usa tasa aunque la factura traiga una", (currency) => {
    expect(montoDeFacturaDesdeUsd({ usd: 40.5, currency, fxRate: 36.5, total: 100, paid: 20 }))
      .toEqual({ ok: true, montoFactura: 40.5, liquida: false, usdSaldo: 80 });
    expect(montoDeFacturaDesdeUsd({ usd: "80", currency, fxRate: null, total: 100, paid: 20 }))
      .toEqual({ ok: true, montoFactura: 80, liquida: true, usdSaldo: 80 });
  });
});

describe("montoDeFacturaDesdeUsd · sin tasa", () => {
  const saldosNoCobrables = [
    { currency: "VES", paid: "0.55" },
    { currency: "VES", paid: "0.56" },
    { currency: "CNY", paid: "0.55" },
    { currency: "CNY", paid: "0.56" },
  ];

  it.each(saldosNoCobrables)("el formulario detecta que no hay deuda en $currency con paid=$paid", (factura) => {
    expect(saldoParaCobroEnDolares({ ...factura, total: "0.55", fxRate: null }))
      .toEqual({ ok: false, motivo: "sin-saldo" });
  });

  it.each(saldosNoCobrables)("bloquea el cobro en $currency con paid=$paid", (factura) => {
    expect(montoDeFacturaDesdeUsd({ ...factura, total: "0.55", fxRate: null, usd: "0.01" }))
      .toEqual({ ok: false, motivo: "sin-saldo" });
  });

  it.each([null, undefined, "", 0, -1, "abc", Number.NaN])("VES con tasa %s no convierte", (fxRate) => {
    expect(montoDeFacturaDesdeUsd({ usd: 10, currency: "VES", fxRate, total: 1000, paid: 0 }))
      .toEqual({
        ok: false,
        motivo: "sin-tasa",
        moneda: "VES",
        saldoFactura: 1000,
        mensaje: "Esta factura no tiene tasa: el cobro se registra en bolívares",
      });
  });

  it.each(["CNY", "rmb"])("el aviso de %s sin tasa dice yuanes", (currency) => {
    const factura = { currency, fxRate: null, total: 1200, paid: 200 };
    const esperado = {
      ok: false,
      motivo: "sin-tasa",
      moneda: "CNY",
      saldoFactura: 1000,
      mensaje: "Esta factura no tiene tasa: el cobro se registra en yuanes",
    };
    expect(saldoParaCobroEnDolares(factura)).toEqual(esperado);
    expect(montoDeFacturaDesdeUsd({ ...factura, usd: 10 })).toEqual(esperado);
  });
});

describe("montoDeFacturaDesdeUsd · falla cerrado", () => {
  it.each([0, -5, "", null, "1.005", 0.001, Number.NaN, "abc"])("USD %s es inválido", (usd) => {
    expect(montoDeFacturaDesdeUsd({ usd, currency: "VES", fxRate: 36.5, total: 1000, paid: 0 }))
      .toEqual({ ok: false, motivo: "monto-invalido" });
  });

  it("moneda desconocida", () => {
    expect(montoDeFacturaDesdeUsd({ usd: 1, currency: "EUR", fxRate: 1.1, total: 10, paid: 0 }))
      .toEqual({ ok: false, motivo: "moneda-desconocida" });
  });

  it.each(["VES", "CNY", "USD", "USDT"])("rechaza un paid negativo en %s", (currency) => {
    const factura = { currency, fxRate: 1, total: 10, paid: "-0.01" };
    expect(saldoParaCobroEnDolares(factura)).toEqual({ ok: false, motivo: "monto-invalido" });
    expect(montoDeFacturaDesdeUsd({ ...factura, usd: "10.01" })).toEqual({ ok: false, motivo: "monto-invalido" });
  });

  it.each([null, undefined])("paid ausente (%s) cuenta como cero", (paid) => {
    expect(montoDeFacturaDesdeUsd({ usd: 10, currency: "VES", fxRate: 2, total: 20, paid }))
      .toEqual({ ok: true, montoFactura: 20, liquida: true, usdSaldo: 10 });
  });

  it("con tasa menor que 1 no inventa un asiento distinto de lo escrito", () => {
    // 0,01 USD a 0,5 = 0,005 → 0,01 en la moneda, que vuelve como 0,02 USD.
    expect(montoDeFacturaDesdeUsd({ usd: 0.01, currency: "VES", fxRate: 0.5, total: 100, paid: 0 }))
      .toEqual({ ok: false, motivo: "no-exacto" });
  });

  it("con tasa menor que 1 acepta el abono que vuelve exacto y la liquidación", () => {
    const factura = { currency: "CNY", fxRate: "0.5", total: "0.02", paid: 0 };
    expect(montoDeFacturaDesdeUsd({ ...factura, usd: "0.02" }))
      .toEqual({ ok: true, montoFactura: 0.01, liquida: false, usdSaldo: 0.04 });
    expect(montoDeFacturaDesdeUsd({ ...factura, usd: "0.04" }))
      .toEqual({ ok: true, montoFactura: 0.02, liquida: true, usdSaldo: 0.04 });
  });
});
