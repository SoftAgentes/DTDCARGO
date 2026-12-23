/**
 * SDD-0746 · D9 — el botón «Ahora no» del banner de recordatorio deja de
 * medir 55×19 y llega a 44px de alto/ancho mínimo.
 */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PushOptInBanner } from "./PushOptInBanner";

beforeEach(() => {
  localStorage.clear();
});

afterEach(cleanup);

describe("SDD-0746 · PushOptInBanner", () => {
  it("«Ahora no» tiene objetivo táctil de 44px y se activa con Enter", async () => {
    const user = userEvent.setup();
    render(<PushOptInBanner />);

    const cerrar = screen.getByRole("button", { name: "Cerrar" });
    expect(cerrar).toHaveTextContent("Ahora no");
    expect(cerrar.style.minHeight).toBe("44px");
    expect(cerrar.style.minWidth).toBe("44px");

    cerrar.focus();
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("button", { name: "Cerrar" })).not.toBeInTheDocument();
  });
});
