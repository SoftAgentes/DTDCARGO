/**
 * SDD-0743 · Hub de Documentos: sin desborde en tablet/móvil, tabla con scroll
 * propio y buscador con etiqueta accesible.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DocumentRow } from "@/lib/studio/documents/types";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: unknown; scroll?: boolean }) => {
    const dom = { ...rest } as Record<string, unknown>;
    delete dom.scroll;
    return (
      <a href={href} {...dom}>
        {children as never}
      </a>
    );
  },
}));
vi.mock("@/app/studio/_components/wiring/WiringProvider", () => ({
  useDTDWiring: () => ({ openGenerateBLModal: vi.fn() }),
}));

import { DocumentosHubClient } from "../DocumentosHubClient";

const doc: DocumentRow = {
  id: "doc-1", tenant_id: "t", entity_type: "shipment", entity_id: "s-1", folder: "log-bl",
  doc_type: "BL", name: "Bill of Lading ficticio con un nombre largo para revisar el corte.pdf",
  storage_path: "t/shipment/s-1/a.pdf", bucket_id: "documents", content_type: "application/pdf",
  size_bytes: 245760, status: "vigente", valid_until: "2027-06-30", uploaded_by: null,
  created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z", deleted_at: null,
  root_id: "doc-1", version_no: 2, supersedes_id: null, is_current: true, version_note: null,
};

const RAIZ = process.cwd();
const fuente = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");

afterEach(cleanup);

function renderHub() {
  return render(
    <DocumentosHubClient
      rows={[doc]}
      counts={{ all: 1, log: 1, "log-bl": 1 }}
      folder="all"
      view="all"
      q=""
      today="2026-12-23"
      kpis={{ total: 1, expiring: 0, pending: 0, unlinked: 0 }}
    />,
  );
}

describe("SDD-0743 · Documentos sin desborde", () => {
  it("expone el buscador con etiqueta accesible y el nombre completo en title", () => {
    renderHub();
    expect(screen.getByLabelText("Buscar documentos por nombre o tipo")).toBeInTheDocument();
    expect(screen.getByTitle(doc.name)).toBeInTheDocument();
    const historial = screen.getByRole("button", {
      name: `Historial de versiones de ${doc.name}`,
    });
    expect(historial).toBeInTheDocument();
    expect(historial).toHaveAccessibleName(/Historial/);
    expect(historial).toHaveTextContent("Historial");
  });

  it("la tabla es una región desplazable por teclado con semántica de tabla", () => {
    renderHub();
    const region = screen.getByRole("region", {
      name: "Tabla de documentos con desplazamiento horizontal",
    });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("table", { name: "Documentos" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Documento" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: /Bill of Lading ficticio/ })).toBeInTheDocument();
  });

  it("el CSS del hub apila el árbol en pantallas angostas y da scroll propio a la tabla", () => {
    const css = fuente("app/studio/(app)/documentos/_components/documentos-hub.css");
    expect(css).toContain(".doc-hub-grid");
    expect(css).toMatch(/@media \(max-width: 1023px\)[\s\S]*\.doc-hub-grid[\s\S]*minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.doc-hub-table-scroll\s*\{[^}]*overflow-x:\s*auto/);
    expect(css).toMatch(/\.doc-hub-tree a\s*\{[^}]*min-height:\s*32px/);
    expect(css).toMatch(/\.doc-hub-kpis\s*\{[^}]*minmax\(150px, 1fr\)/);
  });

  it("la tabla conserva su ancho mínimo dentro del scroll sin recortar columnas", () => {
    const fuenteComponente = fuente("app/studio/(app)/documentos/_components/DocumentosHubClient.tsx");
    expect(fuenteComponente).toContain("minmax(240px, 1fr) 130px 100px 76px 96px 88px");
    expect(fuenteComponente).toContain("doc-hub-table-scroll");
    expect(fuenteComponente).toContain('aria-label="Tabla de documentos con desplazamiento horizontal"');
  });
});
