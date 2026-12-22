import test from "node:test";
import assert from "node:assert/strict";
import { esPruebaVitest, seleccionarEntre } from "../ci-pruebas-relacionadas.mjs";

const ARCHIVOS = [
  "components/__tests__/Footer.test.tsx",
  "components/__tests__/Header.test.tsx",
  "lib/shared/fx.test.ts",
  "scripts/__tests__/otro.test.mjs",
  "e2e/factura.spec.ts",
  "scripts/tests/carril.node.mjs",
  "scripts/__tests__/helpers.ts",
];

function fixture() {
  const contenidos = {
    "components/__tests__/Footer.test.tsx": 'import { Footer } from "@/components/Footer";\n',
    "components/__tests__/Header.test.tsx": 'import { Header } from "../Header";\n',
    "lib/shared/fx.test.ts": 'import { usdOrNull } from "@/lib/shared/fx";\n',
    "scripts/__tests__/otro.test.mjs": "import { algo } from '../verify.mjs';\n",
    "e2e/factura.spec.ts": 'import { Footer } from "@/components/Footer";\n',
    "scripts/tests/carril.node.mjs": "import { clasificar } from '../carril.mjs';\n",
    "scripts/__tests__/helpers.ts": "export const x = 1;\n",
  };
  return {
    archivos: ARCHIVOS,
    leer: (ruta) => contenidos[ruta] ?? "",
    existe: (ruta) => Object.hasOwn(contenidos, ruta),
  };
}

test("un test cambiado se ejecuta a sí mismo y excluye e2e y harness .node.mjs", () => {
  const f = fixture();
  assert.deepEqual(
    seleccionarEntre({ cambiadas: ["components/__tests__/Footer.test.tsx"], ...f }),
    ["components/__tests__/Footer.test.tsx"],
  );
  assert.deepEqual(seleccionarEntre({ cambiadas: ["e2e/factura.spec.ts"], ...f }), []);
  assert.deepEqual(seleccionarEntre({ cambiadas: ["scripts/tests/carril.node.mjs"], ...f }), []);
  assert.equal(esPruebaVitest("e2e/factura.spec.ts"), false);
  assert.equal(esPruebaVitest("scripts/tests/carril.node.mjs"), false);
  assert.equal(esPruebaVitest("scripts/__tests__/x.test.mjs"), true);
});

test("un test nuevo aún fuera de git ls-files se selecciona si existe", () => {
  const f = fixture();
  const nuevo = "components/__tests__/Nuevo.test.tsx";
  assert.deepEqual(
    seleccionarEntre({
      cambiadas: [nuevo],
      archivos: f.archivos,
      leer: () => "",
      existe: (ruta) => ruta === nuevo,
    }),
    [nuevo],
  );
});

test("un componente o módulo cambiado arrastra las pruebas que lo importan o mencionan", () => {
  const f = fixture();
  assert.deepEqual(
    seleccionarEntre({ cambiadas: ["components/Footer.tsx"], ...f }),
    ["components/__tests__/Footer.test.tsx"],
  );
  assert.deepEqual(
    seleccionarEntre({ cambiadas: ["components/Header.tsx"], ...f }),
    ["components/__tests__/Header.test.tsx"],
  );
  assert.deepEqual(
    seleccionarEntre({ cambiadas: ["lib/shared/fx.ts"], ...f }),
    ["lib/shared/fx.test.ts"],
  );
});

test("un ayudante dentro de __tests__ arrastra las pruebas de su carpeta", () => {
  const f = fixture();
  assert.deepEqual(
    seleccionarEntre({ cambiadas: ["components/__tests__/helpers.ts"], ...f }),
    ["components/__tests__/Footer.test.tsx", "components/__tests__/Header.test.tsx"],
  );
});

test("docs, textos, estilos y recursos no arrastran pruebas", () => {
  const f = fixture();
  for (const ruta of ["docs/a.md", "public/aviso.txt", "app/globals.css", "public/logo.svg"]) {
    assert.deepEqual(seleccionarEntre({ cambiadas: [ruta], ...f }), [], ruta);
  }
});

test("no repite rutas y ordena el resultado", () => {
  const f = fixture();
  assert.deepEqual(
    seleccionarEntre({
      cambiadas: ["components/Footer.tsx", "components/__tests__/Footer.test.tsx", "components/Footer.tsx"],
      ...f,
    }),
    ["components/__tests__/Footer.test.tsx"],
  );
});
