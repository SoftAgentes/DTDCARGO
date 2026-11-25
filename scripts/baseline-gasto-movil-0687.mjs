import fs from "node:fs";
import { execFileSync } from "node:child_process";
import ts from "typescript";

const modulo = source => `data:text/javascript;base64,${Buffer.from(ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 })).toString("base64")}`;
const cifras = modulo(fs.readFileSync("lib/shared/cifras.ts", "utf8"));
const entrada = await import(modulo(fs.readFileSync("app/m/erp/entrada-gasto.ts", "utf8").replace('"@/lib/shared/cifras"', JSON.stringify(cifras))));
const previo = execFileSync("git", ["show", "60d2a7a14:app/m/erp/_components/MobileErpClient.tsx"], { encoding: "utf8" });
if ((previo.match(/Number\(amount\) > 0/g) ?? []).length !== 2) throw new Error("Cambió el baseline");
const rows = ["12.50", "12,50", "36.500", "36,500", "1.234,50", "1,234.50", "", "0", "-12,5", "+12,50", "1e2", "0,01", "0,00000001", "1,123456789"].map(raw => {
  const form = new FormData(); form.set("amount", raw); form.set("fx_rate", raw); form.set("currency", "VES");
  const result = entrada.extraerNumerosGasto(form);
  return { raw, antes: { guarda: Number(raw) > 0, amount: Number(raw), fx_rate: Number(raw) }, despues: result, dinero: entrada.leerNumeroGasto(raw,"amount"), tasa: entrada.leerNumeroGasto(raw,"fx_rate") };
});
const output = { base: "60d2a7a14925731f7df15b242b6d98fda4b8ceb1", actual: execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(), scope: "Baseline ligero en memoria; no DOM, teclado, validator ni servicios", rows };
console.log(JSON.stringify(output, (_key,value) => typeof value === "number" && !Number.isFinite(value) ? String(value) : value, 2));
if (!entrada.gastoNumerosValidos("12,50","VES","36,50")) throw new Error("Coma no aceptada");
if (entrada.gastoNumerosValidos("1.234,50","VES","36,50")) throw new Error("Agrupación aceptada");
