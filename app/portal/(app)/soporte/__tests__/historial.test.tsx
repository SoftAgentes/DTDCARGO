import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { HistorialDelCaso } from "../_components/HistorialDelCaso";
import type { MensajeDelCaso } from "@/lib/portal/soporte-casos/lecturas";
afterEach(cleanup);
const mensajes: MensajeDelCaso[] = Array.from({ length: 51 }, (_, i) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  direccion: "out", cuerpo: `Respuesta ${i}`, autor: null,
  enviadoEn: "2026-12-01T12:00:00.123456Z", archivos: [],
}));
it("muestra 50 y cursor del primero visible, sin perder microsegundos", () => {
  render(<HistorialDelCaso id="caso" mensajes={mensajes} />);
  expect(screen.queryByText("Respuesta 0")).toBeNull();
  expect(screen.getByText("Respuesta 50")).toBeVisible();
  const href = screen.getByRole("link", { name: "Ver mensajes anteriores" }).getAttribute("href")!;
  const q = new URLSearchParams(href.slice(1));
  expect(q.get("mensaje")).toBe(mensajes[1].id);
  expect(q.get("antes")).toBe(mensajes[1].enviadoEn);
});
it("en error conserva reintento y regreso a recientes", () => {
  const antes = { enviadoEn: mensajes[0].enviadoEn, id: mensajes[0].id };
  render(<HistorialDelCaso id="caso" antes={antes} mensajes={null} />);
  expect(screen.getByRole("link", { name: "Volver a cargar" })).toHaveAttribute("href", expect.stringContaining("?antes="));
  expect(screen.getByRole("link", { name: "Ver mensajes recientes" })).toHaveAttribute("href", "/portal/soporte/caso/caso");
  expect(screen.queryByRole("link", { name: "Ver mensajes anteriores" })).toBeNull();
});
it("error de metadatos muestra el mensaje sin archivos no verificados y se recupera", () => {
  const m = { ...mensajes[0], cuerpo: "", archivosNoDisponibles: true };
  const { rerender } = render(<HistorialDelCaso id="caso" mensajes={[m]} />);
  expect(screen.getByRole("status")).toHaveTextContent("No pudimos consultar los archivos");
  expect(screen.queryByRole("link", { name: /Abrir/ })).toBeNull();
  rerender(<HistorialDelCaso id="caso" mensajes={[{ ...m, archivosNoDisponibles: false, archivos: [{ id: "a", nombre: "prueba.pdf", tipo: "application/pdf", clase: "documento", peso: 4, vencido: false, url: "/archivo.pdf" }] }]} />);
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getByRole("link", { name: "Abrir prueba.pdf" })).toHaveAttribute("href", "/archivo.pdf");
});
it.each([0, 1, 49, 50])("sin enlace sobrante en tramo de %i mensajes", (n) => {
  render(<HistorialDelCaso id="caso" mensajes={mensajes.slice(0, n)} />);
  expect(screen.queryByRole("link", { name: "Ver mensajes anteriores" })).toBeNull();
});

it("oculta la reserva sin texto ni adjuntos sin alterar el cursor del tramo ni ocultar fallos de lectura", () => {
  const tramo = [...mensajes];
  tramo[1] = { ...tramo[1], direccion: "in", cuerpo: "", archivosNoDisponibles: false };
  const { rerender } = render(<HistorialDelCaso id="caso" mensajes={tramo} />);
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getAllByRole("listitem")).toHaveLength(49);
  expect(screen.getByRole("link", { name: "Ver mensajes anteriores" })).toHaveAttribute("href", expect.stringContaining(tramo[1].id));
  tramo[1] = { ...tramo[1], archivosNoDisponibles: true };
  rerender(<HistorialDelCaso id="caso" mensajes={tramo} />);
  expect(screen.getByRole("status")).toHaveTextContent("No pudimos consultar los archivos");
});
