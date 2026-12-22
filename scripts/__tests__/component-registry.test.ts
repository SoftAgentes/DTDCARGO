import { describe, expect, it } from "vitest";
// @ts-expect-error El generador es ESM ejecutable (.mjs); Vitest valida su API runtime.
import { buildRegistry, loadSourceRecords, validateSourceRecords } from "../build-component-registry.mjs";

type SourceRecord = {
  file: string;
  record: {
    id: string;
    status: string;
    consumers: Array<{ path: string }>;
    policyRefs: Array<{ code: string }>;
    implementation: { path: string };
    replacement: { componentId: string };
    accessibility: Record<string, unknown> & { evidence: string[] };
  };
};

describe("CMP-01 component registry", () => {
  it("valida las fuentes reales y representa A11Y-01", async () => {
    const sources = (await loadSourceRecords()) as SourceRecord[];
    // La lista va fijada a propósito: agregar un componente al registro CMP-01
    // tiene que ser una decisión deliberada, no algo que se cuele. `action-menu`
    // entra con SDD-0263 en estado `proposed` (sin consumidores todavía).
    // `aviso` entra con SDD-0628 en estado `proposed` (consumidor: ErrorAlert).
    // `date-field` entra con SDD-0660 en estado `proposed` (consumidores:
    // Conversaciones y Nómina). `encabezado-pagina` entra con SDD-0688 fase 2 en
    // estado `proposed` (consumidores: calendario, tracking y dashboard).
    // `campo`, `copiar-codigo`, `ficha`, `migas` y `pila` entran con SDD-0688
    // (corte 9, piezas compartidas) en estado `proposed` y sin consumidores: su
    // alta no implica promoción ni adopción en pantallas.
    // `acciones-rapidas-menu` entra con SDD-0735 en `proposed` con consumidores
    // (topbar y dashboard) y evidencia manual de lector/contraste pendiente.
    expect(sources).toHaveLength(14);
    expect(sources.map(({ record }) => record.id)).toEqual([
      "acciones-rapidas-menu",
      "action-menu",
      "aviso",
      "campo",
      "confirm-dialog",
      "copiar-codigo",
      "date-field",
      "encabezado-pagina",
      "ficha",
      "llm-mode-toggle",
      "migas",
      "numeric-input",
      "pila",
      "segmented-control",
    ]);
    for (const id of ["campo", "copiar-codigo", "ficha", "migas", "pila"]) {
      expect(sources.find(({ record }) => record.id === id)?.record).toMatchObject({
        status: "proposed",
        consumers: [],
      });
    }
    expect(
      sources
        .find(({ record }) => record.id === "confirm-dialog")
        ?.record.policyRefs.some(({ code }) => code === "A11Y-01"),
    ).toBe(true);
    expect(
      sources
        .find(({ record }) => record.id === "numeric-input")
        ?.record.policyRefs.some(({ code }) => code === "A11Y-01"),
    ).toBe(true);
    await expect(validateSourceRecords(sources)).resolves.toEqual([]);
  });

  it("rechaza una ruta de implementación inexistente", async () => {
    const sources = (await loadSourceRecords()) as SourceRecord[];
    const invalid = structuredClone(sources);
    invalid[0].record.implementation.path = "app/studio/_components/ui/Missing.tsx";
    const errors = await validateSourceRecords(invalid);
    expect(errors.join("\n")).toContain("ruta inexistente");
  });

  it("genera el mismo agregado con la misma fuente y commit", async () => {
    const sources = (await loadSourceRecords()) as SourceRecord[];
    expect(buildRegistry(sources, "fixture-commit")).toEqual(
      buildRegistry(sources, "fixture-commit"),
    );
  });

  it("rechaza un deprecated sin reemplazo canónico registrado", async () => {
    const sources = (await loadSourceRecords()) as SourceRecord[];
    const invalid = structuredClone(sources);
    const deprecated = invalid.find(
      ({ record }) => record.id === "llm-mode-toggle",
    );
    if (!deprecated) throw new Error("fixture llm-mode-toggle ausente");
    deprecated.record.replacement.componentId = "missing-component";
    const errors = await validateSourceRecords(invalid);
    expect(errors.join("\n")).toContain(
      "replacement.componentId no existe en el registro",
    );
  });

  it("admite evidencia pendiente en proposed y la exige completa en canonical", async () => {
    const sources = (await loadSourceRecords()) as SourceRecord[];
    const propuesto = structuredClone(sources);
    const componente = propuesto.find(({ record }) => record.id === "acciones-rapidas-menu");
    if (!componente) throw new Error("fixture acciones-rapidas-menu ausente");
    expect(componente.record.status).toBe("proposed");
    expect(componente.record.accessibility.screenReader).toBe("pending");
    expect(componente.record.accessibility.contrast).toBe("pending");
    await expect(validateSourceRecords(propuesto)).resolves.toEqual([]);

    const canonico = structuredClone(propuesto);
    const mismo = canonico.find(({ record }) => record.id === "acciones-rapidas-menu");
    if (!mismo) throw new Error("fixture acciones-rapidas-menu ausente");
    mismo.record.status = "canonical";
    const errores = await validateSourceRecords(canonico);
    expect(errores.join("\n")).toContain("canonical requiere evidencia accesible completa");
  });
});
