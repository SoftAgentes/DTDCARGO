/**
 * SDD-0687 fase 6a · El texto de WhatsApp que comparte el cliente desde
 * Referidos lleva el descuento con el formateador único (`$25,00`), igual que
 * la tarjeta de la página.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ReferralShareActions } from "./ReferralShareActions";

afterEach(cleanup);

describe("ReferralShareActions · cifras", () => {
  it("el descuento del enlace de WhatsApp sale en 1.234,50", () => {
    render(<ReferralShareActions code="DTD-ABC" referredReward={1234.5} />);
    const link = screen.getByRole("link");
    const texto = new URL(link.getAttribute("href")!).searchParams.get("text") ?? "";
    expect(texto).toContain("para $1.234,50 de descuento");
    expect(texto).not.toContain("1234.5");
  });
});
