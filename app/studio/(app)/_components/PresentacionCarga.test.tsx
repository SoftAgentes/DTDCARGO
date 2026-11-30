import { Suspense, useEffect } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CargaVisible, PresentacionCarga } from "./PresentacionCarga";

let frames: Map<number, FrameRequestCallback>;
let nextFrame: number;
beforeEach(() => {
  frames = new Map(); nextFrame = 0;
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => { frames.set(++nextFrame, fn); return nextFrame; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
  const computedStyle = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
    const style = computedStyle(element, pseudo);
    const property = style.getPropertyValue.bind(style);
    style.getPropertyValue = name => name === "--dur" ? "180ms" : property(name);
    return style;
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
async function frame(time: number) {
  await act(async () => { const current = [...frames.values()]; frames.clear(); current.forEach(fn => fn(time)); });
}

it("SSR oculto no se presenta como espera pintada", () => {
  expect(renderToStaticMarkup(<CargaVisible forma="list" />)).toContain("hidden");
});
it("contenido inmediato no dispara mínimo ni monta skeleton", () => {
  render(<PresentacionCarga><p>Contenido listo</p></PresentacionCarga>);
  expect(screen.getByText("Contenido listo")).toBeVisible();
  expect(screen.queryByRole("status")).toBeNull();
  expect(frames.size).toBe(0);
});
it("un marcador oculto por React no se reactiva sobre contenido ya disponible", async () => {
  const rendered = render(<PresentacionCarga><p>Datos disponibles</p><CargaVisible forma="list" /></PresentacionCarga>);
  const marker = rendered.container.querySelector<HTMLElement>("[data-loading-mounted]")!;
  marker.hidden = true;
  await frame(16);
  expect(screen.getByText("Datos disponibles")).toBeVisible();
  expect(screen.queryByRole("status")).toBeNull();
});
it("conserva el skeleton pintado hasta --dur, sin remontar contenido ni mover foco", async () => {
  let ready = false, resolve!: () => void, mounts = 0;
  const pending = new Promise<void>(done => { resolve = done; });
  function Content() { useEffect(() => { mounts++; }, []); return <p>Datos listos</p>; }
  function Data() { if (!ready) throw pending; return <Content />; }
  render(<><button>Shell</button><PresentacionCarga><Suspense fallback={<CargaVisible forma="detail" />}><Data /></Suspense></PresentacionCarga></>);
  screen.getByRole("button").focus();
  expect(screen.queryByRole("status")).toBeNull();
  await frame(16);
  expect(screen.getAllByRole("status")).toHaveLength(1);
  await frame(32);
  await frame(48);
  await act(async () => { ready = true; resolve(); });
  await frame(100);
  const contenidoOculto = screen.queryByText("Datos listos");
  if (contenidoOculto) expect(contenidoOculto).not.toBeVisible();
  expect(screen.getAllByRole("status")).toHaveLength(1);
  await frame(228);
  expect(screen.getByText("Datos listos")).toBeVisible();
  expect(screen.queryByRole("status")).toBeNull();
  expect(mounts).toBe(1);
  expect(screen.getByRole("button")).toHaveFocus();
});
it("no mete children en un Suspense propio: lo que suspende llega al límite de afuera", () => {
  // SDD-0688 v2: un Suspense del ámbito (aunque su fallback sea null) haría que
  // un redirect()/notFound() de una página saliera 200 en vez de 307/404.
  const pending = new Promise<void>(() => {});
  function Suspende(): never { throw pending; }
  render(<Suspense fallback={<p>Límite de afuera</p>}><PresentacionCarga><Suspende /></PresentacionCarga></Suspense>);
  expect(screen.getByText("Límite de afuera")).toBeVisible();
});
it("desmontar el ámbito cancela el frame propio y no deja una espera pendiente", async () => {
  const rendered = render(<PresentacionCarga><CargaVisible forma="list" /></PresentacionCarga>);
  await frame(16);
  rendered.unmount();
  expect(frames.size).toBe(0);
});
