/**
 * SDD-0688 fase 3 · CourseEditorDrawer: vigencia de cargas y foco de respaldo.
 *
 * - Un refresco tras cerrar un sub-panel no vuelve a «Cargando…»: el activador
 *   sigue en pantalla mientras llega el árbol nuevo.
 * - Si llegan dos respuestas fuera de orden, solo vale la más reciente.
 * - Si el árbol nuevo ya no trae el control enfocado, el foco vuelve al editor
 *   en lugar de quedarse en `body`.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CourseTree } from "@/lib/studio/academia/types";

const m = vi.hoisted(() => ({
  cargas: [] as Array<(arbol: unknown) => void>,
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: vi.fn() }) }));
vi.mock("@/app/studio/(app)/academia/actions", () => ({
  loadCourseEditorTreeAction: () => new Promise((resolve) => { m.cargas.push(resolve); }),
  createCourseAction: vi.fn(),
  updateCourseAction: vi.fn(),
  createModuleAction: vi.fn(),
  updateModuleAction: vi.fn(),
  createLessonAction: vi.fn(),
  updateLessonAction: vi.fn(),
}));

import { CourseEditorDrawer } from "../CourseEditorDrawer";

const fecha = "2026-11-30T00:00:00Z";
function arbol(summary: string): CourseTree {
  return {
    id: "curso-ficticio",
    tenant_id: "tenant-ficticio",
    slug: "curso-ficticio",
    title: "Curso ficticio",
    tier: "inicial",
    summary,
    level: null,
    service_key: null,
    status: "borrador",
    sort: 0,
    cover_path: null,
    created_at: fecha,
    updated_at: fecha,
    modules: [],
  };
}

async function responder(indice: number, valor: CourseTree | null) {
  await act(async () => { m.cargas[indice](valor); });
}

/** Abre «Editar curso» y lo cierra con Cancelar: dispara un refresco del árbol. */
function editarYCancelar() {
  fireEvent.click(screen.getByRole("button", { name: "Editar curso" }));
  expect(screen.getAllByRole("dialog")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
}

beforeEach(() => {
  m.cargas.length = 0;
  m.refresh.mockReset();
});
afterEach(cleanup);

describe("SDD-0688: CourseEditorDrawer conserva la carga vigente", () => {
  it("refresca sin volver a «Cargando…» y descarta la respuesta vieja", async () => {
    render(<CourseEditorDrawer courseId="curso-ficticio" onClose={vi.fn()} />);
    expect(m.cargas).toHaveLength(1);
    await responder(0, arbol("Resumen inicial"));
    expect(screen.getByText("Resumen inicial")).toBeInTheDocument();

    editarYCancelar();
    expect(m.cargas).toHaveLength(2);
    expect(m.refresh).toHaveBeenCalledOnce();
    // El activador sigue en pantalla mientras llega el árbol nuevo.
    expect(screen.queryByText("Cargando…")).toBeNull();
    expect(screen.getByRole("button", { name: "Editar curso" })).toBeInTheDocument();

    editarYCancelar();
    expect(m.cargas).toHaveLength(3);

    await responder(2, arbol("Resumen nuevo"));
    expect(screen.getByText("Resumen nuevo")).toBeInTheDocument();
    await responder(1, arbol("Resumen viejo"));
    expect(screen.queryByText("Resumen viejo")).toBeNull();
    expect(screen.getByText("Resumen nuevo")).toBeInTheDocument();
  });

  it("si el árbol nuevo ya no trae el control enfocado, el foco vuelve al editor", async () => {
    render(<CourseEditorDrawer courseId="curso-ficticio" onClose={vi.fn()} />);
    await responder(0, arbol("Resumen inicial"));
    editarYCancelar();
    // El navegador suelta el foco a `body` cuando el nodo enfocado sale del DOM;
    // aquí se reproduce a mano para no depender de cómo lo modela jsdom.
    (document.activeElement as HTMLElement | null)?.blur();
    expect(document.activeElement).toBe(document.body);

    await responder(1, null);
    expect(screen.getByText("No se pudo cargar el curso.")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveFocus();
  });

  it("una carga que llega después de cerrar el editor no lo reabre ni falla", async () => {
    const { unmount } = render(<CourseEditorDrawer courseId="curso-ficticio" onClose={vi.fn()} />);
    unmount();
    await responder(0, arbol("Resumen tardío"));
    expect(screen.queryByText("Resumen tardío")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
