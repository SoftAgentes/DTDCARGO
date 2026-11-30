/**
 * Contrato SDD-0688 · esqueleto de carga, v2: el esqueleto no cambia ningún
 * código HTTP del Studio.
 *
 * En Next 16 un `redirect()`/`notFound()` solo da 307/404 si ocurre en el
 * armazón inicial, fuera de todo `Suspense`; dentro de uno sale 200 y redirige
 * el cliente. Un `loading.tsx` mete en `Suspense` la página de su segmento y
 * todos los segmentos de abajo. Por eso:
 *
 * 1. El layout del Studio monta `PresentacionCarga` alrededor de `children`
 *    (sin ese ámbito el esqueleto queda oculto), y ni el layout ni ningún
 *    componente que envuelva `children` usa `Suspense`.
 * 2. Cada `loading.tsx` bajo `app/studio/(app)` está declarado aquí (techo), y
 *    ninguna página, layout hijo, `default` o `template` por debajo de él llama
 *    a `redirect`, `permanentRedirect`, `notFound`, `forbidden` o
 *    `unauthorized`, ni directamente, ni por un componente de `app/` que
 *    renderice, ni por un helper de puerta de `lib/` (`HELPERS_DE_PUERTA`).
 * 3. La lista de helpers está completa: todo archivo de `lib/` que puede lanzar
 *    esas funciones figura en ella.
 * 4. Un `loading.tsx` solo importa `OperacionCargando`: no lee sesión,
 *    permisos ni datos; pinta «Cargando contenido…» oculto hasta que el ámbito
 *    lo presenta.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it } from "vitest";

import Dashboard from "../dashboard/loading";
import TrackingNuevo from "../tracking/nuevo/loading";
import {
  HELPERS_DE_PUERTA,
  archivosDeLibConPuerta,
  envoltoriosDeChildren,
  fuenteDelComponente,
  loadingsBajo,
  motivoDePuerta,
  rutasBajoElLoading,
  suspenseAlrededorDeChildren,
} from "./esqueleto-carga-analisis";

const RAIZ = process.cwd();
const STUDIO_APP = join(RAIZ, "app", "studio", "(app)");
const LAYOUT_ABS = join(STUDIO_APP, "layout.tsx");
const leer = (rel: string) => readFileSync(join(STUDIO_APP, rel), "utf8");

/**
 * Los únicos `loading.tsx` del Studio. Los demás segmentos de la operación
 * diaria quedan sin esqueleto porque algo debajo redirige o da 404 (spec 0688,
 * «Esqueleto de carga, v2»).
 */
const LOADINGS: Record<string, { Loading: ComponentType; forma: string }> = {
  "dashboard/loading.tsx": { Loading: Dashboard, forma: "dashboard" },
  "tracking/nuevo/loading.tsx": { Loading: TrackingNuevo, forma: "form" },
};

const texto = (html: string) => html.replace(/<[^>]+>/g, "");

describe("SDD-0688 · esqueleto de carga v2 · layout del Studio", () => {
  const layout = leer("layout.tsx");
  const fuenteDe = (nombre: string) => fuenteDelComponente(RAIZ, LAYOUT_ABS, layout, nombre);

  it("monta PresentacionCarga alrededor de children dentro de .studio-content", () => {
    const pilas = envoltoriosDeChildren(layout);
    expect(pilas).toHaveLength(1);
    expect(pilas[0].length).toBeGreaterThan(0);
    expect(pilas[0]).toContain("PresentacionCarga");
    expect(pilas[0].slice(-2)).toEqual(["div", "PresentacionCarga"]);
    expect(layout).toMatch(/className="studio-content"[\s\S]*<PresentacionCarga>\s*\{children\}\s*<\/PresentacionCarga>/);
  });

  it("ningún envoltorio de children usa Suspense (ni el layout ni sus componentes)", () => {
    expect(suspenseAlrededorDeChildren(layout, fuenteDe)).toBeNull();
    expect(fuenteDe("PresentacionCarga")).not.toBeNull();
  });

  it("mutante: <Suspense> directo alrededor de children cae", () => {
    const mutante = layout.replace(
      /<PresentacionCarga>\s*\{children\}\s*<\/PresentacionCarga>/,
      "<PresentacionCarga><Suspense fallback={null}>{children}</Suspense></PresentacionCarga>",
    );
    expect(mutante).not.toBe(layout);
    expect(suspenseAlrededorDeChildren(mutante, fuenteDe)).toMatch(/Suspense/);
  });

  it("mutante: PresentacionCarga con un Suspense dentro cae", () => {
    const real = fuenteDe("PresentacionCarga") ?? "";
    const conSuspense = `${real}\nfunction X({ children }) { return <Suspense fallback={null}>{children}</Suspense>; }`;
    const fuenteMutante = (nombre: string) => (nombre === "PresentacionCarga" ? conSuspense : fuenteDe(nombre));
    expect(suspenseAlrededorDeChildren(layout, fuenteMutante)).toMatch(/PresentacionCarga.*Suspense/);
  });

  it("mutante: un layout sin {children} no pasa en silencio", () => {
    const mutante = layout.replace(/\{children\}/g, "{null}");
    expect(suspenseAlrededorDeChildren(mutante, fuenteDe)).not.toBeNull();
  });

  it("conserva el marco: GuiaStudio, DeniedToast y AparienciaUsuario siguen montados", () => {
    expect(layout).toContain("<GuiaStudio ");
    expect(layout).toContain("<DeniedToast />");
    expect(layout).toContain("<AparienciaUsuario ");
  });
});

describe("SDD-0688 · esqueleto de carga v2 · ningún loading.tsx tapa un redirect o un 404", () => {
  const enDisco = loadingsBajo(STUDIO_APP);

  it("los loading.tsx en disco son exactamente los declarados (y hay alguno)", () => {
    expect(enDisco.length).toBeGreaterThan(0);
    expect(enDisco).toEqual(Object.keys(LOADINGS).sort());
  });

  for (const rel of enDisco) {
    it(`${rel}: nada por debajo llama a redirect, notFound o forbidden`, () => {
      const rutas = rutasBajoElLoading(join(STUDIO_APP, rel));
      // La lista recorrida no puede estar vacía: al menos la página del segmento.
      expect(rutas.length, rel).toBeGreaterThan(0);
      const motivos = rutas.map((r) => motivoDePuerta(RAIZ, r)).filter(Boolean);
      expect(motivos, rel).toEqual([]);
    });
  }

  it("la lista de helpers de puerta está completa y cada helper sigue existiendo", () => {
    const enLib = archivosDeLibConPuerta(RAIZ);
    expect(enLib.length).toBeGreaterThan(0);
    for (const modulo of enLib) expect(Object.keys(HELPERS_DE_PUERTA), modulo).toContain(modulo);
    for (const [modulo, helpers] of Object.entries(HELPERS_DE_PUERTA)) {
      const fuente = readFileSync(join(RAIZ, `${modulo.slice(2)}.ts`), "utf8");
      for (const h of helpers ?? []) expect(fuente, `${modulo} · ${h}`).toMatch(new RegExp(`export\\s+(async\\s+)?function\\s+${h}\\b`));
    }
  });

  it("la guía del rastreo encuentra las puertas reales que dejaron fuera a la v1", () => {
    // Si estas dejaran de detectarse, el análisis se habría quedado ciego.
    expect(motivoDePuerta(RAIZ, join(STUDIO_APP, "tracking", "[id]", "page.tsx"))).toMatch(/notFound/);
    expect(motivoDePuerta(RAIZ, join(STUDIO_APP, "clientes", "[markbox]", "page.tsx"))).toMatch(/ClientDetailContent.*(redirect|notFound)/);
    expect(motivoDePuerta(RAIZ, join(STUDIO_APP, "cn", "page.tsx"))).toMatch(/requireModuleView/);
  });
});

describe("SDD-0688 · esqueleto de carga v2 · mutantes del rastreo", () => {
  const raiz = mkdtempSync(join(tmpdir(), "esqueleto-carga-"));
  afterAll(() => rmSync(raiz, { recursive: true, force: true }));
  let n = 0;
  /** Arma un árbol ficticio `app/m<n>/...` y devuelve los motivos bajo su loading.tsx. */
  function motivos(archivos: Record<string, string>): string[] {
    const base = join(raiz, "app", `m${++n}`);
    for (const [rel, fuente] of Object.entries({ "loading.tsx": "export default function L() { return null; }", ...archivos })) {
      const p = join(base, rel);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, fuente);
    }
    const rutas = rutasBajoElLoading(join(base, "loading.tsx"));
    expect(rutas.length).toBeGreaterThan(0);
    return rutas.map((r) => motivoDePuerta(raiz, r)).filter((m): m is string => m !== null);
  }

  it("una página sin puertas pasa", () => {
    expect(motivos({ "page.tsx": "export default function P() { return <p>Hola</p>; }" })).toEqual([]);
  });

  it("una página con notFound( se detecta", () => {
    expect(motivos({ "page.tsx": 'import { notFound } from "next/navigation";\nexport default function P() { notFound(); }' })).toHaveLength(1);
  });

  it("una página hija dinámica con redirect( se detecta", () => {
    expect(motivos({
      "page.tsx": "export default function P() { return null; }",
      "[id]/page.tsx": 'import { redirect } from "next/navigation";\nexport default function P() { redirect("/x"); }',
    })).toHaveLength(1);
  });

  it("un slot paralelo y un layout hijo con forbidden( se detectan", () => {
    expect(motivos({
      "page.tsx": "export default function P() { return null; }",
      "@panel/default.tsx": 'import { forbidden } from "next/navigation";\nexport default function D() { forbidden(); }',
      "hijo/layout.tsx": 'import { permanentRedirect } from "next/navigation";\nexport default function L() { permanentRedirect("/y"); }',
    })).toHaveLength(2);
  });

  it("el layout del mismo segmento queda fuera del límite y no cuenta", () => {
    expect(motivos({
      "layout.tsx": 'import { redirect } from "next/navigation";\nexport default function L({ children }) { redirect("/x"); return children; }',
      "page.tsx": "export default function P() { return null; }",
    })).toEqual([]);
  });

  it("un helper de puerta conocido (requireModuleView) se detecta", () => {
    expect(motivos({
      "page.tsx": 'import { requireModuleView } from "@/lib/studio/rbac-guard";\nexport default async function P() { await requireModuleView("x"); return null; }',
    })[0]).toMatch(/requireModuleView/);
  });

  it("un componente de app/ que redirige al renderizar se detecta por el import", () => {
    expect(motivos({
      "page.tsx": 'import { Ficha } from "./_components/Ficha";\nexport default function P() { return Ficha(); }',
      "_components/Ficha.tsx": 'import { notFound } from "next/navigation";\nexport function Ficha() { notFound(); }',
    })[0]).toMatch(/Ficha\.tsx llama a notFound/);
  });

  it("las acciones de servidor no cuentan: su redirect responde a la acción, no al render", () => {
    expect(motivos({
      "page.tsx": 'import { guardar } from "./actions";\nexport default function P() { return <form action={guardar} />; }',
      "actions.ts": '"use server";\nimport { redirect } from "next/navigation";\nexport async function guardar() { redirect("/x"); }',
    })).toEqual([]);
  });

  it("un redirect( solo en un comentario no cuenta", () => {
    expect(motivos({ "page.tsx": "// antes: redirect(\"/x\")\n/* notFound() */\nexport default function P() { return null; }" })).toEqual([]);
  });
});

describe("SDD-0688 · esqueleto de carga v2 · cada loading.tsx", () => {
  for (const [rel, { Loading, forma }] of Object.entries(LOADINGS)) {
    it(`${rel} solo importa OperacionCargando`, () => {
      const imports = [...leer(rel).matchAll(/^\s*import\b[^;]*?from\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
      expect(imports).toEqual(["@/app/studio/(app)/_components/OperacionCargando"]);
    });

    it(`${rel} pinta «${forma}» oculto y sin datos`, () => {
      const html = renderToStaticMarkup(<Loading />);
      expect(html).toContain(`data-loading-mounted="${forma}"`);
      expect(html).toContain(`data-loading-shape="${forma}"`);
      // Oculto hasta que PresentacionCarga lo presenta.
      expect(html).toMatch(/style="visibility:\s*hidden/);
      expect(texto(html)).toBe("Cargando contenido…");
    });
  }
});
