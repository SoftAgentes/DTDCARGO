import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ComponentType } from "react";
import * as runtime from "react/jsx-runtime";
import ts from "typescript";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { extraerEncabezado } from "@/scripts/fixtures/nomina-tms-encabezados-source";
import { EncabezadoPagina } from "./EncabezadoPagina";
import { TmsHeaderActions } from "@/app/studio/(app)/tms/_components/TmsHeaderActions";

const navigation = vi.hoisted(() => ({ params: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: navigation.replace }),
  usePathname: () => "/studio/tms",
  useSearchParams: () => new URLSearchParams(navigation.params),
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

// JSX exacto de las páginas. No se importan sus módulos de datos ni se ejecuta el servidor.
function cabecera(module: "nomina" | "tms") {
  const file = `app/studio/(app)/${module}/page.tsx`;
  const source = readFileSync(resolve(file), "utf8");
  const header = extraerEncabezado(source, file);
  expect(source.match(/<EncabezadoPagina\b/g)).toHaveLength(1);
  expect(source.match(/<h1\b/g) ?? []).toHaveLength(0);
  const js = ts.transpileModule(`export default function Header(){return (${header.text})}`, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports: { default?: ComponentType } = {};
  new Function("exports", "require", "EncabezadoPagina", "TmsHeaderActions", js)(
    exports, () => runtime, EncabezadoPagina, TmsHeaderActions,
  );
  if (!exports.default) throw new Error("Encabezado real no compilado");
  return exports.default;
}

describe.each(["comfortable", "compact", "ultra"])("Encabezados reales · %s", density => {
  it("conserva título, eyebrow y bajada completa de Nómina en un h1", () => {
    const Header = cabecera("nomina");
    render(<div data-density={density}><Header /></div>);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Nómina." })).toBeVisible();
    expect(screen.getByText("Finanzas · RRHH")).toBeVisible();
    expect(screen.getByText("La ficha de cada empleado y los prestadores freelance. Los sueldos se manejan indexados en USD; el pago se hace en bolívares a la tasa del día.")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    ["routes", "Crear ruta", "route"],
    ["fleet", "Agregar camión", "truck"],
    ["drivers", "Agregar chofer", "driver"],
    ["incidents", "Registrar incidencia", "incident"],
  ])("conserva acción y parámetros de %s", async (tab, label, view) => {
    navigation.params = `tab=${tab}&shipment=embarque-ficticio&q=carga+ficticia&pagina=2&view=detalle`;
    const Header = cabecera("tms");
    render(<div data-density={density}><Header /></div>);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "TMS · Transporte interno VE", level: 1 })).toBeVisible();
    expect(screen.getByText("Operación · Transporte")).toBeVisible();
    expect(document.querySelector("header p")).toHaveTextContent('Gestión de la última milla. Flota, choferes, rutas optimizadas y estado en vivo para entregas DDP. Las rutas se crean desde shipments ya liberados de aduana — cambian status a "En reparto" al asignar.');
    const button = screen.getByRole("button", { name: label });
    const user = userEvent.setup();
    if (tab === "incidents") {
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("title", "Registro de incidencias llega en SDD-0019.x");
      await user.click(button);
      expect(navigation.replace).not.toHaveBeenCalled();
    } else {
      expect(button).toBeEnabled();
      await user.tab();
      expect(button).toHaveFocus();
      await user.keyboard("{Enter}");
      const expected = new URLSearchParams(navigation.params);
      expected.set("view", view);
      expect(navigation.replace).toHaveBeenCalledExactlyOnceWith(`/studio/tms?${expected}`, { scroll: false });
    }
  });
});
