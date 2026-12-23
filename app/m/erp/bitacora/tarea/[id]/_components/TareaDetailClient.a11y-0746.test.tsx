/**
 * SDD-0746 · D8 + D9 — detalle de tarea en `/m/erp/bitacora/tarea/[id]`:
 * el ítem completado usa --ink-soft (no --ink-mute) y los enlaces del header
 * y del cierre llegan a 44px.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BitacoraTask } from "@/lib/studio/bitacora/bitacora-queries";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/m/erp/bitacora/tarea/demo",
}));

vi.mock("@/app/studio/(app)/bitacora/actions", () => ({
  moveTaskAction: vi.fn(),
  takeTaskAction: vi.fn(),
  toggleChecklistItemAction: vi.fn(),
}));

vi.mock("@/app/studio/(app)/bitacora/_components/TaskCollabSection", () => ({
  TaskCollabSection: () => <div data-testid="collab" />,
}));

vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

import { TareaDetailClient } from "./TareaDetailClient";

afterEach(cleanup);

const TASK: BitacoraTask = {
  id: "edededed-0000-4000-8000-000000000001",
  tenant_id: "33333333-3333-4333-8333-333333333333",
  meeting_id: null,
  titulo: "Tarea demo",
  descripcion: null,
  estado: "en_curso",
  prioridad: "media",
  tipo: "empleado",
  assigned_role: null,
  para_agente: false,
  client_id: null,
  responsable_nombre: null,
  due_date: null,
  orden: 0,
  completed_at: null,
  created_by: null,
  created_at: "2026-12-20T12:00:00.000Z",
  updated_at: "2026-12-20T12:00:00.000Z",
  assignees: [{ user_id: "11111111-1111-4111-8111-111111111111" }],
  checklist: [
    {
      id: "item-1",
      texto: "Paso demo 1",
      done: true,
      done_by: "11111111-1111-4111-8111-111111111111",
      done_at: "2026-12-21T12:00:00.000Z",
      orden: 1,
    },
    {
      id: "item-2",
      texto: "Paso demo 2",
      done: false,
      done_by: null,
      done_at: null,
      orden: 2,
    },
  ],
};

describe("SDD-0746 · TareaDetailClient", () => {
  it("el paso completado usa tinta secundaria legible sin depender solo del color", () => {
    render(
      <TareaDetailClient
        task={TASK}
        profiles={[
          {
            user_id: "11111111-1111-4111-8111-111111111111",
            display_name: "Persona Demo",
          },
        ]}
        myUserId="11111111-1111-4111-8111-111111111111"
        myRole="admin"
        canEdit
        tenantId={TASK.tenant_id}
        hoyISO="2026-12-23"
      />,
    );

    const hecho = screen.getByText("Paso demo 1");
    const boton = hecho.closest("button");
    expect(boton).not.toBeNull();
    expect(boton?.getAttribute("style")).toContain("color: var(--ink-soft)");
    expect(boton?.getAttribute("style")).not.toContain("var(--ink-mute)");
    // Señales no cromáticas del estado completado: tachado, check visual y
    // estado accesible del botón.
    expect(hecho.getAttribute("style")).toContain("line-through");
    expect(boton?.querySelector("svg")).not.toBeNull();
    expect(boton).toHaveAttribute("aria-pressed", "true");

    const pendiente = screen.getByText("Paso demo 2").closest("button");
    expect(pendiente).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Paso demo 2").getAttribute("style")).toContain("none");
  });

  it("el volver y el enlace al Studio miden al menos 44px", () => {
    render(
      <TareaDetailClient
        task={TASK}
        profiles={[]}
        myUserId="11111111-1111-4111-8111-111111111111"
        myRole="admin"
        canEdit
        tenantId={TASK.tenant_id}
        hoyISO="2026-12-23"
      />,
    );

    const volver = screen.getByRole("link", { name: "Volver a Hoy" });
    expect(volver.style.width).toBe("44px");
    expect(volver.style.height).toBe("44px");

    const studio = screen.getByRole("link", { name: /Editar en el Studio/ });
    expect(studio.style.minHeight).toBe("44px");
  });
});
