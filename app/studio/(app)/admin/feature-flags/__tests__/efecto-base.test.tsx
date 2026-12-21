/**
 * SDD-0719 · El panel no dice «Sin efecto todavía» de un interruptor que la base sí lee.
 *
 * QUÉ DEFIENDE. `soporte_casos` no tiene guard de ruta ni lectura en TypeScript: lo leen las
 * funciones SQL de la 0574. Marcado "ninguno", su tarjeta decía «Sin efecto todavía» cuando
 * encenderlo corta el chat del portal. Con la categoría "base" la tarjeta avisa qué cambia y
 * que no se enciende antes de publicar la web con las pantallas de casos.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import {
  FEATURE_FLAG_BASE_NOTE,
  FEATURE_FLAG_EFFECT,
  FEATURE_FLAG_KEYS,
  FEATURE_FLAG_LABELS,
  type FeatureFlagKey,
} from "@/lib/studio/feature-flags-types";

async function pantalla() {
  vi.resetModules();
  vi.doMock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
  vi.doMock("../actions", () => ({ toggleFeatureFlagAction: vi.fn() }));
  const { FeatureFlagsClient } = await import("../_components/FeatureFlagsClient");
  const flags = Object.fromEntries(FEATURE_FLAG_KEYS.map((k) => [k, false])) as never;
  render(<FeatureFlagsClient flags={flags} />);
}
const tarjeta = (key: FeatureFlagKey) =>
  screen.getByRole("button", { name: `Encender ${FEATURE_FLAG_LABELS[key]}` }).closest("form")!;

describe("FeatureFlagsClient · un interruptor que lee la base", () => {
  it("soporte_casos avisa qué cambia y cuándo no encenderlo, y no dice «Sin efecto todavía»", async () => {
    await pantalla();
    const t = within(tarjeta("soporte_casos"));
    expect(FEATURE_FLAG_EFFECT.soporte_casos).toBe("base");
    expect(t.getByText("Cambia lo que hace la base de datos")).toBeTruthy();
    expect(t.getByText(new RegExp(FEATURE_FLAG_BASE_NOTE.soporte_casos!.slice(0, 60)))).toBeTruthy();
    expect(t.getByText(/No lo enciendas antes de publicar la web/)).toBeTruthy();
    expect(t.queryByText(/Sin efecto todavía/)).toBeNull();
    // No cae en el texto de los que solo esconden un módulo del menú.
    expect(t.queryByText(/oculta del menú/)).toBeNull();
  });

  it("uno que de verdad no hace nada sigue diciéndolo", async () => {
    await pantalla();
    const sinEfecto = FEATURE_FLAG_KEYS.find((k) => FEATURE_FLAG_EFFECT[k] === "ninguno")!;
    expect(within(tarjeta(sinEfecto)).getByText(/Sin efecto todavía/)).toBeTruthy();
  });
});
