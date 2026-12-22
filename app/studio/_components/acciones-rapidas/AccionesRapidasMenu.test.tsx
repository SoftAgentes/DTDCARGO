/**
 * SDD-0735 · menú de acciones rápidas: permisos ya filtrados por servidor,
 * secciones Crear/Recibir/Favoritos, teclado/ARIA y personalización persistida
 * en `user_metadata.studio_shortcuts`.
 */
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const guardar = vi.hoisted(() =>
  vi.fn(async () => ({ ok: true }) as { ok: true } | { error: string }),
);

vi.mock("@/app/studio/(app)/_actions/acciones-rapidas-actions", () => ({
  guardarAccionesRapidasAction: guardar,
}));
vi.mock("@/components/BrandMark", () => ({
  BrandMark: () => <span aria-hidden="true">DTD</span>,
}));

import { AccionesRapidasMenu, type AccionesRapidasMenuProps } from "./AccionesRapidasMenu";
import { ToastProvider } from "@/app/studio/_components/ui/ToastProvider";
import {
  ACCIONES_RAPIDAS,
  PANTALLAS_FAVORITAS,
  type AccionRapidaDef,
  type PantallaFavoritaDef,
} from "@/lib/studio/acciones-rapidas/catalogo";

const accion = (id: string) => ACCIONES_RAPIDAS.find((a) => a.id === id)!;
const pantalla = (id: string) => PANTALLAS_FAVORITAS.find((f) => f.id === id)!;

/** Config que simula lo que el servidor entrega a operations/logística. */
const CONFIG: Omit<AccionesRapidasMenuProps, "variant"> = {
  acciones: [
    accion("cliente-nuevo"),
    accion("invitacion-portal"),
    accion("nuevo-estimado"),
    accion("recepcion-cn"),
    accion("consolidado"),
  ] as AccionRapidaDef[],
  favoritos: [pantalla("clientes-por-revisar"), pantalla("estimados")] as PantallaFavoritaDef[],
  porDefecto: ["cliente-nuevo", "nuevo-estimado", "recepcion-cn", "consolidado"],
  preferenciasIniciales: null,
};

function montar(props: Partial<AccionesRapidasMenuProps> = {}) {
  return render(
    <ToastProvider>
      <AccionesRapidasMenu variant="topbar" {...CONFIG} {...props} />
    </ToastProvider>,
  );
}

const abrirMenu = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Acciones rápidas" }));

beforeEach(() => guardar.mockClear());
afterEach(() => cleanup());

describe("AccionesRapidasMenu · menú del topbar", () => {
  it("el botón declara menú y al abrir muestra secciones Crear / Recibir / Favoritos con deep links", async () => {
    const user = userEvent.setup();
    montar();
    const trigger = screen.getByRole("button", { name: "Acciones rápidas" });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await abrirMenu(user);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("menu", { name: "Acciones rápidas" });
    expect(within(menu).getByRole("group", { name: "Crear" })).toBeInTheDocument();
    expect(within(menu).getByRole("group", { name: "Recibir" })).toBeInTheDocument();
    expect(within(menu).getByRole("group", { name: "Favoritos" })).toBeInTheDocument();

    expect(within(menu).getByRole("menuitem", { name: "Cliente nuevo" })).toHaveAttribute(
      "href",
      "/studio/clientes?nuevo=1",
    );
    expect(within(menu).getByRole("menuitem", { name: "Recepción en China" })).toHaveAttribute(
      "href",
      "/studio/cn?view=create",
    );
    expect(within(menu).getByRole("menuitem", { name: "Consolidado" })).toHaveAttribute(
      "href",
      "/studio/naviera?nuevo=1",
    );
    expect(within(menu).getByRole("menuitem", { name: "Nuevo estimado" })).toHaveAttribute(
      "href",
      "/studio/cotizador?nuevo=1",
    );
    // Sólo sale lo que el servidor entregó: las acciones sin permiso no existen en el DOM.
    expect(within(menu).queryByRole("menuitem", { name: "Nuevo gasto" })).toBeNull();
    expect(within(menu).queryByRole("menuitem", { name: "Pago a proveedor" })).toBeNull();
    expect(within(menu).getByText(/Sin favoritos/)).toBeInTheDocument();
  });

  it("sin acciones ni favoritos disponibles no pinta el botón", () => {
    render(
      <ToastProvider>
        <AccionesRapidasMenu
          variant="topbar"
          acciones={[]}
          favoritos={[]}
          porDefecto={[]}
          preferenciasIniciales={null}
        />
      </ToastProvider>,
    );
    expect(screen.queryByRole("button", { name: "Acciones rápidas" })).toBeNull();
  });

  it("las preferencias guardadas nunca muestran acciones ni favoritos sin permiso", async () => {
    const user = userEvent.setup();
    montar({
      preferenciasIniciales: {
        acciones: ["pago-proveedor", "consolidado"],
        favoritos: ["cartera-por-vencer", "estimados"],
      },
    });
    await abrirMenu(user);
    const menu = screen.getByRole("menu", { name: "Acciones rápidas" });
    expect(within(menu).getByRole("menuitem", { name: "Consolidado" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Estimados" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Pago a proveedor" })).toBeNull();
    expect(within(menu).queryByRole("menuitem", { name: "Cartera por vencer" })).toBeNull();
    expect(within(menu).queryByRole("menuitem", { name: "Cliente nuevo" })).toBeNull();
  });

  it("teclado: flechas recorren, Home/End saltan, Escape cierra y devuelve el foco", async () => {
    const user = userEvent.setup();
    montar();
    const trigger = screen.getByRole("button", { name: "Acciones rápidas" });
    trigger.focus();
    await user.keyboard("{ArrowDown}");
    const menu = screen.getByRole("menu", { name: "Acciones rápidas" });
    await waitFor(() => expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Cliente nuevo" })));

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Nuevo estimado" }));
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Recepción en China" }));
    await user.keyboard("{End}");
    expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Personalizar acciones rápidas" }));
    await user.keyboard("{Home}");
    expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Cliente nuevo" }));
    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Personalizar acciones rápidas" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("ArrowUp en el trigger abre enfocando la última opción; clic afuera cierra sin ejecutar", async () => {
    const user = userEvent.setup();
    montar();
    const trigger = screen.getByRole("button", { name: "Acciones rápidas" });
    trigger.focus();
    await user.keyboard("{ArrowUp}");
    const menu = screen.getByRole("menu", { name: "Acciones rápidas" });
    await waitFor(() =>
      expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Personalizar acciones rápidas" })),
    );
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("role=menu sólo contiene group, menuitem y separator (sin títulos, p ni hr crudos)", async () => {
    const user = userEvent.setup();
    montar();
    await abrirMenu(user);
    const menu = screen.getByRole("menu", { name: "Acciones rápidas" });
    expect(menu.querySelectorAll("h1,h2,h3,h4,h5,h6,p,hr")).toHaveLength(0);
    const roles = Array.from(menu.querySelectorAll("[role]")).map((el) => el.getAttribute("role"));
    expect(new Set(roles)).toEqual(new Set(["group", "menuitem", "separator"]));
    expect(within(menu).getAllByRole("group").every((g) => g.getAttribute("aria-label"))).toBe(true);
    const sinFavoritos = within(menu).getByRole("menuitem", { name: /Sin favoritos/ });
    expect(sinFavoritos).toHaveAttribute("aria-disabled", "true");
    expect(sinFavoritos).toHaveAttribute("tabindex", "-1");
  });

  it("en touch los controles internos del menú y del diálogo suben a 44 px en studio.css", () => {
    const css = readFileSync("app/studio/studio.css", "utf8");
    const bloque = css.slice(css.indexOf("@media (max-width: 767px), (pointer: coarse)"));
    expect(bloque).toContain(".studio-acciones-rapidas__trigger");
    expect(bloque).toContain(".studio-acciones-rapidas__item");
    expect(bloque).toContain(".studio-acciones-rapidas__check");
    expect(bloque).toContain(".studio-acciones-rapidas__control");
    expect(bloque).toContain(".studio-acciones-rapidas-dialog .studio-cerrar-panel");
    expect(bloque).toContain("min-height: 44px");
  });
});

describe("AccionesRapidasMenu · personalización y favoritos", () => {
  it("permite agregar, reordenar, quitar botones y marcar favoritos, y lo guarda en la cuenta", async () => {
    const user = userEvent.setup();
    montar();
    await abrirMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Personalizar acciones rápidas" }));

    // El menú se cierra y se abre el diálogo modal accesible.
    expect(screen.queryByRole("menu")).toBeNull();
    const dialog = screen.getByRole("dialog", { name: "Personalizar acciones rápidas" });
    expect(within(dialog).getByRole("button", { name: "Quitar Consolidado" })).toBeInTheDocument();

    // Agregar un botón que no venía por defecto.
    await user.click(within(dialog).getByRole("button", { name: "Agregar Invitación al Portal" }));
    await waitFor(() =>
      expect(guardar).toHaveBeenLastCalledWith({
        acciones: ["cliente-nuevo", "nuevo-estimado", "recepcion-cn", "consolidado", "invitacion-portal"],
        favoritos: [],
      }),
    );

    // Reordenar: subir Consolidado lo intercambia con Recepción en China.
    await user.click(within(dialog).getByRole("button", { name: "Subir Consolidado" }));
    await waitFor(() =>
      expect(guardar).toHaveBeenLastCalledWith({
        acciones: ["cliente-nuevo", "nuevo-estimado", "consolidado", "recepcion-cn", "invitacion-portal"],
        favoritos: [],
      }),
    );

    // Quitar un botón.
    await user.click(within(dialog).getByRole("button", { name: "Quitar Cliente nuevo" }));
    await waitFor(() =>
      expect(guardar).toHaveBeenLastCalledWith({
        acciones: ["nuevo-estimado", "consolidado", "recepcion-cn", "invitacion-portal"],
        favoritos: [],
      }),
    );

    // Marcar favoritos: dos pantallas disponibles.
    await user.click(within(dialog).getByRole("checkbox", { name: /Estimados/ }));
    await waitFor(() =>
      expect(guardar).toHaveBeenLastCalledWith({
        acciones: ["nuevo-estimado", "consolidado", "recepcion-cn", "invitacion-portal"],
        favoritos: ["estimados"],
      }),
    );
    await user.click(within(dialog).getByRole("checkbox", { name: /Clientes por revisar/ }));
    await waitFor(() =>
      expect(guardar).toHaveBeenLastCalledWith({
        acciones: ["nuevo-estimado", "consolidado", "recepcion-cn", "invitacion-portal"],
        favoritos: ["estimados", "clientes-por-revisar"],
      }),
    );

    // Listo cierra el diálogo y devuelve el foco al trigger del topbar.
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    expect(screen.queryByRole("dialog", { name: "Personalizar acciones rápidas" })).toBeNull();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Acciones rápidas" })),
    );

    // Al reabrir, el menú refleja los cambios optimistas.
    await abrirMenu(user);
    const menu = screen.getByRole("menu", { name: "Acciones rápidas" });
    const favoritos = within(menu).getByRole("group", { name: "Favoritos" });
    expect(within(favoritos).getByRole("menuitem", { name: "Estimados" })).toBeInTheDocument();
    expect(within(favoritos).getByRole("menuitem", { name: "Clientes por revisar" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Cliente nuevo" })).toBeNull();
  });

  it("Escape cierra la personalización y avisa si la cuenta no guarda", async () => {
    guardar.mockResolvedValueOnce({ error: "No se pudo guardar en tu usuario." });
    const user = userEvent.setup();
    montar();
    await abrirMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Personalizar acciones rápidas" }));
    const dialog = screen.getByRole("dialog", { name: "Personalizar acciones rápidas" });
    await user.click(within(dialog).getByRole("checkbox", { name: /Estimados/ }));
    expect(await screen.findByText(/El cambio quedó solo en esta sesión/)).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Personalizar acciones rápidas" })).toBeNull();
  });

  it("el orden elegido en Personalizar se renderiza tal cual al mover un botón entre secciones", async () => {
    const user = userEvent.setup();
    montar();
    await abrirMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Personalizar acciones rápidas" }));
    const dialog = screen.getByRole("dialog", { name: "Personalizar acciones rápidas" });
    // Inicial: Cliente nuevo (Crear), Nuevo estimado (Crear), Recepción en China (Recibir), Consolidado (Recibir).
    await user.click(within(dialog).getByRole("button", { name: "Subir Recepción en China" }));
    await user.click(within(dialog).getByRole("button", { name: "Subir Recepción en China" }));
    await waitFor(() =>
      expect(guardar).toHaveBeenLastCalledWith({
        acciones: ["recepcion-cn", "cliente-nuevo", "nuevo-estimado", "consolidado"],
        favoritos: [],
      }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await abrirMenu(user);
    const menu = screen.getByRole("menu", { name: "Acciones rápidas" });
    const nombres = within(menu)
      .getAllByRole("menuitem")
      .filter((el) => el.getAttribute("aria-disabled") !== "true")
      .map((el) => el.getAttribute("aria-label") ?? el.textContent?.trim());
    expect(nombres).toEqual([
      "Recepción en China",
      "Cliente nuevo",
      "Nuevo estimado",
      "Consolidado",
      "Personalizar acciones rápidas",
    ]);
  });

  it("la variante panel del dashboard comparte secciones, favoritos y personalización", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <AccionesRapidasMenu variant="panel" {...CONFIG} />
      </ToastProvider>,
    );
    expect(screen.getByRole("group", { name: "Crear" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Recibir" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Favoritos" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cliente nuevo" })).toHaveAttribute(
      "href",
      "/studio/clientes?nuevo=1",
    );
    await user.click(screen.getByRole("button", { name: "Personalizar acciones rápidas" }));
    expect(screen.getByRole("dialog", { name: "Personalizar acciones rápidas" })).toBeInTheDocument();
  });
});
