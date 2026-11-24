import { describe, expect, it } from "vitest";
import { resumenMonetarioPantalla as resumen } from "../resumen-monetario-pantalla";

describe("equivalente USD separado del importe nativo", () => {
  it("USD 20 + CNY 100 a tasa 10 = USD 30, con grupos originales", () => {
    const r=resumen([{amount:"20",currency:"USD"},{amount:"100",currency:"CNY",rate:"10"}]);
    expect(r.totalUsd).toBe(30);
    expect(r.grupos.map(g=>[g.moneda,g.totalNativo])).toEqual([["USD",20],["CNY",100]]);
  });
  it("convierte antes de sumar y agrupa RMB/CNY según fx", () => {
    const r=resumen([{amount:100,currency:"CNY",rate:10},{amount:500,currency:"RMB",rate:20}]);
    expect(r.totalUsd).toBe(35);
    expect(r.grupos).toHaveLength(1);
    expect(r.grupos[0]).toMatchObject({moneda:"CNY",totalNativo:600,documentos:2});
  });
  it("conserva centavos exactos y redondeo del conversor", () => {
    expect(resumen([{amount:15.66,currency:"CNY",rate:7.2},{amount:0.1,currency:"USD"},{amount:0.2,currency:"USD"}]).totalUsd).toBe(2.48);
    expect(resumen([{amount:-15.66,currency:"CNY",rate:7.2}]).totalUsd).toBe(-2.18);
  });
  it("USDT 1:1, VES con tasa, cero y sin filas", () => {
    expect(resumen([{amount:20,currency:"USDT"},{amount:365,currency:"VES",rate:36.5}]).totalUsd).toBe(30);
    expect(resumen([])).toMatchObject({totalUsd:0,parcialUsd:null,documentos:0,grupos:[]});
    expect(resumen([{amount:0,currency:"USD"}])).toMatchObject({totalUsd:0,parcialUsd:0,convertidos:1});
  });
  it("distingue falta parcial/total de tasa y de importe", () => {
    const r=resumen([{amount:20,currency:"USD"},{amount:100,currency:"CNY",rate:null}]);
    expect(r).toMatchObject({totalUsd:null,parcialUsd:20,convertidos:1,faltantes:1});
    expect(r.grupos[1]).toMatchObject({totalNativo:100,sinTasa:1});
    expect(resumen([{amount:100,currency:"CNY"}])).toMatchObject({totalUsd:null,parcialUsd:null,convertidos:0});
    for(const amount of [null,undefined,"",NaN,Infinity,-Infinity]) expect(resumen([{amount,currency:"USD"}])).toMatchObject({totalUsd:null,parcialUsd:null});
  });
  it("señala moneda/rango rechazados sin inventar un grupo en cero", () => {
    const r=resumen([{amount:1e12,currency:"USD"},{amount:20,currency:"ZZZ"}]);
    expect(r.totalUsd).toBeNull();
    expect(r.parcialUsd).toBeNull();
    expect(r.grupos[0]).toMatchObject({totalNativo:null,fueraDeRango:1});
    expect(r.grupos[1]).toMatchObject({monedaNoAdmitida:1,totalNativo:20});
  });
});
