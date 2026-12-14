/**
 * SDD-0603 · tramo 5b: el extracto de Conciliación se abre y se cierra con un
 * control real, «Abrir»/«Cerrar», que es la única parada de teclado de la fila,
 * dice qué abre y expone su estado con aria-expanded. El extracto abierto se
 * marca con tinta (contorno y botón oscuro), no con vino.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BankStatement, StatementActionState } from "@/lib/studio/accounting/bank-statement-types";
import type { Account } from "@/lib/studio/account-types";

const dobles = vi.hoisted(() => ({
  crearExtracto: vi.fn(),
  router: { refresh: vi.fn() },
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), show: vi.fn() },
}));

vi.mock("@/app/studio/(app)/contabilidad/reconcile-actions", () => ({
  setLineStatus: vi.fn(),
  matchLine: vi.fn(),
  createStatement: dobles.crearExtracto,
  addLines: vi.fn(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => dobles.toast,
}));

vi.mock("next/navigation", () => ({ useRouter: () => dobles.router }));

import { ConciliacionTab } from "../_components/ConciliacionTab";
import { StatementDrawer } from "../_components/StatementDrawer";

function extracto(i: number): BankStatement {
  return {
    id: `st-${i}`, tenant_id: "t", account_id: "a", period_label: `2026-0${i}`,
    period_start: null, period_end: null, bank_name: "Banco de prueba", statement_ref: null,
    opening_balance: 0, closing_balance: 0, currency: "USD", status: "open", notes: null,
    created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    account_code: "1.1.1.01", account_name: "Banco", lines: [],
  };
}

const EXTRACTOS = [extracto(1), extracto(2)];
const pintar = (activo: BankStatement | null = null) =>
  render(
    <ConciliacionTab
      statements={EXTRACTOS}
      activeStatement={activo}
      bankAccounts={[]}
      candidates={[]}
      showCreate={false}
      onCloseCreate={() => {}}
    />,
  );

afterEach(cleanup);

describe("ConciliacionTab · «Abrir» en el extracto (SDD-0603, tramo 5b)", () => {
  it("cada extracto trae «Abrir» como secundario de tabla, con nombre que dice qué abre", () => {
    pintar();
    const enlaces = screen.getAllByRole("link", { name: /^Abrir extracto / });
    expect(enlaces).toHaveLength(EXTRACTOS.length);
    for (const [i, a] of enlaces.entries()) {
      expect(a.getAttribute("aria-label")).toBe(`Abrir extracto ${EXTRACTOS[i].period_label} · 1.1.1.01`);
      expect(a.textContent).toBe("Abrir");
      expect(a.className.split(" ")).toEqual(
        expect.arrayContaining(["studio-btn", "studio-btn-ghost", "studio-btn-sm"]),
      );
      expect(a.getAttribute("href")).toBe(`/studio/contabilidad?tab=conciliacion&extracto=${EXTRACTOS[i].id}`);
      expect(a.getAttribute("aria-expanded")).toBe("false");
      expect(a.tabIndex).toBe(0);
    }
  });

  it("la fila sigue abriendo con el ratón, pero sale del Tab: una sola parada por fila", () => {
    pintar();
    const fila = screen.getByText("2026-01").closest("a")!;
    expect(fila.tabIndex).toBe(-1);
    expect(fila.getAttribute("href")).toBe("/studio/contabilidad?tab=conciliacion&extracto=st-1");
  });

  it("el abierto se cierra desde su control, como hoy: «Cerrar», aria-expanded y enlace que lo cierra", () => {
    pintar(EXTRACTOS[1]);
    const abierto = screen.getByRole("link", { name: "Cerrar extracto 2026-02 · 1.1.1.01" });
    expect(abierto.textContent).toBe("Cerrar");
    expect(abierto.getAttribute("aria-expanded")).toBe("true");
    expect(abierto.getAttribute("href")).toBe("/studio/contabilidad?tab=conciliacion");
    expect(abierto.tabIndex).toBe(0);
    expect(screen.queryByRole("link", { name: /^Abrir extracto 2026-02/ })).toBeNull();
  });

  it("el abierto se marca con tinta: botón oscuro y contorno de control, sin vino", () => {
    pintar(EXTRACTOS[1]);
    const abierto = screen.getByRole("link", { name: "Cerrar extracto 2026-02 · 1.1.1.01" });
    expect(abierto.className.split(" ")).toContain("studio-btn-dark");
    const otro = screen.getByRole("link", { name: "Abrir extracto 2026-01 · 1.1.1.01" });
    expect(otro.className.split(" ")).toContain("studio-btn-ghost");
    expect(otro.getAttribute("aria-expanded")).toBe("false");

    const fila = abierto.closest('[data-row-id="st-2"]') as HTMLElement;
    expect(fila.getAttribute("data-active")).toBe("true");
    expect(fila.style.border).toContain("var(--ctl-border)");
    expect(fila.style.background).toBe("var(--bg-surface)");
    expect(fila.outerHTML).not.toMatch(/--wine/);
    // La fila del abierto conserva su comportamiento: con el ratón lo cierra.
    expect(screen.getByText("2026-02").closest("a")!.getAttribute("href")).toBe("/studio/contabilidad?tab=conciliacion");
  });
});


const BANCO: Account = {
  id: "a", tenant_id: "t", code: "1.1.1.01", name: "Banco de prueba",
  type: "A", parent_id: null, qbo_type: "Bank", subtype: null, is_postable: true,
  notes: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};

it("mantiene el alta pendiente al aparecer el primer extracto y cierra al recibir el éxito", async () => {
  let responder: (estado: StatementActionState) => void = () => {};
  dobles.crearExtracto.mockImplementationOnce(() => new Promise<StatementActionState>((resolve) => {
    responder = resolve;
  }));

  function Vista({ extractos }: { extractos: BankStatement[] }) {
    const [abierto, setAbierto] = useState(true);
    return (
      <ConciliacionTab
        statements={extractos}
        activeStatement={null}
        bankAccounts={[BANCO]}
        candidates={[]}
        showCreate={abierto}
        onCloseCreate={() => setAbierto(false)}
      />
    );
  }

  const vista = render(<Vista extractos={[]} />);
  expect(screen.getByText("Aún no hay extractos cargados.")).toBeVisible();
  const cajon = screen.getByRole("dialog", { name: "Cargar extracto" });
  fireEvent.change(within(cajon).getByLabelText(/Cuenta banco/), { target: { value: BANCO.id } });
  fireEvent.change(within(cajon).getByLabelText("Descripción movimiento 1"), {
    target: { value: "Abono ficticio" },
  });
  fireEvent.change(within(cajon).getByLabelText("Monto movimiento 1"), { target: { value: "40" } });
  const enviar = within(cajon).getByRole("button", { name: "Cargar extracto" });
  expect(enviar).toBeEnabled();
  fireEvent.click(enviar);
  await waitFor(() => expect(dobles.crearExtracto).toHaveBeenCalledTimes(1));

  vista.rerender(<Vista extractos={[EXTRACTOS[0]]} />);
  const cajonTrasActualizar = screen.getByRole("dialog", { name: "Cargar extracto" });
  expect(screen.getByRole("link", { name: /^Abrir extracto 2026-01/ })).toBeVisible();
  await act(async () => { responder({ ok: true, createdId: EXTRACTOS[0].id }); });

  expect.soft(cajonTrasActualizar).toBe(cajon);
  expect.soft(dobles.toast.success).toHaveBeenCalledWith("Extracto cargado");
  expect(dobles.router.refresh).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog", { name: "Cargar extracto" })).toBeNull();
  expect(dobles.crearExtracto).toHaveBeenCalledTimes(1);
});


describe("Fecha y período del extracto en Caracas", () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    ["cambio de día", "2026-12-14T03:58:00Z", "13/12/2026", "12/2026"],
    ["cambio de mes", "2027-01-01T03:57:00Z", "31/12/2026", "12/2026"],
  ])("usa el calendario de Caracas antes del %s y conserva el texto ingresado",
    (_caso, instante, fecha, periodo) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(instante));
      const cerrar = vi.fn();
      const vista = render(<StatementDrawer bankAccounts={[BANCO]} onClose={cerrar} />);
      const fechaMovimiento = screen.getByLabelText("Fecha movimiento 1");
      const periodoExtracto = screen.getByLabelText(/Período/);

      expect.soft(fechaMovimiento).toHaveValue(fecha);
      expect.soft(periodoExtracto).toHaveValue(periodo);

      fireEvent.change(fechaMovimiento, { target: { value: "02/11/2026" } });
      fireEvent.change(periodoExtracto, { target: { value: "11/2026" } });
      vi.setSystemTime(new Date(new Date(instante).getTime() + 5 * 60 * 1000));
      vista.rerender(<StatementDrawer bankAccounts={[BANCO]} onClose={cerrar} />);

      expect(fechaMovimiento).toHaveValue("02/11/2026");
      expect(periodoExtracto).toHaveValue("11/2026");
    },
  );
});
