/**
 * SDD-0741 · Auditoría visual de la web pública.
 *
 * Pruebas deterministas de markup y copy para los defectos reproducidos en
 * navegador: sello y ruta de las fichas de servicio, estado vacío de
 * Actualidad, eyebrows de la calculadora de llenado, años de Academia,
 * acento faltante en Nosotros y eyebrow de la baja de correo.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
}));

import { ActualidadHub } from "@/app/noticias/_components/ActualidadHub";
import { LlenadoCalculator } from "@/components/LlenadoCalculator";
import { FichaF2 } from "@/components/servicios/FichaF2";
import { SvpBand } from "@/components/servicios/SvpBand";
import { aniosComercioChina } from "@/lib/design-tokens";
import EmailUnsubscribePage from "@/app/email/baja/page";
import NosotrosPage from "@/app/nosotros/page";
import AcademiaPage from "@/app/academia/page";

const raiz = process.cwd();
const leer = (rel: string) => readFileSync(join(raiz, rel), "utf8");

beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  }
});

afterEach(cleanup);

describe("SDD-0741 · web pública", () => {
  it("Actualidad vacía conserva el estado vacío con su icono", () => {
    const { container } = render(<ActualidadHub posts={[]} />);
    const vacio = container.querySelector(".actual-empty");
    expect(vacio).not.toBeNull();
    expect(vacio?.querySelector(":scope > svg")).not.toBeNull();
    expect(vacio?.textContent).toContain("Pronto encontrarás contenido aquí");
  });

  it("las tarjetas de servicios principales conservan el enlace 'Ver servicio'", () => {
    render(
      <SvpBand
        items={[
          { nm: "Puerta a Puerta", role: "Todo pagado.", href: "/servicios/puerta-a-puerta", star: true },
        ]}
      />,
    );
    const enlace = screen.getByRole("link", { name: /Puerta a Puerta/ });
    expect(enlace).toHaveTextContent("Ver servicio");
    expect(enlace).toHaveAttribute("href", "/servicios/puerta-a-puerta");
  });

  it("la ficha de servicio con sello mantiene el sello y las paradas de la ruta", () => {
    const { container } = render(
      <FichaF2
        chips={<span>Activo</span>}
        hook="Un solo precio, hasta tu puerta."
        sub="Traemos tu carga."
        seal={{ top: "Pagas al llegar", sub: "Nada de sorpresas" }}
        route={{
          stops: [
            { lb: "Bodega Yiwu", sb: "tu proveedor entrega" },
            { lb: "Barco", sb: "60-90 días", mid: true },
            { lb: "Puerto VE", sb: "nacionalizamos" },
            { lb: "Tu puerta", sb: "Venezuela" },
          ],
          segs: [true, true, true],
          cap: ["DTD se encarga de todo el camino", "Incluye la nacionalización"],
        }}
      >
        <p>Contenido</p>
      </FichaF2>,
    );
    const sello = container.querySelector(".f2seal");
    expect(sello).not.toBeNull();
    expect(sello?.textContent).toContain("Pagas al llegar");
    expect(container.querySelectorAll(".f2route .stop")).toHaveLength(4);
    expect(container.querySelector(".f2route .cap")).toHaveTextContent("DTD se encarga de todo el camino");
  });

  it("la calculadora de llenado muestra sus tres rótulos de sección", () => {
    const { container } = render(<LlenadoCalculator />);
    const rotulos = [...container.querySelectorAll(".rp-eyebrow")].map((e) => e.textContent?.trim());
    expect(rotulos).toEqual(["¿Qué contenedor?", "¿Qué vas a mandar?", "Así queda tu contenedor"]);
  });

  it("Academia calcula los años de experiencia con la fuente canónica", () => {
    render(<AcademiaPage />);
    const texto = document.body.textContent ?? "";
    expect(texto).toContain(`${aniosComercioChina()} años de experiencia importando de China`);
    expect(texto).not.toContain("16 años de experiencia");
  });

  it("Nosotros escribe 'Qué importar' con tilde", () => {
    render(<NosotrosPage />);
    expect(
      screen.getByRole("heading", { name: "Qué importar de China deje de ser caro, lento y arriesgado." }),
    ).toBeInTheDocument();
  });

  it("la baja de correo conserva su estado de enlace inválido", async () => {
    const vista = await EmailUnsubscribePage({ searchParams: Promise.resolve({}) });
    render(vista);
    expect(screen.getByRole("heading", { name: "Este enlace de baja no es válido" })).toBeInTheDocument();
    expect(document.querySelector(".email-baja-eyebrow")?.textContent).toBe("No pudimos confirmar el enlace");
  });

  it("la página de contacto no borra el gutter horizontal del wrap con un padding inline", () => {
    const fuente = leer("app/contacto/page.tsx");
    expect(fuente).not.toMatch(/padding:\s*"clamp\(40px,\s*6vw,\s*56px\)\s+0\s+0"/);
    expect(fuente).toContain('paddingTop: "clamp(40px, 6vw, 56px)"');
  });

  it("la página de llenado no aplica la clase rp-body al párrafo del hero", () => {
    const fuente = leer("app/llenado/page.tsx");
    expect(fuente).not.toMatch(/<p className="rp-body">/);
  });
});
