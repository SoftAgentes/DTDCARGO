import { readFileSync } from "node:fs";
import { render, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ShipmentHeader } from "@/app/studio/(app)/tracking/[id]/_components/ShipmentHeader";
import { segunVisibilidad } from "@/lib/studio/privacidad-cn";
import { envioMigas } from "@/scripts/fixtures/migas";

afterEach(cleanup);
it.each([true, false])("Tracking conserva código y destino sin nombre en las migas, visible=%s", visible => {
  const shipment = segunVisibilidad(envioMigas, visible);
  const { container } = render(<ShipmentHeader shipment={shipment} nombresOcultos={!visible} />);
  const nav = screen.getByRole("navigation");
  expect(within(nav).getByRole("link", { name: "Tracking" })).toHaveAttribute("href", "/studio/tracking");
  expect(nav.querySelector('[aria-current="page"]')).toHaveTextContent(envioMigas.code);
  expect(nav.outerHTML).not.toContain(envioMigas.id);
  expect(nav.outerHTML).not.toContain(envioMigas.client_name);
  if (visible) expect(container).toHaveTextContent(envioMigas.client_name);
  else expect(container.innerHTML).not.toContain(envioMigas.client_name);
});
// Contrato estático de composición servidor, no ejecución de auth/consultas ni Next.
it.each([
  ["facturacion/[code]/page.tsx", "Facturación", "/studio/facturacion", "invoice.invoice_code"],
  ["cotizador/[code]/page.tsx", "Cotizador", "/studio/cotizador", "quote.quote_code"],
  ["admin/agentes/[skillSlug]/page.tsx", "Catálogo de Agentes", "/studio/admin/agentes?tab=catalog", "skill.name"],
])("el detalle %s usa el dato autorizado y su padre acreditado", (ruta, etiqueta, href, valor) => {
  const source = readFileSync(`app/studio/(app)/${ruta}`, "utf8");
  expect(source).toContain(`<Migas padre={{ etiqueta: "${etiqueta}", href: "${href}" }} actual={${valor}} />`);
  expect(source).not.toContain("Volver al listado");
  expect(source).not.toContain("Volver al catálogo");
});
it.each([["facturacion", "invoices"], ["cotizador", "quotes"], ["tracking", "tracking"], ["admin/agentes", "admin"]])(
  "el padre %s conserva el gate de módulo %s", (ruta, permiso) => {
    expect(readFileSync(`app/studio/(app)/${ruta}/layout.tsx`, "utf8")).toContain(`requireModuleView("${permiso}")`);
  },
);
it("Agentes resuelve el tab catálogo sin query reconstruida", () => {
  const source = readFileSync("app/studio/(app)/admin/agentes/page.tsx", "utf8");
  expect(source).toContain('isTab(sp.tab) ? sp.tab : "catalog"');
  expect(source).toContain('href="/studio/admin/agentes?tab=catalog"');
});
