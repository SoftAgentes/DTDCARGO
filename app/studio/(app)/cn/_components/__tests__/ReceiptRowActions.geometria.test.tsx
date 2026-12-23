/**
 * SDD-0743 · Menú de ReceiptRowActions: colisión con viewport (zoom 200 %,
 * alturas cortas), ancho acotado y scroll interno sin cerrar el menú.
 */
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("../actions", () => ({
  changeReceiptPaymentStatusAction: vi.fn(),
  changeReceiptStatusAction: vi.fn(),
  markReceiptVerifiedAction: vi.fn(),
}));

import { ReceiptRowActions } from "../ReceiptRowActions";

function setViewport(width: number, height: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
}

function mockTriggerRect(el: HTMLElement, rect: Partial<DOMRect>) {
  const full = {
    x: 0, y: 0, top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0,
    toJSON: () => ({}),
    ...rect,
  } as DOMRect;
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue(full);
}

function renderActions() {
  const view = render(
    <ReceiptRowActions receiptId="rec-1" currentStatus="pendiente_consolidacion" />,
  );
  const trigger = view.container.querySelector<HTMLButtonElement>(
    'button[aria-haspopup="menu"]',
  )!;
  return { ...view, trigger };
}

beforeEach(() => setViewport(1024, 768));
afterEach(() => {
  cleanup();
  setViewport(1024, 768);
});

describe("SDD-0743 · geometría del menú de acciones CN", () => {
  it("a 200 % de zoom el ancho se acota al viewport y no queda fuera de los márgenes", async () => {
    setViewport(180, 400);
    const user = userEvent.setup();
    const { trigger } = renderActions();
    mockTriggerRect(trigger, {
      top: 8, bottom: 40, left: 150, right: 170, width: 20, height: 32,
    });
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    const width = parseFloat(menu.style.width);
    const right = parseFloat(menu.style.right);
    const top = parseFloat(menu.style.top);
    const maxHeight = parseFloat(menu.style.maxHeight);
    expect(width).toBeLessThanOrEqual(180 - 16);
    expect(width).toBe(164);
    expect(right).toBe(8);
    expect(180 - right - width).toBeGreaterThanOrEqual(8);
    expect(top + maxHeight).toBeLessThanOrEqual(400 - 8);
  });

  it("en una altura corta abre hacia arriba con el alto acotado al espacio libre", async () => {
    setViewport(360, 260);
    const user = userEvent.setup();
    const { trigger } = renderActions();
    mockTriggerRect(trigger, {
      top: 200, bottom: 232, left: 320, right: 350, width: 30, height: 32,
    });
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    expect(menu).toHaveStyle({
      position: "fixed",
      bottom: "64px",
      right: "10px",
      maxHeight: "188px",
    });
    const bottom = parseFloat(menu.style.bottom);
    const maxHeight = parseFloat(menu.style.maxHeight);
    expect(260 - bottom - maxHeight).toBeGreaterThanOrEqual(8);
    expect(260 - bottom).toBeLessThanOrEqual(260 - 8);
  });

  it("al hacer scroll dentro del menú no se cierra; con scroll fuera sí", async () => {
    setViewport(1024, 768);
    const user = userEvent.setup();
    const { trigger } = renderActions();
    mockTriggerRect(trigger, {
      top: 200, bottom: 232, left: 100, right: 132, width: 32, height: 32,
    });
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    act(() => {
      menu.dispatchEvent(new Event("scroll"));
    });
    expect(screen.getByRole("menu")).toBe(menu);
    const fuera = document.createElement("div");
    document.body.appendChild(fuera);
    act(() => {
      fuera.dispatchEvent(new Event("scroll"));
    });
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    fuera.remove();
  });

  it("sigue cerrando con Escape y con clic fuera", async () => {
    const user = userEvent.setup();
    const { trigger } = renderActions();
    await user.click(trigger);
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    await user.click(document.body);
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });
});
