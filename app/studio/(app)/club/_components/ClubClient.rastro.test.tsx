import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import type { ComponentProps } from "react";
let query = new URLSearchParams();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useSearchParams: () => query, usePathname: () => "/studio/club", useRouter: () => ({ replace }) }));
vi.mock("./MembersView", () => ({ MembersView: () => <p>Vista miembros</p> }));
vi.mock("./GroupBuysView", () => ({ GroupBuysView: () => <p>Vista compras</p> }));
vi.mock("./EventsView", () => ({ EventsView: () => <p>Vista eventos</p> }));
vi.mock("./SuppliersView", () => ({ SuppliersView: () => <p>Vista proveedores</p> }));
import { ClubClient } from "./ClubClient";
const props = {
 stats: {}, members: [{ id: "m-A" }], gbStats: {}, eligibleMembers: [],
 groupBuys: [{ id: "g-A", participants: [{ id: "p-A" }] }],
 eventStats: {}, events: [{ id: "e-A" }], registrationsByEvent: { "e-A": [{ id: "r-A" }] },
 supplierStats: {}, suppliers: [{ id: "s-A" }], eligibleInspections: [],
} as unknown as ComponentProps<typeof ClubClient>;
afterEach(cleanup);
describe("Pestanas del Club con identidad exacta", () => {
 it.each([["m-A", "Miembros"], ["g-A", "Compras grupales"], ["p-A", "Compras grupales"], ["e-A", "Eventos"], ["r-A", "Eventos"], ["s-A", "Proveedor del mes"], ["ausente", "Miembros"]])("%s abre %s", (id, tab) => {
  query = new URLSearchParams({ highlight: id }); render(<ClubClient {...props} />);
  expect(screen.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
 });
 it("responde al historial, conserva Eventos al expirar y permite las otras pestanas", () => {
  query = new URLSearchParams(); const view = render(<ClubClient {...props} />);
  query = new URLSearchParams("highlight=r-A&tab=eventos&q=filtro"); view.rerender(<ClubClient {...props} />);
  expect(screen.getByRole("tab", { name: "Eventos" })).toHaveAttribute("aria-selected", "true");
  query = new URLSearchParams("tab=eventos&q=filtro"); view.rerender(<ClubClient {...props} />);
  expect(screen.getByRole("tab", { name: "Eventos" })).toHaveAttribute("aria-selected", "true");
  fireEvent.click(screen.getByRole("tab", { name: "Miembros" })); expect(screen.getByText("Vista miembros")).toBeInTheDocument();
  expect(replace).toHaveBeenLastCalledWith("/studio/club?tab=miembros&q=filtro", { scroll: false });
  query = new URLSearchParams("highlight=p-A"); view.rerender(<ClubClient {...props} />);
  expect(screen.getByText("Vista compras")).toBeInTheDocument();
 });
 it("una inscripcion de evento oculto no selecciona otro evento", () => {
  query = new URLSearchParams("highlight=r-A"); render(<ClubClient {...props} events={[]} />);
  expect(screen.getByText("Vista miembros")).toBeInTheDocument();
 });
 it.each(["miembros", "compras", "eventos", "proveedores"].flatMap((requested) => [
  ["m-A", "Miembros", requested], ["g-A", "Compras grupales", requested],
  ["p-A", "Compras grupales", requested], ["e-A", "Eventos", requested],
  ["r-A", "Eventos", requested], ["s-A", "Proveedor del mes", requested],
 ]))("%s abre %s aunque tab=%s", (id, label, requested) => {
  query = new URLSearchParams({ highlight: id, tab: requested });
  render(<ClubClient {...props} />);
  expect(screen.getByRole("tab", { name: label })).toHaveAttribute("aria-selected", "true");
 });
 it.each([
  ["m-A", "Miembros", "members"], ["p-A", "Compras grupales", "groupBuys"],
  ["e-A", "Eventos", "events"], ["r-A", "Eventos", "registrationsByEvent"],
  ["s-A", "Proveedor del mes", "suppliers"],
 ])("datos nuevos traen %s con URL estable", (id, label, field) => {
  query = new URLSearchParams({ highlight: id, tab: "miembros", q: "filtro" });
  const missing = { ...props, [field]: field === "registrationsByEvent" ? {} : [] };
  const view = render(<ClubClient {...missing} />);
  view.rerender(<ClubClient {...props} />);
  expect(screen.getByRole("tab", { name: label })).toHaveAttribute("aria-selected", "true");
  expect(query.get("highlight")).toBe(id); expect(query.get("q")).toBe("filtro");
 });
 it("un miembro que llega tarde prevalece sobre Eventos y permanece al expirar", () => {
  query = new URLSearchParams("highlight=m-A&tab=eventos&q=filtro");
  const view = render(<ClubClient {...props} members={[]} />);
  expect(screen.getByText("Vista eventos")).toBeInTheDocument();
  view.rerender(<ClubClient {...props} />);
  expect(screen.getByText("Vista miembros")).toBeInTheDocument();
  query = new URLSearchParams("tab=eventos&q=filtro"); view.rerender(<ClubClient {...props} />);
  expect(screen.getByText("Vista miembros")).toBeInTheDocument();
 });
 it.each(["miembros", "compras", "eventos", "proveedores"])("ausente conserva fallback tab=%s", (requested) => {
  query = new URLSearchParams({ highlight: "ausente", tab: requested });
  render(<ClubClient {...props} />);
  expect(document.getElementById(`club-tab-${requested}`)).toHaveAttribute("aria-selected", "true");
 });
 it("teclado manual conserva parametros, limpia rastro y no lo reimpone al refrescar datos", () => {
  query = new URLSearchParams("highlight=m-A&tab=eventos&q=filtro&extra=conservar&hl-tone=warm");
  const view = render(<ClubClient {...props} />);
  const memberTab = screen.getByRole("tab", { name: "Miembros" }); memberTab.focus();
  fireEvent.keyDown(memberTab, { key: "ArrowRight" });
  const comprasTab = screen.getByRole("tab", { name: "Compras grupales" });
  expect(comprasTab).toHaveAttribute("aria-selected", "true"); expect(comprasTab).toHaveFocus();
  expect(replace).toHaveBeenLastCalledWith("/studio/club?tab=compras&q=filtro&extra=conservar", { scroll: false });
  query = new URLSearchParams("tab=compras&q=filtro&extra=conservar"); view.rerender(<ClubClient {...props} members={[...props.members]} />);
  expect(screen.getByText("Vista compras")).toBeInTheDocument();
 });

});
