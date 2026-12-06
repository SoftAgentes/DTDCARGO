import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * SDD-0688 fase 10 · un botón que trabaja lo dice y no acepta un segundo clic
 * (BTN-01 v1.3 §5 y §9; objetivo 2 de Sam: «que no me deje oprimirlo cinco
 * veces»). Perfil, Academia y Reportar pago.
 *
 * Los dos clics van dentro de un mismo `act`: React todavía no pintó el
 * `disabled`, igual que un doble clic rápido en el navegador. Así lo que se mide
 * es el candado del componente, no el atributo. Con `useActionState`, un segundo
 * envío que se cuela queda en cola y corre al terminar el primero: por eso cada
 * caso resuelve la primera llamada y vuelve a contar.
 */

const h = vi.hoisted(() => ({
  removeAvatar: vi.fn(),
  removeBilling: vi.fn(),
  cancelRequest: vi.fn(),
  lesson: vi.fn(),
  report: vi.fn(),
}));

vi.mock("./(app)/perfil/avatar-actions", () => ({
  updateAvatarAction: vi.fn(async () => ({})),
  removeAvatarAction: (...a: unknown[]) => h.removeAvatar(...a),
}));
vi.mock("@/lib/portal/avatar-image", () => ({ prepareAvatar: vi.fn() }));
vi.mock("./(app)/perfil/billing-actions", () => ({
  setBillingKindAction: vi.fn(async () => ({})),
  saveBillingIdentityAction: vi.fn(async () => ({})),
  removeBillingIdentityAction: (...a: unknown[]) => h.removeBilling(...a),
}));
vi.mock("./(app)/perfil/actions", () => ({
  uploadCedulaPhotoAction: vi.fn(async () => ({})),
  updateMyProfileAction: vi.fn(async () => ({})),
  cancelDataChangeRequestAction: (...a: unknown[]) => h.cancelRequest(...a),
}));
vi.mock("./(app)/academia/actions", () => ({
  setLessonComplete: (...a: unknown[]) => h.lesson(...a),
}));
vi.mock("./(app)/facturas/[code]/reportar/actions", () => ({
  reportPaymentAction: (...a: unknown[]) => h.report(...a),
  cancelPaymentReportAction: vi.fn(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

const { AvatarEditor } = await import("./(app)/perfil/AvatarEditor");
const { BillingIdentityCard } = await import("./(app)/perfil/BillingIdentityCard");
const { DataChangeEditor } = await import("./(app)/perfil/DataChangeEditor");
const { CopyCodeButton } = await import("./(app)/perfil/CopyCodeButton");
const { MarkLessonButton } = await import("./(app)/academia/_components/MarkLessonButton");
const { PaymentReportForm } = await import("./(app)/facturas/[code]/reportar/PaymentReportForm");

afterEach(() => {
  cleanup();
  for (const f of Object.values(h)) f.mockReset();
});

function diferida<T>() {
  let resolver!: (v: T) => void;
  let rechazar!: (e: Error) => void;
  const promesa = new Promise<T>((a, b) => {
    resolver = a;
    rechazar = b;
  });
  return { promesa, resolver, rechazar };
}

function dobleClic(boton: HTMLElement) {
  act(() => {
    fireEvent.click(boton);
    fireEvent.click(boton);
  });
}

const EMPRESA = { kind: "empresa" as const, legalName: "Empresa Ficticia C.A.", doc: "J-00000000-0", fiscalAddress: null };
const SOLICITUD = {
  id: "solicitud-ficticia",
  tenantId: "t",
  clientId: "c",
  proposedName: "Nombre Ficticio Nuevo",
  proposedRif: null,
  proposedPhone: null,
  prevName: "Nombre Ficticio",
  prevRif: null,
  prevPhone: null,
  status: "pending" as const,
  source: "client" as const,
  submittedAt: "2026-09-01T10:00:00Z",
  reviewedAt: null,
  reviewedBy: null,
  reviewNote: null,
};
const CUPO = { limit: 3, applied: 1, reserved: 0, remaining: 2, available: true };

describe("Perfil · confirmaciones de dos pasos", () => {
  it("«Sí, quitar» la foto: un doble clic llama una vez, dice «Quitando…» y Cancelar espera", async () => {
    const pedido = diferida<Record<string, unknown>>();
    h.removeAvatar.mockReturnValueOnce(pedido.promesa).mockResolvedValue({ ok: true });
    render(<AvatarEditor name="Persona Ficticia" avatarUrl="https://storage.test/ficticia.jpg" />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar foto" }));

    dobleClic(screen.getByRole("button", { name: "Sí, quitar" }));

    expect(h.removeAvatar).toHaveBeenCalledTimes(1);
    const enCurso = screen.getByRole("button", { name: "Quitando…" });
    expect(enCurso).toBeDisabled();
    expect(enCurso).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();

    await act(async () => pedido.resolver({ ok: true, removed: true }));
    expect(h.removeAvatar).toHaveBeenCalledTimes(1);
  });

  it("«Sí, quitar» la empresa: un doble clic llama una vez y el error queda encima de los botones", async () => {
    const pedido = diferida<Record<string, unknown>>();
    h.removeBilling.mockReturnValueOnce(pedido.promesa);
    render(<BillingIdentityCard principalKind="persona" secondary={EMPRESA} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar empresa" }));

    dobleClic(screen.getByRole("button", { name: "Sí, quitar" }));

    expect(h.removeBilling).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Quitando…" })).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();

    await act(async () => pedido.resolver({ error: "Error ficticio al quitar." }));
    expect(h.removeBilling).toHaveBeenCalledTimes(1);
    const aviso = screen.getByRole("alert");
    expect(aviso).toHaveTextContent("Error ficticio al quitar.");
    const reintento = screen.getByRole("button", { name: "Sí, quitar" });
    expect(aviso.compareDocumentPosition(reintento) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // Tras el error el candado se abre: el reintento sale.
    h.removeBilling.mockResolvedValueOnce({ ok: true, done: "removed" });
    await act(async () => fireEvent.click(reintento));
    expect(h.removeBilling).toHaveBeenCalledTimes(2);
  });

  it("«Sí, cancelar» la solicitud: un doble clic llama una vez y anuncia que trabaja", async () => {
    const pedido = diferida<Record<string, unknown>>();
    h.cancelRequest.mockReturnValueOnce(pedido.promesa);
    render(
      <DataChangeEditor
        isEmpresa={false}
        current={{ name: "Nombre Ficticio", doc: "V-00000000", phone: "04120000000" }}
        openRequest={SOLICITUD}
        lastRejected={null}
        quota={CUPO}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /cancelar esta solicitud/i }));

    dobleClic(screen.getByRole("button", { name: "Sí, cancelar" }));

    expect(h.cancelRequest).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Cancelando…" })).toHaveAttribute("aria-busy", "true");

    await act(async () => pedido.resolver({ error: "Error ficticio al cancelar." }));
    expect(h.cancelRequest).toHaveBeenCalledTimes(1);
    const aviso = screen.getByRole("alert");
    const reintento = screen.getByRole("button", { name: "Sí, cancelar" });
    expect(aviso.compareDocumentPosition(reintento) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("Perfil · «Copiar código» (rescate de 49c5f6c19)", () => {
  it("un doble clic copia una vez, dice «Copiando…» y el éxito llega al resolver", async () => {
    const pedido = diferida<void>();
    const writeText = vi.fn().mockReturnValue(pedido.promesa);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<CopyCodeButton markbox="FICT-001" />);

    dobleClic(screen.getByRole("button"));

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith("FICT-001");
    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Copiando…");

    await act(async () => pedido.resolver());
    expect(screen.getByRole("status")).toHaveTextContent("Copiado");
  });

  it("sin portapapeles avisa en línea y deja el código seleccionado para copiarlo a mano", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    render(<CopyCodeButton markbox="FICT-001" />);

    await user.click(screen.getByRole("button", { name: "Copiar código" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Ctrl+C");
    const campo = screen.getByRole("textbox", { name: "Código para copiar manualmente" }) as HTMLInputElement;
    expect(campo).toHaveFocus();
    expect(campo).toHaveValue("FICT-001");
    expect(campo).toHaveAttribute("readonly");
  });
});

describe("Academia · «Marcar como completada» (rescate de 49c5f6c19)", () => {
  it("un doble clic guarda una vez; si la acción lanza, revierte y avisa encima del botón", async () => {
    const pedido = diferida<{ ok: boolean }>();
    h.lesson.mockReturnValueOnce(pedido.promesa);
    render(<MarkLessonButton courseId="curso-ficticio" lessonId="leccion-ficticia" initialDone={false} />);
    const boton = screen.getByRole("button");

    dobleClic(boton);

    expect(h.lesson).toHaveBeenCalledTimes(1);
    expect(h.lesson).toHaveBeenCalledWith("curso-ficticio", "leccion-ficticia", true);
    expect(boton).toBeDisabled();
    expect(boton).toHaveTextContent("Guardando…");

    await act(async () => pedido.rechazar(new Error("corte ficticio")));
    expect(boton).toHaveAttribute("aria-pressed", "false");
    const aviso = screen.getByRole("alert");
    expect(aviso).toHaveTextContent("Intenta de nuevo");
    expect(aviso.compareDocumentPosition(boton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // El candado se abrió: el reintento sale.
    h.lesson.mockResolvedValueOnce({ ok: true });
    await act(async () => fireEvent.click(boton));
    expect(h.lesson).toHaveBeenCalledTimes(2);
    expect(boton).toHaveAttribute("aria-pressed", "true");
  });

  it("un error que devuelve la acción se muestra tal cual, como antes", async () => {
    h.lesson.mockResolvedValueOnce({ ok: false, error: "Tu sesión expiró. Vuelve a entrar." });
    render(<MarkLessonButton courseId="curso-ficticio" lessonId="leccion-ficticia" initialDone />);
    await act(async () => fireEvent.click(screen.getByRole("button")));
    expect(screen.getByRole("alert")).toHaveTextContent("Tu sesión expiró. Vuelve a entrar.");
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
  });
});

describe("Reportar pago · el envío no sale dos veces (sin cambios de producto)", () => {
  it("un doble clic en «Reportar pago» llama una vez a la acción", async () => {
    const user = userEvent.setup();
    const pedido = diferida<Record<string, unknown>>();
    h.report.mockReturnValueOnce(pedido.promesa);
    render(<PaymentReportForm invoiceCode="FAC-FICTICIA" currency="USD" todayIso="2026-11-30" />);

    fireEvent.change(screen.getByLabelText("Monto pagado"), { target: { value: "150" } });
    const metodo = screen.getByLabelText("¿Cómo pagaste?") as HTMLSelectElement;
    fireEvent.change(metodo, { target: { value: metodo.options[1].value } });
    fireEvent.change(screen.getByLabelText("Fecha del pago"), { target: { value: "2026-11-29" } });
    const archivo = new File([new Uint8Array(16)], "comprobante.png", { type: "image/png" });
    const input = screen.getByLabelText("Comprobante") as HTMLInputElement;
    const nativeFiles = input.files!;
    await user.upload(input, archivo);
    // Mismo arreglo que `lib/portal/__tests__/payment-report-ui.test.tsx`
    // (`fillForm`): jsdom29 carece de DataTransfer y el FileList de fachada de
    // user-event no llega al FormData/validity nativo. Se completa el fixture
    // nativo (no se sustituye FormData ni ningún método).
    const implKey = (value: object) => Object.getOwnPropertySymbols(value).find((key) => key.description === "impl");
    const listKey = implKey(nativeFiles);
    const fileKey = implKey(archivo);
    if (!listKey || !fileKey) throw new Error("El fixture FileList de jsdom cambió; revisar sin simular FormData.");
    (Reflect.get(nativeFiles, listKey) as unknown[]).push(Reflect.get(archivo, fileKey));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files")!.set!.call(input, nativeFiles);
    expect(new FormData(input.form!).get("proof")).toBe(archivo);

    // Como en la prueba vecina, el envío va con `fireEvent.submit` (jsdom no
    // sincroniza la validez nativa de file). Los dos envíos en un mismo `act`
    // equivalen al doble clic: React aún no pintó el `disabled`.
    const form = input.form!;
    expect(screen.getByRole("button", { name: "Reportar pago" })).toHaveAttribute("type", "submit");
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(h.report).toHaveBeenCalledTimes(1);
    const enviado = h.report.mock.calls[0][2] as FormData;
    const boton = screen.getByRole("button", { name: "Enviando…" });
    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute("aria-busy", "true");

    await act(async () =>
      pedido.resolver({
        ok: true,
        receipt: {
          requestId: enviado.get("request_id"),
          reportId: enviado.get("report_id"),
          status: "reportado",
          cancelled: false,
        },
      }),
    );
    expect(h.report).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("Reporte registrado.");
  });
});
