/**
 * SDD-0743 · Embarques: el detalle por cliente se desplaza en su propia
 * región accesible y los enlaces de cliente/monto ganan alto táctil.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();
const fuente = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");

describe("SDD-0743 · Embarques con reflujo", () => {
  it("el detalle por cliente es una región enfocable con scroll horizontal", () => {
    const f = fuente("app/studio/(app)/embarques/_components/EmbarquesClient.tsx");
    expect(f).toContain('className="emb-detalle-scroll"');
    expect(f).toContain('role="region"');
    expect(f).toContain('aria-label="Detalle por cliente"');
    expect(f).toContain("tabIndex={0}");
    expect(f).toContain("overscrollBehaviorX: \"contain\"");
  });

  it("los enlaces de cliente y de monto conservan el alto táctil de 32 px", () => {
    const f = fuente("app/studio/(app)/embarques/_components/EmbarquesClient.tsx");
    expect(f).toMatch(/\.emb-cliente-link\s*\{[^}]*min-height:\s*32px/);
    expect(f).toMatch(/\.emb-doc-link\s*\{[^}]*min-height:\s*32px/);
    expect(f).toMatch(/\.emb-detalle-scroll:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accion\)/);
  });
});
