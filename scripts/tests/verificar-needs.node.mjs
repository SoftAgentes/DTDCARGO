import test from "node:test";
import assert from "node:assert/strict";
import { evaluarNeeds, main } from "../verificar-needs.mjs";

const base = (modo, construir) => ({
  clasificar: { result: "success", outputs: { modo, construir: String(construir) } },
  calidad_base: { result: "success", outputs: {} },
  harness: { result: "success", outputs: {} },
});

test("modo completo exige unitarios success y relacionadas skipped", () => {
  const ok = evaluarNeeds({ ...base("completo", true), unitarios: { result: "success" }, relacionadas: { result: "skipped" } });
  assert.equal(ok.ok, true);
  for (const malo of [
    { unitarios: { result: "failure" }, relacionadas: { result: "skipped" } },
    { unitarios: { result: "cancelled" }, relacionadas: { result: "skipped" } },
    { unitarios: { result: "skipped" }, relacionadas: { result: "skipped" } },
    { unitarios: { result: "success" }, relacionadas: { result: "success" } },
    { unitarios: { result: "success" }, relacionadas: { result: "failure" } },
  ]) {
    assert.equal(evaluarNeeds({ ...base("completo", true), ...malo }).ok, false, JSON.stringify(malo));
  }
});

test("modo rápido exige relacionadas success y unidadarios skipped", () => {
  for (const construir of [false, true]) {
    const ok = evaluarNeeds({ ...base("rapido", construir), unitarios: { result: "skipped" }, relacionadas: { result: "success" } });
    assert.equal(ok.ok, true);
  }
  for (const malo of [
    { unitarios: { result: "success" }, relacionadas: { result: "success" } },
    { unitarios: { result: "failure" }, relacionadas: { result: "success" } },
    { unitarios: { result: "skipped" }, relacionadas: { result: "failure" } },
    { unitarios: { result: "skipped" }, relacionadas: { result: "skipped" } },
  ]) {
    assert.equal(evaluarNeeds({ ...base("rapido", false), ...malo }).ok, false, JSON.stringify(malo));
  }
});

test("un job obligatorio caído, modo inválido o construir incoherente falla cerrado", () => {
  const bueno = { ...base("rapido", false), unitarios: { result: "skipped" }, relacionadas: { result: "success" } };
  assert.equal(evaluarNeeds(bueno).ok, true);
  for (const job of ["clasificar", "calidad_base", "harness"]) {
    const mutado = structuredClone(bueno);
    mutado[job].result = "failure";
    assert.equal(evaluarNeeds(mutado).ok, false, job);
    const cancelado = structuredClone(bueno);
    cancelado[job].result = "cancelled";
    assert.equal(evaluarNeeds(cancelado).ok, false, job);
    const saltado = structuredClone(bueno);
    saltado[job].result = "skipped";
    assert.equal(evaluarNeeds(saltado).ok, false, job);
  }
  for (const modo of ["", "raro", undefined]) {
    const mutado = structuredClone(bueno);
    mutado.clasificar.outputs.modo = modo;
    assert.equal(evaluarNeeds(mutado).ok, false, String(modo));
  }
  for (const construir of ["", "si", undefined]) {
    const mutado = structuredClone(bueno);
    mutado.clasificar.outputs.construir = construir;
    assert.equal(evaluarNeeds(mutado).ok, false, String(construir));
  }
  const completoSinBuild = structuredClone(bueno);
  completoSinBuild.clasificar.outputs = { modo: "completo", construir: "false" };
  completoSinBuild.unitarios = { result: "success" };
  completoSinBuild.relacionadas = { result: "skipped" };
  assert.equal(evaluarNeeds(completoSinBuild).ok, false);
  assert.equal(evaluarNeeds(null).ok, false);
  assert.equal(evaluarNeeds([]).ok, false);
});

test("el CLI lee NEEDS_JSON y sale 0 solo si todo cuadra", () => {
  const bueno = JSON.stringify({ ...base("rapido", false), unitarios: { result: "skipped" }, relacionadas: { result: "success" } });
  let salida = "";
  assert.equal(main({ NEEDS_JSON: bueno }, { out: (s) => { salida += s; }, err: () => {} }), 0);
  assert.match(salida, /OK \(modo rapido\)/);
  let errores = "";
  assert.notEqual(main({ NEEDS_JSON: "{" }, { out: () => {}, err: (s) => { errores += s; } }), 0);
  assert.match(errores, /NEEDS_JSON ilegible/);
  errores = "";
  const malo = JSON.stringify({ ...base("completo", true), unitarios: { result: "failure" }, relacionadas: { result: "skipped" } });
  assert.notEqual(main({ NEEDS_JSON: malo }, { out: () => {}, err: (s) => { errores += s; } }), 0);
  assert.match(errores, /unitarios: resultado «failure»/);
});
