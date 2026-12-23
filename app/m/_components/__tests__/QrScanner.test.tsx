/**
 * SDD-0746 · D3 — el fallback de cámara y el hint del QrScanner deben ser
 * legibles tanto en la piel clara como en la piel oscura (`surface="dark"`).
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QrScanner } from "../QrScanner";

afterEach(cleanup);

describe("SDD-0746 · QrScanner · contraste por superficie", () => {
  it("en piel oscura usa tinta clara para hint, fallback y mensaje de espera", async () => {
    render(
      <QrScanner
        surface="dark"
        hint="Escanea el QR de la etiqueta."
        onDetected={vi.fn()}
      />,
    );

    const fallback = await screen.findByTestId("qrscanner-fallback");
    expect(fallback).toHaveTextContent(
      "Cámara no disponible · usa el ingreso manual abajo.",
    );
    expect(fallback.getAttribute("style")).toContain("var(--ink-side-strong)");
    expect(fallback.getAttribute("style")).not.toMatch(/color:\s*var\(--ink\)/);

    const hint = screen.getByTestId("qrscanner-hint");
    expect(hint.getAttribute("style")).toContain("var(--ink-side)");
    expect(hint.getAttribute("style")).not.toContain("var(--ink-soft)");
  });

  it("por defecto (piel clara) conserva los tokens de superficie clara", async () => {
    render(<QrScanner hint="Escanea una caja." onDetected={vi.fn()} />);

    const fallback = await screen.findByTestId("qrscanner-fallback");
    expect(fallback.getAttribute("style")).toContain("color: var(--ink)");
    expect(fallback.getAttribute("style")).not.toContain("var(--ink-side-strong)");

    const hint = screen.getByTestId("qrscanner-hint");
    expect(hint.getAttribute("style")).toContain("var(--ink-soft)");
  });
});
