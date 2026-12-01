/**
 * SDD-0719 §4.7 · Las cuatro pantallas del recorrido: Mis casos, Nuevo caso, Confirmación y
 * Detalle. Lo que el cliente ve, y lo que NO ve (el chat de antes no tiene caja de envío).
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COPY } from "@/lib/portal/soporte-casos/copy";
import type { CasoResumen, MensajeDelCaso } from "@/lib/portal/soporte-casos/lecturas";
import type { PortalThreadMessage } from "@/lib/portal/portal-conversation-queries";
import type { CasoNuevoState, RespuestaState } from "../actions";

const h = vi.hoisted(() => ({
  crear: vi.fn(),
  responder: vi.fn(),
  permiso: vi.fn(),
  quitar: vi.fn(),
  subidas: [] as { url: string; tipo: string; avanzar: (p: number) => void; terminar: (ok: boolean) => void; cancelada: boolean }[],
  refrescar: vi.fn(),
  router: { refresh: (...args: unknown[]) => h.refrescar(...args) },
}));

// `useActionKeepingDraft` usa `unstable_rethrow` y `unstable_isUnrecognizedActionError`: aquí
// ninguna acción lanza un redirect ni queda desactualizada, así que se dejan pasar.
vi.mock("next/navigation", () => ({
  // El router de Next es estable entre renders; el doble también.
  useRouter: () => h.router,
  unstable_rethrow: () => {},
  unstable_isUnrecognizedActionError: () => false,
}));
vi.mock("../actions", () => ({
  crearCasoAction: (prev: unknown, datos: FormData) => h.crear(prev, datos),
  responderCasoAction: (prev: unknown, datos: FormData) => h.responder(prev, datos),
  pedirPermisoDeSubidaAction: (pedido: unknown) => h.permiso(pedido),
  quitarArchivoAction: (pedido: unknown) => h.quitar(pedido),
}));
vi.mock("../_components/subir-al-deposito", () => ({
  subirAlDeposito: (url: string, _archivo: Blob, tipo: string, avanzar: (p: number) => void) => {
    let terminar: (ok: boolean) => void = () => {};
    const termina = new Promise<boolean>((resolver) => {
      terminar = resolver;
    });
    const subida = { url, tipo, avanzar, terminar, cancelada: false };
    h.subidas.push(subida);
    return {
      termina,
      cancelar: () => {
        subida.cancelada = true;
        terminar(false);
      },
    };
  },
}));

import { HiloDelCaso } from "../_components/HiloDelCaso";
import { MisCasos } from "../_components/MisCasos";
import { NuevoCasoForm } from "../_components/NuevoCasoForm";
import { ResponderCaso } from "../_components/ResponderCaso";
import { EtiquetaEstado, LineaDeAvance } from "../_components/piezas";

const WHATSAPP = "https://wa.me/580000000000";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const caso = (cambios: Partial<CasoResumen>): CasoResumen => ({
  id: "c1",
  codigo: "RC-2026-041",
  titulo: "Llegaron dos cajas menos",
  tipo: "faltante",
  estadoReclamo: "reportado",
  hiloId: "h1",
  estado: "recibido",
  creadoEn: "2026-11-28T14:00:00.000Z",
  ultimoMovimiento: "2026-12-01T14:00:00.000Z",
  cerradoEn: null,
  ...cambios,
});

const chat: PortalThreadMessage[] = [
  { id: "m1", direction: "in", body: "Hola, ¿cuándo llega mi carga?", authorName: null, sentAt: "2026-10-01T14:00:00.000Z" },
  { id: "m2", direction: "out", body: "Llega el viernes.", authorName: "Ana", sentAt: "2026-10-01T15:00:00.000Z" },
];

const archivo = (nombre: string, tipo: string, bytes = 2048) => new File([new Uint8Array(bytes)], nombre, { type: tipo });

let numero = 0;
beforeEach(() => {
  numero = 0;
  h.subidas.length = 0;
  h.crear.mockReset();
  h.responder.mockReset();
  h.quitar.mockReset().mockResolvedValue(undefined);
  h.refrescar.mockReset();
  h.permiso.mockReset().mockImplementation(async () => {
    numero += 1;
    return { ok: true, archivoId: `99999999-2222-4333-8444-00000000000${numero}`, url: `https://deposito.sintetico/subir/${numero}` };
  });
});
afterEach(cleanup);

describe("1 · Mis casos", () => {
  it("el aviso fijo va arriba, con el texto acordado y el enlace de WhatsApp", () => {
    const { container } = render(<MisCasos casos={[]} whatsapp={WHATSAPP} chatAnterior={[]} />);
    const aviso = container.querySelector("p")!;
    expect(aviso.textContent).toBe(
      "Soporte funciona por casos (tickets): cuéntanos el problema, adjunta las pruebas y te respondemos aquí. Si prefieres conversar, escríbenos por WhatsApp.",
    );
    const enlace = within(aviso).getByRole("link", { name: "escríbenos por WhatsApp" });
    expect(enlace).toHaveAttribute("href", WHATSAPP);
    expect(enlace).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("«Crear un caso» es la acción principal y lleva a su pantalla propia", () => {
    render(<MisCasos casos={[]} whatsapp={WHATSAPP} chatAnterior={[]} />);
    const crear = screen.getByRole("link", { name: "Crear un caso" });
    expect(crear).toHaveAttribute("href", "/portal/soporte/nuevo");
    expect(crear).toHaveClass("btn-primary");
  });

  it("cada caso muestra número, título, etiqueta de estado y fecha del último movimiento, y abre su detalle", () => {
    render(
      <MisCasos
        casos={[caso({}), caso({ id: "c2", codigo: "RC-2026-040", titulo: "Caja mojada", estado: "te_respondimos" })]}
        whatsapp={WHATSAPP}
        chatAnterior={[]}
      />,
    );
    const filas = screen.getAllByRole("listitem");
    expect(filas).toHaveLength(2);
    const primera = within(filas[0]);
    expect(primera.getByText("RC-2026-041")).toBeInTheDocument();
    expect(primera.getByText("Llegaron dos cajas menos")).toBeInTheDocument();
    expect(primera.getByText("Recibido")).toBeInTheDocument();
    expect(primera.getByText(/Último movimiento: 01 dic/)).toBeInTheDocument();
    expect(primera.getByRole("link")).toHaveAttribute("href", "/portal/soporte/caso/c1");
    expect(within(filas[1]).getByText("Te respondimos")).toBeInTheDocument();
  });

  it("un caso viejo sin título muestra su tipo", () => {
    render(<MisCasos casos={[caso({ titulo: null, tipo: "retraso", hiloId: null })]} whatsapp={WHATSAPP} chatAnterior={[]} />);
    expect(screen.getByText("Retraso")).toBeInTheDocument();
  });

  it("sin casos, el estado vacío dice qué hacer", () => {
    render(<MisCasos casos={[]} whatsapp={WHATSAPP} chatAnterior={[]} />);
    expect(screen.getByText(COPY.entrada.vacioTitulo)).toBeInTheDocument();
    expect(screen.getByText(COPY.entrada.vacioTexto)).toBeInTheDocument();
  });

  it("si no se pudieron leer, lo dice como error y no como «no tienes casos»", () => {
    render(<MisCasos casos={null} whatsapp={WHATSAPP} chatAnterior={[]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(COPY.entrada.noSePudoLeer);
    expect(screen.queryByText(COPY.entrada.vacioTitulo)).toBeNull();
  });
});

describe("Conversaciones anteriores (aceptación 13: el chat viejo se ve y no acepta mensajes)", () => {
  it("no aparece si el cliente nunca escribió", () => {
    render(<MisCasos casos={[]} whatsapp={WHATSAPP} chatAnterior={[]} />);
    expect(screen.queryByText("Conversaciones anteriores")).toBeNull();
  });

  it("aparece plegado, con el hilo de antes", () => {
    const { container } = render(<MisCasos casos={[]} whatsapp={WHATSAPP} chatAnterior={chat} />);
    const plegado = container.querySelector("details")!;
    expect(plegado).not.toHaveAttribute("open");
    expect(within(plegado).getByText("Conversaciones anteriores")).toBeInTheDocument();
    expect(within(plegado).getByText("Hola, ¿cuándo llega mi carga?")).toBeInTheDocument();
    expect(within(plegado).getByText("Llega el viernes.")).toBeInTheDocument();
  });

  it("SIN caja de envío: ni campo de texto, ni formulario, ni botón, en toda la pantalla", () => {
    const { container } = render(<MisCasos casos={[caso({})]} whatsapp={WHATSAPP} chatAnterior={chat} />);
    expect(container.querySelector("form")).toBeNull();
    expect(container.querySelector("textarea")).toBeNull();
    expect(container.querySelector("input")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/Enviar mensaje/i)).toBeNull();
  });
});

describe("la etiqueta y la línea de avance", () => {
  it("las cuatro etiquetas llevan icono además del texto", () => {
    const { container } = render(
      <>
        <EtiquetaEstado estado="recibido" />
        <EtiquetaEstado estado="en_revision" />
        <EtiquetaEstado estado="te_respondimos" />
        <EtiquetaEstado estado="cerrado" />
      </>,
    );
    for (const texto of ["Recibido", "En revisión", "Te respondimos", "Cerrado"]) {
      expect(screen.getByText(texto).closest(".badge-status")?.querySelector("svg")).not.toBeNull();
    }
    expect(container.innerHTML).not.toContain("wine");
  });

  it("Recibido → En revisión → Cerrado, y dice en texto cuál es el paso actual", () => {
    const { rerender } = render(<LineaDeAvance estado="recibido" />);
    const pasos = () => screen.getAllByRole("listitem");
    expect(screen.getByRole("list", { name: COPY.detalle.avance })).toBeInTheDocument();
    expect(pasos().map((p) => p.textContent)).toEqual([
      "1Recibido (paso actual)",
      "2En revisión (pendiente)",
      "3Cerrado (pendiente)",
    ]);
    expect(pasos()[0]).toHaveAttribute("aria-current", "step");

    rerender(<LineaDeAvance estado="te_respondimos" />);
    expect(pasos()[1]).toHaveAttribute("aria-current", "step");
    expect(pasos()[0].textContent).toContain("(completado)");

    rerender(<LineaDeAvance estado="cerrado" />);
    expect(pasos()[2]).toHaveAttribute("aria-current", "step");
    expect(pasos()[1].textContent).toContain("(completado)");
  });
});

describe("2 · Nuevo caso", () => {
  const envios = [{ id: "e1", code: "DTD-0001-0007" }];

  it("es un formulario de ticket con sus cinco campos y «Enviar caso»", () => {
    render(<NuevoCasoForm envios={envios} />);
    expect(screen.getByLabelText("¿Sobre qué es?")).toBeRequired();
    const titulo = screen.getByLabelText("Título");
    expect(titulo).toBeRequired();
    expect(titulo).toHaveAttribute("minlength", "3");
    expect(titulo).toHaveAttribute("maxlength", "120");
    expect(screen.getByLabelText(/^Envío/)).not.toBeRequired();
    expect(within(screen.getByLabelText(/^Envío/)).getByRole("option", { name: "DTD-0001-0007" })).toBeInTheDocument();
    const queEsto = screen.getByLabelText("¿Qué pasó?");
    expect(queEsto).toBeRequired();
    expect(queEsto).toHaveAttribute("maxlength", "2000");
    expect(screen.getByRole("group", { name: /Pruebas: fotos, PDF o video/ })).toBeInTheDocument();
    expect(screen.getByText(COPY.archivos.reglas)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar caso" })).toHaveClass("btn-primary");
  });

  it("sin envíos propios no ofrece el campo", () => {
    render(<NuevoCasoForm envios={[]} />);
    expect(screen.queryByLabelText(/^Envío/)).toBeNull();
  });

  it("llega con el número del caso anterior prellenado en la descripción", () => {
    render(<NuevoCasoForm envios={[]} descripcionInicial={COPY.nuevo.continuacion("RC-2026-012")} />);
    expect(screen.getByLabelText("¿Qué pasó?")).toHaveValue("Continuación del caso RC-2026-012: ");
  });

  async function llenar(usuario: ReturnType<typeof userEvent.setup>) {
    await usuario.selectOptions(screen.getByLabelText("¿Sobre qué es?"), "faltante");
    await usuario.type(screen.getByLabelText("Título"), "Llegaron dos cajas menos");
    await usuario.type(screen.getByLabelText("¿Qué pasó?"), "Esperaba 30 y llegaron 28.");
  }

  it("3 · al entrar, muestra la confirmación: «Recibimos tu caso», el número en grande y qué sigue", async () => {
    const usuario = userEvent.setup();
    h.crear.mockResolvedValue({ ok: true, casoId: "c9", codigo: "RC-2026-042" } satisfies CasoNuevoState);
    render(<NuevoCasoForm envios={[]} />);
    await llenar(usuario);
    await usuario.click(screen.getByRole("button", { name: "Enviar caso" }));

    const titulo = await screen.findByRole("heading", { name: "Recibimos tu caso" });
    expect(titulo).toHaveFocus();
    expect(screen.getByText("Este es tu número de caso")).toBeInTheDocument();
    expect(screen.getByText("RC-2026-042")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Qué sigue" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([...COPY.recibido.pasos]);
    expect(screen.getByRole("link", { name: "Ver mi caso" })).toHaveAttribute("href", "/portal/soporte/caso/c9");
    expect(screen.getByRole("link", { name: "Volver a mis casos" })).toHaveAttribute("href", "/portal/soporte");
    // El formulario le cedió el lugar.
    expect(screen.queryByRole("button", { name: "Enviar caso" })).toBeNull();
  });

  it("la confirmación no promete un plazo en horas", () => {
    const textos = [COPY.recibido.titulo, COPY.recibido.esteEsTuNumero, ...COPY.recibido.pasos].join(" ");
    expect(textos).not.toMatch(/\d+\s*(h|horas?|minutos?|días?)\b/i);
    expect(textos).toContain("horario de oficina");
  });

  it("manda el identificador del intento, y lo repite en el reintento después de un error", async () => {
    const usuario = userEvent.setup();
    h.crear.mockResolvedValueOnce({ error: COPY.errores.generico }).mockResolvedValueOnce({ ok: true, casoId: "c9", codigo: "RC-2026-042" });
    render(<NuevoCasoForm envios={[]} />);
    await llenar(usuario);
    await usuario.click(screen.getByRole("button", { name: "Enviar caso" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(COPY.errores.generico);
    // Lo escrito sigue ahí.
    expect(screen.getByLabelText("Título")).toHaveValue("Llegaron dos cajas menos");
    expect(screen.getByLabelText("¿Qué pasó?")).toHaveValue("Esperaba 30 y llegaron 28.");

    await usuario.click(screen.getByRole("button", { name: "Enviar caso" }));
    await screen.findByRole("heading", { name: "Recibimos tu caso" });
    const [primero, segundo] = h.crear.mock.calls.map((llamada) => (llamada[1] as FormData).get("request_id"));
    expect(primero).toMatch(UUID);
    expect(segundo).toBe(primero);
  });

  it("si la acción lanza (corte de red), no se pierde lo escrito y avisa que no se registrará dos veces", async () => {
    const usuario = userEvent.setup();
    h.crear.mockRejectedValue(new Error("red"));
    render(<NuevoCasoForm envios={[]} />);
    await llenar(usuario);
    await usuario.click(screen.getByRole("button", { name: "Enviar caso" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(COPY.nuevo.noSeConfirmo);
    expect(screen.getByLabelText("Título")).toHaveValue("Llegaron dos cajas menos");
  });

  it("el error de un campo queda enlazado al campo y recibe el foco", async () => {
    const usuario = userEvent.setup();
    h.crear.mockResolvedValue({ fieldErrors: { title: COPY.camposInvalidos.tituloLargo } });
    render(<NuevoCasoForm envios={[]} />);
    await llenar(usuario);
    await usuario.click(screen.getByRole("button", { name: "Enviar caso" }));
    const titulo = screen.getByLabelText("Título");
    await waitFor(() => expect(titulo).toHaveAttribute("aria-invalid", "true"));
    expect(titulo).toHaveAccessibleDescription(expect.stringContaining(COPY.camposInvalidos.tituloLargo));
    expect(titulo).toHaveFocus();
  });
});

describe("los archivos (PRG-01, UPL-01)", () => {
  const elegir = (archivos: File[]) => fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: archivos } });

  it("el selector acepta fotos, PDF y video, varios a la vez, y dice las reglas antes de elegir", () => {
    render(<NuevoCasoForm envios={[]} />);
    const selector = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(selector.multiple).toBe(true);
    expect(selector.accept).toContain("image/jpeg");
    expect(selector.accept.toLowerCase()).not.toMatch(/heic|heif/);
    expect(selector.accept).toContain("application/pdf");
    expect(selector.accept).toContain("video/mp4");
    expect(selector).toHaveAccessibleDescription(COPY.archivos.reglas);
    expect(selector).not.toHaveAttribute("name");
  });

  it("pide un permiso por archivo con el intento del formulario y muestra el avance real", async () => {
    render(<NuevoCasoForm envios={[]} />);
    elegir([archivo("caja.jpg", "image/jpeg", 4096)]);
    await waitFor(() => expect(h.subidas).toHaveLength(1));
    expect(h.permiso).toHaveBeenCalledWith({ intento: expect.stringMatching(UUID), tipo: "image/jpeg", peso: 4096 });
    expect(h.subidas[0]).toMatchObject({ url: "https://deposito.sintetico/subir/1", tipo: "image/jpeg" });

    act(() => h.subidas[0].avanzar(40));
    const barra = screen.getByRole("progressbar", { name: "Subida de caja.jpg" });
    expect(barra).toHaveAttribute("aria-valuenow", "40");
    expect(barra).toHaveAttribute("aria-valuemin", "0");
    expect(barra).toHaveAttribute("aria-valuemax", "100");
    expect(screen.getByText(/^Subiendo, 40 %/)).toBeInTheDocument();

    await act(async () => h.subidas[0].terminar(true));
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByText(/Listo para enviar/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("caja.jpg: listo para enviar.");
  });

  it("al enviar viajan los identificadores de los archivos listos, no los archivos", async () => {
    const usuario = userEvent.setup();
    h.crear.mockResolvedValue({ ok: true, casoId: "c9", codigo: "RC-2026-042" });
    render(<NuevoCasoForm envios={[]} />);
    elegir([archivo("caja.jpg", "image/jpeg")]);
    await waitFor(() => expect(h.subidas).toHaveLength(1));
    await act(async () => h.subidas[0].terminar(true));
    await usuario.selectOptions(screen.getByLabelText("¿Sobre qué es?"), "dano");
    await usuario.type(screen.getByLabelText("Título"), "Caja rota");
    await usuario.type(screen.getByLabelText("¿Qué pasó?"), "Llegó rota.");
    await usuario.click(screen.getByRole("button", { name: "Enviar caso" }));
    await screen.findByRole("heading", { name: "Recibimos tu caso" });

    const datos = h.crear.mock.calls[0][1] as FormData;
    expect(JSON.parse(String(datos.get("adjuntos")))).toEqual([{ id: "99999999-2222-4333-8444-000000000001", nombre: "caja.jpg" }]);
    expect([...datos.values()].some((valor) => valor instanceof File)).toBe(false);
    // El intento del permiso y el del envío son el mismo.
    expect(datos.get("request_id")).toBe((h.permiso.mock.calls[0][0] as { intento: string }).intento);
  });

  it("no deja enviar mientras un archivo sube, y lo dice", async () => {
    const usuario = userEvent.setup();
    render(<NuevoCasoForm envios={[]} />);
    elegir([archivo("video.mp4", "video/mp4")]);
    await waitFor(() => expect(h.subidas).toHaveLength(1));
    await usuario.selectOptions(screen.getByLabelText("¿Sobre qué es?"), "dano");
    await usuario.type(screen.getByLabelText("Título"), "Caja rota");
    await usuario.type(screen.getByLabelText("¿Qué pasó?"), "Llegó rota.");
    await usuario.click(screen.getByRole("button", { name: "Enviar caso" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(COPY.archivos.esperaSubidas);
    expect(h.crear).not.toHaveBeenCalled();
  });

  it("un tipo no permitido o un archivo muy pesado no se sube: queda en la lista con el motivo", async () => {
    render(<NuevoCasoForm envios={[]} />);
    elegir([archivo("animacion.gif", "image/gif"), archivo("enorme.pdf", "application/pdf", 10 * 1024 * 1024 + 1)]);
    expect(await screen.findByText(/No entró: ese tipo de archivo no se admite/)).toBeInTheDocument();
    expect(screen.getByText(/No entró: pesa más de 10 MB/)).toBeInTheDocument();
    expect(h.permiso).not.toHaveBeenCalled();
    expect(h.subidas).toHaveLength(0);
  });

  it("el segundo video y el sexto archivo no entran", async () => {
    render(<NuevoCasoForm envios={[]} />);
    elegir([archivo("uno.mp4", "video/mp4"), archivo("dos.mov", "video/quicktime")]);
    expect(await screen.findByText(/No entró: un mensaje lleva un solo video/)).toBeInTheDocument();
    elegir(["a", "b", "c", "d", "e"].map((n) => archivo(`${n}.pdf`, "application/pdf")));
    await waitFor(() => expect(screen.getAllByText(/No entró: un mensaje lleva hasta 5 archivos/)).toHaveLength(1));
    expect(h.permiso).toHaveBeenCalledTimes(5);
  });

  it("si la subida se corta, el archivo queda como fallido, se puede reintentar y bloquea el envío", async () => {
    const usuario = userEvent.setup();
    render(<NuevoCasoForm envios={[]} />);
    elegir([archivo("caja.jpg", "image/jpeg")]);
    await waitFor(() => expect(h.subidas).toHaveLength(1));
    await act(async () => h.subidas[0].terminar(false));
    expect(screen.getByText(/No se subió: se cortó la subida/)).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Volver a subir caja.jpg" }));
    await waitFor(() => expect(h.subidas).toHaveLength(2));
    await act(async () => h.subidas[1].terminar(true));
    expect(screen.getByText(/Listo para enviar/)).toBeInTheDocument();
  });

  it("quitar un archivo que sube cancela la subida; quitar uno ya subido lo borra del depósito", async () => {
    const usuario = userEvent.setup();
    render(<NuevoCasoForm envios={[]} />);
    elegir([archivo("uno.jpg", "image/jpeg"), archivo("dos.jpg", "image/jpeg")]);
    await waitFor(() => expect(h.subidas).toHaveLength(2));
    await act(async () => h.subidas[1].terminar(true));

    await usuario.click(screen.getByRole("button", { name: "Quitar uno.jpg" }));
    expect(h.subidas[0].cancelada).toBe(true);
    await usuario.click(screen.getByRole("button", { name: "Quitar dos.jpg" }));
    expect(h.quitar).toHaveBeenLastCalledWith({ intento: expect.stringMatching(UUID), archivoId: "99999999-2222-4333-8444-000000000002" });
    expect(screen.queryByText("uno.jpg")).toBeNull();
    expect(screen.queryByText("dos.jpg")).toBeNull();
  });

  it("lo que el servidor rechazó por contenido queda marcado con su motivo, y el resto del borrador sigue", async () => {
    const usuario = userEvent.setup();
    h.crear.mockResolvedValue({
      error: COPY.archivos.noEntraron,
      archivosRechazados: [{ id: "99999999-2222-4333-8444-000000000001", nombre: "foto.jpg", motivo: "tipo" }],
    } satisfies CasoNuevoState);
    render(<NuevoCasoForm envios={[]} />);
    elegir([archivo("foto.jpg", "image/jpeg")]);
    await waitFor(() => expect(h.subidas).toHaveLength(1));
    await act(async () => h.subidas[0].terminar(true));
    await usuario.selectOptions(screen.getByLabelText("¿Sobre qué es?"), "dano");
    await usuario.type(screen.getByLabelText("Título"), "Caja rota");
    await usuario.type(screen.getByLabelText("¿Qué pasó?"), "Llegó rota.");
    await usuario.click(screen.getByRole("button", { name: "Enviar caso" }));

    expect(await screen.findByText(/No entró: ese tipo de archivo no se admite/)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(COPY.archivos.noEntraron);
    expect(screen.getByLabelText("Título")).toHaveValue("Caja rota");
  });
});

describe("4 · Detalle: el hilo", () => {
  const mensajes: MensajeDelCaso[] = [
    {
      id: "m1", direccion: "in", cuerpo: "Faltan dos cajas.", autor: "Cliente", enviadoEn: "2026-12-01T14:00:00.000Z",
      archivos: [
        { id: "a1", nombre: "caja.jpg", tipo: "image/jpeg", clase: "foto", peso: 300000, vencido: false, url: "https://deposito.sintetico/leer/caja" },
        { id: "a2", nombre: "guia.pdf", tipo: "application/pdf", clase: "documento", peso: 2516582, vencido: false, url: "https://deposito.sintetico/leer/guia" },
      ],
    },
    {
      id: "m2", direccion: "out", cuerpo: "", autor: "Ana", enviadoEn: "2026-12-01T15:00:00.000Z",
      archivos: [
        { id: "a3", nombre: "recorrido.mp4", tipo: "video/mp4", clase: "video", peso: 20971520, vencido: false, url: "https://deposito.sintetico/leer/video" },
        { id: "a4", nombre: "viejo.pdf", tipo: "application/pdf", clase: "documento", peso: 1000, vencido: true, url: null },
      ],
    },
  ];

  it("muestra los mensajes y los archivos de los dos lados", () => {
    render(<HiloDelCaso mensajes={mensajes} />);
    expect(screen.getByText("Faltan dos cajas.")).toBeInTheDocument();
    expect(screen.getByText("Tú")).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });

  it("la foto se ve en el hilo; el PDF y el video se abren o descargan", () => {
    render(<HiloDelCaso mensajes={mensajes} />);
    expect(screen.getByRole("img", { name: "caja.jpg" })).toHaveAttribute("src", "https://deposito.sintetico/leer/caja");
    const pdf = screen.getByRole("link", { name: "Abrir guia.pdf" });
    expect(pdf).toHaveAttribute("href", "https://deposito.sintetico/leer/guia");
    expect(pdf).toHaveTextContent("2,4 MB");
    expect(screen.getByRole("link", { name: "Abrir recorrido.mp4" })).toHaveAttribute("href", "https://deposito.sintetico/leer/video");
    expect(screen.queryByRole("img", { name: "recorrido.mp4" })).toBeNull();
  });

  it("un archivo purgado dice «Archivo vencido» y no es un enlace (aceptación 14)", () => {
    render(<HiloDelCaso mensajes={mensajes} />);
    expect(screen.getByText("Archivo vencido")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /viejo\.pdf/ })).toBeNull();
  });

  it("un HEIC va como archivo para abrir: no todo navegador lo pinta", () => {
    render(
      <HiloDelCaso
        mensajes={[{ ...mensajes[0], archivos: [{ id: "h", nombre: "IMG_1.HEIC", tipo: "image/heic", clase: "foto", peso: 900000, vencido: false, url: "https://deposito.sintetico/leer/heic" }] }]}
      />,
    );
    expect(screen.getByRole("link", { name: "Abrir IMG_1.HEIC" })).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("4 · Detalle: la caja de respuesta", () => {
  it("abierto: campo de respuesta, «Adjuntar» y «Responder»", () => {
    render(<ResponderCaso casoId="c1" cerrado="abierto" />);
    expect(screen.getByLabelText("Tu respuesta")).toBeInTheDocument();
    expect(screen.getByText("Adjuntar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Responder" })).toHaveClass("btn-primary");
  });

  it("envía el caso, el texto, el intento y los archivos; al entrar, limpia la caja y refresca el hilo", async () => {
    const usuario = userEvent.setup();
    h.responder.mockResolvedValue({ ok: true } satisfies RespuestaState);
    render(<ResponderCaso casoId="c1" cerrado="abierto" />);
    await usuario.type(screen.getByLabelText("Tu respuesta"), "Sigue faltando una caja.");
    await usuario.click(screen.getByRole("button", { name: "Responder" }));
    await waitFor(() => expect(h.refrescar).toHaveBeenCalled());

    const datos = h.responder.mock.calls[0][1] as FormData;
    expect(datos.get("claim_id")).toBe("c1");
    expect(datos.get("body")).toBe("Sigue faltando una caja.");
    expect(datos.get("request_id")).toMatch(UUID);
    expect(datos.get("adjuntos")).toBe("[]");
    expect(screen.getByLabelText("Tu respuesta")).toHaveValue("");
  });

  it("el siguiente mensaje es otro intento", async () => {
    const usuario = userEvent.setup();
    // Cada respuesta de una Server Action es un objeto nuevo.
    h.responder.mockImplementation(async () => ({ ok: true }));
    render(<ResponderCaso casoId="c1" cerrado="abierto" />);
    for (const texto of ["Uno.", "Dos."]) {
      await usuario.type(screen.getByLabelText("Tu respuesta"), texto);
      await usuario.click(screen.getByRole("button", { name: "Responder" }));
      await waitFor(() => expect(screen.getByLabelText("Tu respuesta")).toHaveValue(""));
    }
    const [uno, dos] = h.responder.mock.calls.map((llamada) => (llamada[1] as FormData).get("request_id"));
    expect(uno).toMatch(UUID);
    expect(dos).toMatch(UUID);
    expect(dos).not.toBe(uno);
  });

  it("sin texto y sin archivos no envía, y dice qué falta", async () => {
    const usuario = userEvent.setup();
    render(<ResponderCaso casoId="c1" cerrado="abierto" />);
    await usuario.click(screen.getByRole("button", { name: "Responder" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(COPY.camposInvalidos.mensajeVacio);
    expect(h.responder).not.toHaveBeenCalled();
  });

  it("solo con un archivo, sin texto, sí envía", async () => {
    const usuario = userEvent.setup();
    h.responder.mockResolvedValue({ ok: true });
    render(<ResponderCaso casoId="c1" cerrado="abierto" />);
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [archivo("guia.pdf", "application/pdf")] } });
    await waitFor(() => expect(h.subidas).toHaveLength(1));
    await act(async () => h.subidas[0].terminar(true));
    await usuario.click(screen.getByRole("button", { name: "Responder" }));
    await waitFor(() => expect(h.responder).toHaveBeenCalled());
    expect(JSON.parse(String((h.responder.mock.calls[0][1] as FormData).get("adjuntos")))).toHaveLength(1);
  });

  it("si la respuesta falla, lo escrito sigue en la caja", async () => {
    const usuario = userEvent.setup();
    h.responder.mockResolvedValue({ error: COPY.errores.genericoRespuesta });
    render(<ResponderCaso casoId="c1" cerrado="abierto" />);
    await usuario.type(screen.getByLabelText("Tu respuesta"), "No lo pierdas.");
    await usuario.click(screen.getByRole("button", { name: "Responder" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(COPY.errores.genericoRespuesta);
    expect(screen.getByLabelText("Tu respuesta")).toHaveValue("No lo pierdas.");
  });

  it("cerrado dentro de los 7 días: la nota dice que responder lo reabre", () => {
    render(<ResponderCaso casoId="c1" cerrado="reabre" notaDeCierre={COPY.detalle.cerradoReabre("08 dic 2026")} />);
    expect(screen.getByText(/respóndenos hasta el 08 dic 2026 y lo reabrimos/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Responder" })).toBeInTheDocument();
  });

  it("cerrado fuera de plazo: no hay caja; se ofrece «Crear un caso nuevo» con el caso anterior", () => {
    render(<ResponderCaso casoId="c1" cerrado="fuera_de_plazo" />);
    expect(screen.queryByLabelText("Tu respuesta")).toBeNull();
    expect(screen.queryByRole("button", { name: "Responder" })).toBeNull();
    expect(screen.getByText(COPY.detalle.cerradoFueraDePlazo)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crear un caso nuevo" })).toHaveAttribute("href", "/portal/soporte/nuevo?anterior=c1");
  });

  it("si la base responde SC003 al enviar, la caja pasa a ese mismo estado", async () => {
    const usuario = userEvent.setup();
    h.responder.mockResolvedValue({ error: COPY.errores.fueraDePlazo, fueraDePlazo: true } satisfies RespuestaState);
    render(<ResponderCaso casoId="c1" cerrado="reabre" notaDeCierre="nota" />);
    await usuario.type(screen.getByLabelText("Tu respuesta"), "Llegué tarde.");
    await usuario.click(screen.getByRole("button", { name: "Responder" }));
    expect(await screen.findByRole("link", { name: "Crear un caso nuevo" })).toHaveAttribute("href", "/portal/soporte/nuevo?anterior=c1");
    expect(screen.queryByRole("button", { name: "Responder" })).toBeNull();
  });
});
