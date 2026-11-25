import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { MarkLessonButton } from "./(app)/academia/_components/MarkLessonButton";
import { CopyCodeButton } from "./(app)/perfil/CopyCodeButton";
const action = vi.hoisted(() => vi.fn());
vi.mock("./(app)/academia/actions", () => ({ setLessonComplete: action }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); action.mockReset(); });
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((a,b) => { resolve=a; reject=b; });
  return { promise, resolve, reject };
}
for (const initialDone of [false, true]) for (const rejection of [false, true]) {
  it(`lección inicial ${initialDone}: revierte ${rejection ? "rechazo" : "resultado fallido"} y reintenta`, async () => {
    const request = deferred<{ok:boolean; error?:string}>();
    action.mockReturnValueOnce(request.promise).mockResolvedValue({ok:true});
    render(<section aria-label="Lección ficticia"><MarkLessonButton courseId="curso-ficticio" lessonId="leccion-ficticia" initialDone={initialDone}/></section>);
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("aria-pressed", String(initialDone));
    act(() => { fireEvent.click(button); fireEvent.click(button); });
    expect(action).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledWith("curso-ficticio", "leccion-ficticia", !initialDone);
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Guardando");
    await act(async () => { if(rejection) request.reject(Error("DETALLE INTERNO")); else request.resolve({ok:false,error:"DETALLE INTERNO"}); });
    expect(screen.getByRole("region",{name:"Lección ficticia"})).toBeInTheDocument();
    expect(button).toHaveAttribute("aria-pressed", String(initialDone));
    expect(screen.getByRole("alert")).toHaveTextContent("Intenta de nuevo");
    expect(screen.queryByText(/DETALLE INTERNO/)).toBeNull();
    await act(async () => { fireEvent.click(button); });
    expect(action).toHaveBeenCalledTimes(2);
    expect(button).toHaveAttribute("aria-pressed", String(!initialDone));
    expect(screen.queryByRole("alert")).toBeNull();
    await act(async () => { fireEvent.click(button); });
    expect(button).toHaveAttribute("aria-pressed", String(initialDone));
    expect(action).toHaveBeenCalledTimes(3);
  });
}
for (const absent of [false,true]) it(`clipboard ${absent ? "ausente" : "denegado"}: copia manual accesible y reintento`, async () => {
  const user = userEvent.setup();
  const writeText=vi.fn().mockRejectedValueOnce(Error("interno")).mockResolvedValue(undefined);
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:absent?undefined:{writeText}});
  render(<CopyCodeButton markbox="FICT-001"/>);
  await user.tab(); await user.keyboard("{Enter}");
  const input=screen.getByRole("textbox",{name:"Código para copiar manualmente"}) as HTMLInputElement;
  expect(input).toHaveFocus(); expect(input).toHaveValue("FICT-001");
  expect(input.selectionStart).toBe(0); expect(input.selectionEnd).toBe(8);
  expect(input).toHaveAttribute("readonly");
  expect(screen.getByRole("alert")).toHaveTextContent("Ctrl+C");
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText}});
  writeText.mockReset().mockResolvedValue(undefined);
  await user.tab(); await user.keyboard("{Enter}");
  expect(screen.getByRole("status")).toHaveTextContent("Copiado");
  expect(writeText).toHaveBeenCalledTimes(1);
  expect(writeText).toHaveBeenCalledWith("FICT-001");
});
it("copia: éxito solo al resolver, un gesto en espera y sincronización del código", async () => {
  const request=deferred<void>(); const writeText=vi.fn().mockReturnValue(request.promise);
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText}});
  const view=render(<CopyCodeButton markbox="FICT-001"/>);
  expect(screen.getByRole("button")).toHaveTextContent("Copiar código");
  act(() => { fireEvent.click(screen.getByRole("button")); fireEvent.click(screen.getByRole("button")); });
  expect(writeText).toHaveBeenCalledTimes(1); expect(writeText).toHaveBeenCalledWith("FICT-001");
  expect(screen.getByRole("button")).toBeDisabled(); expect(screen.getByRole("status")).toHaveTextContent("Copiando");
  view.rerender(<CopyCodeButton markbox="FICT-002"/>);
  await act(async () => { request.resolve(); });
  expect(screen.getByRole("status")).toHaveTextContent("Copiar código");
  writeText.mockReset().mockResolvedValue(undefined);
  await act(async () => { fireEvent.click(screen.getByRole("button")); });
  expect(writeText).toHaveBeenLastCalledWith("FICT-002"); expect(screen.getByRole("status")).toHaveTextContent("Copiado");
  expect(writeText).toHaveBeenCalledTimes(1);
  expect(writeText).toHaveBeenCalledWith("FICT-002");
});
