import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertLeadToClientAction, searchKommoContactsAction } from "../actions";
import { ConvertLeadDrawer } from "./ConvertLeadDrawer";

vi.mock("../actions", () => ({
  convertLeadToClientAction: vi.fn(),
  searchKommoContactsAction: vi.fn(),
}));
const transicion = vi.hoisted(() => ({cierre: undefined as Promise<void> | undefined}));
vi.mock("@/app/studio/_components/ui/ActionButton", async importOriginal => {
  const real = await importOriginal<typeof import("@/app/studio/_components/ui/ActionButton")>();
  return {...real, ActionButton: (props: Parameters<typeof real.ActionButton>[0]) => {
    const cierre = transicion.cierre;
    // Conserva el botón y useTransition reales. Solo los dos controles de
    // orden retienen la publicación del resultado después de doConvert;
    // los cinco casos originales ejecutan onAction sin esta adaptación.
    return <real.ActionButton {...props} onAction={cierre ? async () => {
      const resultado = await props.onAction();
      await cierre;
      return resultado;
    } : props.onAction} />;
  }};
});
const contact = { id: 7, name: "Contacto ficticio", email: "prueba@example.invalid", phone: "000" };
const converted = vi.fn();
function Fixture() {
  const [open, setOpen] = useState(false);
  return <><button type="button" onClick={() => setOpen(true)}>Abrir conversión</button>
    {open && <ConvertLeadDrawer lead={{ id: 42, name: "Lead ficticio" }} onClose={() => setOpen(false)} onConverted={(...args) => {converted(...args);setOpen(false);}} />}</>;
}
beforeEach(() => {
  vi.resetAllMocks();
  transicion.cierre = undefined;
  vi.mocked(searchKommoContactsAction).mockResolvedValue({ contacts: [contact] });
});
afterEach(cleanup);
async function open() {
  const user = userEvent.setup();render(<Fixture />);
  const trigger = screen.getByRole("button", {name:"Abrir conversión"});
  await user.click(trigger);
  const choice = await screen.findByRole("button", {name:/Contacto ficticio/});
  await user.click(choice);
  return {user,trigger,choice,submit:screen.getByRole("button",{name:/Convertir con/})};
}
async function botonParaReintentar() {
  return waitFor(() => {
    const button = screen.getByRole<HTMLButtonElement>("button", {name:/Convertir con/});
    expect(button).toBeEnabled();
    return button;
  });
}
describe("ConvertLeadDrawer: errores, reintento y cierre", () => {
  it.each(["devuelto", "rechazado"])("conserva selección y permite reintentar tras error %s", async mode => {
    const action = vi.mocked(convertLeadToClientAction);
    if(mode === "devuelto") action.mockResolvedValueOnce({error:"Conversión rechazada por validación"});
    else action.mockRejectedValueOnce(new Error("Detalle interno que no se debe exponer"));
    action.mockResolvedValueOnce({markbox:"DTD-PRUEBA",created:true});
    const {user,trigger,choice,submit} = await open();
    await user.click(submit);
    const text = mode === "devuelto" ? "Conversión rechazada por validación" : "No pudimos confirmar la conversión. Revisa si el lead ya quedó como cliente antes de reintentar.";
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent(text);
    expect(screen.queryByText("Detalle interno que no se debe exponer")).toBeNull();
    expect(choice).toHaveAttribute("aria-pressed","true");
    const retry = await botonParaReintentar();
    expect(screen.getByRole("button",{name:"Cancelar"})).toBeEnabled();expect(converted).not.toHaveBeenCalled();
    await user.click(retry);await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());
    expect(action).toHaveBeenCalledTimes(2);
    for(const call of action.mock.calls) expect(call).toEqual([42,{name:contact.name,email:contact.email,phone:contact.phone}]);
    expect(converted).toHaveBeenCalledExactlyOnceWith(42,"DTD-PRUEBA",true);expect(trigger).toHaveFocus();
  });
  it.each(["devuelto", "rechazado"])("recupera el botón tras error %s visible durante la transición", async mode => {
    type Resultado = Awaited<ReturnType<typeof convertLeadToClientAction>>;
    let resolver!: (value: Resultado) => void;
    let rechazar!: (reason: Error) => void;
    const pendiente = new Promise<Resultado>((resolve, reject) => {resolver=resolve;rechazar=reject;});
    const action = vi.mocked(convertLeadToClientAction);
    action.mockReturnValueOnce(pendiente);
    action.mockResolvedValueOnce({markbox:"DTD-PRUEBA",created:true});
    let liberarCierre!: () => void;
    transicion.cierre = new Promise<void>(resolve => {liberarCierre=resolve;});
    try {
    const {user,trigger,choice,submit} = await open();
    await user.click(submit);
    expect(submit).toHaveAttribute("aria-busy","true");
    expect(submit).toBeDisabled();
    expect(screen.getByRole("button",{name:"Cancelar"})).toBeDisabled();
    expect(action).toHaveBeenCalledTimes(1);
    expect(converted).not.toHaveBeenCalled();
    const text = mode === "devuelto" ? "Conversión rechazada por validación" : "No pudimos confirmar la conversión. Revisa si el lead ya quedó como cliente antes de reintentar.";
    await act(async () => {
      if (mode === "devuelto") resolver({error:text});
      else rechazar(new Error("Detalle interno que no se debe exponer"));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.getByRole("alert")).toBeVisible();
    expect(submit).toHaveAttribute("aria-busy","true");
    expect(submit).toBeDisabled();
    expect(screen.queryByRole("button",{name:/Convertir con/})).toBeNull();
    // Captura también el rechazo de la consulta antigua, sin dejar una
    // promesa sin manejar. No se espera únicamente la llamada al doble.
    const recuperacion = botonParaReintentar().then(boton => ({boton,error:undefined}), error => ({boton:undefined,error}));
    await act(async () => liberarCierre());
    const recuperado = await waitFor(() => {
      const button = screen.getByRole<HTMLButtonElement>("button",{name:/Convertir con/});
      expect(button).toBeEnabled();
      return button;
    });
    const resultado = await recuperacion;
    console.info("Control DOM de conversión", {modo:mode,errorDurantePending:true,productoRecuperado:!recuperado.disabled,esperaRecuperada:!resultado?.error});
    expect(resultado?.error).toBeUndefined();
    expect(resultado?.boton).toBe(recuperado);
    expect(recuperado).toHaveAttribute("aria-busy","false");
    expect(choice).toHaveAttribute("aria-pressed","true");
    expect(screen.queryByText("Detalle interno que no se debe exponer")).toBeNull();
    expect(converted).not.toHaveBeenCalled();
    await user.click(recuperado);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(action).toHaveBeenCalledTimes(2);
    for (const call of action.mock.calls) expect(call).toEqual([42,{name:contact.name,email:contact.email,phone:contact.phone}]);
    expect(converted).toHaveBeenCalledExactlyOnceWith(42,"DTD-PRUEBA",true);
    expect(trigger).toHaveFocus();
    } finally {
      try {
        await act(async () => {
          // Resolver otra vez es inocuo si ya terminó. Si la acción no arrancó,
          // queda cumplida y no se crea un rechazo sin consumidor.
          resolver({error:"Limpieza ficticia del control"});
          liberarCierre();
        });
      } finally {
        transicion.cierre = undefined;
      }
    }
  });
  it("doble clic produce un solo envío; pendiente bloquea cierres y éxito es único", async () => {
    let resolve!: (value: {markbox:string;created:boolean}) => void;
    vi.mocked(convertLeadToClientAction).mockReturnValueOnce(new Promise(r=>{resolve=r;}));
    const {user,trigger,submit} = await open();await user.dblClick(submit);
    expect(convertLeadToClientAction).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button",{name:"Cancelar"})).toBeDisabled();expect(screen.getByRole("button",{name:"Cerrar"})).toBeDisabled();
    await user.keyboard("{Escape}");expect(screen.getByRole("dialog")).toBeVisible();
    await act(async()=>resolve({markbox:"DTD-PRUEBA",created:false}));
    await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());expect(converted).toHaveBeenCalledExactlyOnceWith(42,"DTD-PRUEBA",false);expect(trigger).toHaveFocus();
  });
  it.each(["Cancelar","Escape"])("%s después de rechazo conserva el retorno de foco", async close => {
    vi.mocked(convertLeadToClientAction).mockRejectedValueOnce(new Error("Red ficticia"));
    const {user,trigger,submit} = await open();await user.click(submit);
    await waitFor(()=>expect(screen.getByRole("button",{name:"Cancelar"})).toBeEnabled());
    if(close === "Cancelar") await user.click(screen.getByRole("button",{name:"Cancelar"}));else await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();expect(trigger).toHaveFocus();expect(converted).not.toHaveBeenCalled();
  });
});
