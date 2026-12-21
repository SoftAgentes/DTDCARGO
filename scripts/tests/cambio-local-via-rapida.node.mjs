import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { tmpdir } from "node:os";
import { clasificarArbolLocal } from "../cambio-local.mjs";
import { planificarValidacionFocal } from "../validacion-focal.mjs";

function sandbox(t) {
  const dir = mkdtempSync(path.join(tmpdir(), "dtd-cambio-local-"));
  t.after(() => {
    assert.ok(path.resolve(dir).startsWith(path.resolve(tmpdir()) + path.sep));
    rmSync(dir, { recursive: true, force: true });
  });
  const init = spawnSync("git", ["init", "-b", "main"], { cwd: dir, encoding: "utf8" });
  assert.equal(init.status, 0, init.stderr);
  return dir;
}

function escribir(dir, ruta, contenido) {
  const abs = path.join(dir, ruta);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, contenido);
}

test("clasifica cambios triviales como vía rápida y los sensibles como revisión", (t) => {
  const dir = sandbox(t);
  escribir(dir, "components/Footer.tsx", "export function Footer() { return <footer>Hola</footer>; }\n");
  assert.equal(clasificarArbolLocal(dir).carril, "rapido");
  escribir(dir, "docs/nota.md", "# Nota\n");
  assert.equal(clasificarArbolLocal(dir).carril, "rapido");
  escribir(dir, "app/globals.css", ".x { color: red; }\n");
  assert.equal(clasificarArbolLocal(dir).carril, "rapido");

  // Pantalla que toca datos o sesión: revisión (fail-closed).
  escribir(dir, "components/Footer.tsx", 'export function Footer() { fetch("/api/x"); return null; }\n');
  assert.equal(clasificarArbolLocal(dir).carril, "revision");

  // Ruta fija sensible, lógica sin clasificar y gobernanza: revisión.
  const copia = sandbox(t);
  escribir(copia, "app/api/contacto/route.ts", "export async function POST() { return new Response('ok'); }\n");
  assert.equal(clasificarArbolLocal(copia).carril, "revision");
  const logica = sandbox(t);
  escribir(logica, "lib/studio/algo.ts", "export const algo = 1;\n");
  assert.equal(clasificarArbolLocal(logica).carril, "revision");
  const gobernanza = sandbox(t);
  escribir(gobernanza, "AGENTS.md", "# reglas\n");
  assert.equal(clasificarArbolLocal(gobernanza).carril, "revision");
});

test("un cambio sobre un archivo ya commiteado se compara contra HEAD", (t) => {
  const dir = sandbox(t);
  escribir(dir, "docs/nota.md", "# Nota\n");
  spawnSync("git", ["add", "docs/nota.md"], { cwd: dir });
  spawnSync("git", ["-c", "user.name=Prueba", "-c", "user.email=prueba@example.invalid", "commit", "-m", "inicial"], { cwd: dir });
  assert.deepEqual(clasificarArbolLocal(dir).rutas, []);
  escribir(dir, "docs/nota.md", "# Nota editada\n");
  const cambio = clasificarArbolLocal(dir);
  assert.equal(cambio.carril, "rapido");
  // Si la pantalla commiteada original ya tenía una marca sensible, editar solo el estilo no la lava.
  escribir(dir, "components/Footer.tsx", 'export function Footer() { return <footer>Hola</footer>; }\n');
  spawnSync("git", ["add", "components/Footer.tsx"], { cwd: dir });
  spawnSync("git", ["-c", "user.name=Prueba", "-c", "user.email=prueba@example.invalid", "commit", "-m", "footer"], { cwd: dir });
  escribir(dir, "components/Footer.tsx", 'export function Footer() { return <footer>Adiós</footer>; }\n');
  assert.equal(clasificarArbolLocal(dir).carril, "rapido");
  escribir(dir, "docs/nota.md", "fetch('/x')\n");
  escribir(dir, "components/Footer.tsx", 'export function Footer() { fetch("/api/x"); return <footer>Adiós</footer>; }\n');
  assert.equal(clasificarArbolLocal(dir).carril, "revision");
});

test("el plan focal no incluye verify, build, e2e ni SQL completos", (t) => {
  const dir = sandbox(t);
  escribir(dir, "components/Foo.tsx", "export function Foo() { return <p>Hola</p>; }\n");
  escribir(dir, "components/__tests__/Foo.test.tsx", 'import { Foo } from "@/components/Foo";\nexport const x = Foo;\n');
  escribir(dir, "docs/specs/0001-algo/spec.md", "---\n---\n");
  escribir(dir, "app/globals.css", ".x {}\n");
  escribir(dir, "public/aviso.txt", "hola\n");
  const add = spawnSync("git", ["add", "."], { cwd: dir, encoding: "utf8" });
  assert.equal(add.status, 0, add.stderr);

  const componente = planificarValidacionFocal(["components/Foo.tsx"], { root: dir });
  assert.deepEqual(Object.keys(componente).sort(), ["docs", "lint", "typecheck", "vitest"]);
  assert.deepEqual(componente.lint, ["components/Foo.tsx"]);
  assert.equal(componente.typecheck, true);
  assert.equal(componente.docs, false);
  assert.deepEqual(componente.vitest, ["components/__tests__/Foo.test.tsx"]);

  const spec = planificarValidacionFocal(["docs/specs/0001-algo/spec.md"], { root: dir });
  assert.equal(spec.docs, true);
  assert.equal(spec.typecheck, false);
  assert.deepEqual(spec.vitest, []);

  const estilos = planificarValidacionFocal(["app/globals.css", "public/aviso.txt"], { root: dir });
  assert.deepEqual(estilos.lint, []);
  assert.equal(estilos.typecheck, false);
  assert.equal(estilos.docs, false);
  assert.deepEqual(estilos.vitest, []);
});
