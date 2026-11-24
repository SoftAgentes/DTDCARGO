import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCK_TOOLTIP } from "@/lib/portal/verify-gate";
import { PortalSidebar } from "./PortalSidebar";

vi.mock("next/navigation", () => ({ usePathname: () => "/portal/documentos" }));
vi.mock("next/link", () => ({ default: "a" }));
vi.mock("@/components/BrandMark", () => ({ BrandMark: () => null }));

afterEach(cleanup);

describe("menú Portal: destinos con candado", () => {
  it.each([false, true])(
    "distingue Documentos y Soporte y conserva el motivo (móvil abierto: %s)",
    (mobileOpen) => {
      render(
        <PortalSidebar
          markbox="DTD-DEMO"
          collapsed
          mobileOpen={mobileOpen}
          profileComplete={false}
          onToggleCollapse={vi.fn()}
          onCloseMobile={vi.fn()}
        />,
      );
      const documentos = screen.getByRole("link", { name: /Documentos/ });
      const soporte = screen.getByRole("link", { name: /Soporte/ });
      expect(documentos).not.toBe(soporte);
      expect(documentos).toHaveAttribute("href", "/portal/documentos");
      expect(soporte).toHaveAttribute("href", "/portal/soporte");
      expect(documentos).toHaveAttribute("aria-current", "page");
      expect(soporte).not.toHaveAttribute("aria-current");
      for (const link of [documentos, soporte]) {
        expect(link).toHaveAttribute("title", LOCK_TOOLTIP);
        expect(link).toHaveAccessibleName(new RegExp(LOCK_TOOLTIP.replace(/[()]/g, "\\$&")));
      }
      expect(screen.queryByRole("link", { name: LOCK_TOOLTIP })).toBeNull();
    },
  );
});
