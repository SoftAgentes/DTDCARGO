import { describe, expect, it } from "vitest";
import { formatCostUsd, formatTokens, formatLatency, budgetUsagePct } from "../agent-types";
import { fmtMoney, convertUsd } from "../costing/types";
describe("0687 adaptadores de lectura",()=>{
 it.each([[null,"—"],[undefined,"—"],[0,"$0,00"],[0.00001,"<$0,01"],[0.009999,"<$0,01"],[0.01,"$0,01"],[0.01005,"$0,0101"],[123456789.12345,"$123.456.789,1235"]])("costo agente %s",(n,expected)=>expect(formatCostUsd(n as number|null|undefined)).toBe(expected));
 it.each([[null,"—"],[0,"0"],[999,"999"],[999.5,"999,5"],[1000,"1,0K"],[1250,"1,3K"],[999999,"1.000,0K"],[1000000,"1,00M"],[1250000,"1,25M"],[1234567890,"1.234,57M"]])("tokens %s conserva umbral/escala",(n,expected)=>expect(formatTokens(n as number|null)).toBe(expected));
 it.each([[null,"—"],[0,"0ms"],[999.5,"999,5ms"],[1000,"1,0s"],[1050,"1,1s"],[59999,"60,0s"],[60000,"1m 0s"],[60001,"1m 0s"],[60000000,"1.000m 0s"]])("latencia %s conserva escala",(n,expected)=>expect(formatLatency(n as number|null)).toBe(expected));
 it.each([[0,"$0"],[999.5,"$1.000"],[-999.5,"$-1.000"],[123456789.5,"$123.456.790"]])("Costing unidades %s",(n,expected)=>expect(fmtMoney(n as number,"USD",36.45)).toBe(expected));
 it("Costing solo localiza conversión ya existente, signos y cero",()=>{
  expect(convertUsd(1000,"VES",36.45)).toBe(36450);expect(fmtMoney(1000,"VES",36.45)).toBe("Bs.36.450");expect(fmtMoney(-1000,"VES",36.45)).toBe("Bs.-36.450");expect(fmtMoney(NaN,"VES",36.45)).toBe("Bs.0");
  expect(budgetUsagePct(1.25,0)).toBe(0);expect(budgetUsagePct(2,1)).toBe(100);
 });
});

it("conserva redondeo binario previo de escalas y contrato legado fuera de dominio",()=>{
 for(const n of [1000,1050,1250,999999,1000000,1005000,1234567890]) {
  const div=n<1000000?1000:1000000;const decimals=n<1000000?1:2;const old=(n/div).toFixed(decimals);const actual=formatTokens(n).slice(0,-1).replaceAll(".","").replace(",",".");expect(actual).toBe(old);
 }
 // No se introduce una regla nueva de validaci?n: negativos de tokens/latencia conservan su signo.
 expect(formatTokens(-1)).toBe("-1");expect(formatLatency(-1)).toBe("-1ms");expect(formatCostUsd(-1)).toBe("<$0,01");
});
