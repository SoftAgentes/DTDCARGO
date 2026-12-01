/**
 * SDD-0719 §4.8 · Las tres pantallas de Soporte con el interruptor apagado y encendido.
 *
 * Regla madre: con `soporte_casos` APAGADO la entrada de Soporte es la de hoy (casos viejos,
 * chat con su caja de envío) y las rutas nuevas responden 404, como hoy. ENCENDIDO, la entrada
 * es «Mis casos», el chat viejo queda sin caja, y el detalle de un caso solo existe si el caso
 * sale de `portal_casos_listar` para la sesión: con el id de otro cliente es un 404 y no se lee
 * ningún hilo ni se firma ningún archivo.
 *
 * Los componentes hijos son marcadores: aquí se prueba qué pantalla se arma, no cómo se ve
 * (eso está en `componentes.test.tsx`).
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CasoResumen } from "@/lib/portal/soporte-casos/lecturas";
import type { PortalThreadMessage } from "@/lib/portal/portal-conversation-queries";

const h = vi.hoisted(() => ({
  encendido: false,
  principal: { userId: "u", tenantId: "t1", client: { id: "cli-a", markbox: "MB-A", name: "Cliente A" } } as unknown,
  casos: [] as unknown[] | null,
  chat: [] as unknown[],
  chatViejo: [] as unknown[],
  bloqueado: false,
  leerHilo: vi.fn(),
  listarCasos: vi.fn(),
  misCasos: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (destino: string) => {
    throw new Error(`NEXT_REDIRECT ${destino}`);
  },
  useRouter: () => ({ refresh: () => {} }),
}));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ sesion: true }) }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ admin: true }) }));
vi.mock("@/lib/portal/portal-queries", () => ({
  getPortalClient: async () => ({ id: "cli-a", name: "Cliente A", markbox: "MB-A" }),
  getPortalClientPrincipal: async () => h.principal,
  getPortalAdvisor: async () => null,
  listMyShipments: async () => [{ id: "e1", code: "DTD-0001-0007" }],
  getProfileCompleteness: async () => ({ bloqueado: h.bloqueado }),
}));
vi.mock("@/lib/portal/verify-gate", () => ({
  isModuleLocked: (_modulo: string, perfil: { bloqueado: boolean }) => perfil.bloqueado,
}));
vi.mock("@/lib/portal/portal-claims", () => ({ listMyClaims: async () => [] }));
vi.mock("@/lib/studio/reclamos/claim-evidence", () => ({ listClaimEvidence: async () => new Map() }));
vi.mock("@/lib/portal/portal-conversation-queries", () => ({
  getPortalThread: async () => h.chat,
  // «Conversaciones anteriores» lee toda la historia, sin la ventana de 90 días.
  getPortalChatAnterior: async () => [...h.chat, ...h.chatViejo],
  getPortalConversationId: async () => (h.chat.length > 0 ? "hilo-chat" : null),
  listPortalConversationDigests: async () => [],
}));
vi.mock("@/lib/portal/soporte-casos/interruptor", () => ({
  soporteCasosEncendido: async () => h.encendido,
}));
vi.mock("@/lib/portal/soporte-casos/lecturas", () => ({
  listarMisCasos: async () => {
    h.listarCasos();
    return { casos: h.casos, error: null };
  },
  leerHiloDelCaso: async (...args: unknown[]) => {
    h.leerHilo(...args);
    return [];
  },
}));
vi.mock("@/lib/portal/soporte-casos/deposito", () => ({ depositoDeSupabase: () => ({ deposito: true }) }));

// Marcadores de los hijos (cada fábrica arma el suyo: `vi.mock` sube por encima de todo).
vi.mock("../../reclamos/_components/PortalClaims", () => ({ PortalClaims: () => <div data-testid="casos-de-hoy" /> }));
vi.mock("../../mensajes/PortalMessageForm", () => ({ PortalMessageForm: () => <div data-testid="caja-del-chat" /> }));
vi.mock("../../../_components/PortalChatLive", () => ({
  PortalChatLive: ({ conversationId }: { conversationId: string | null }) => (
    <div data-testid="en-vivo" data-hilo={conversationId ?? ""} />
  ),
}));
vi.mock("@/app/portal/_components/PortalChatLive", () => ({
  PortalChatLive: ({ conversationId }: { conversationId: string | null }) => (
    <div data-testid="en-vivo" data-hilo={conversationId ?? ""} />
  ),
}));
vi.mock("../../../_components/PortalPushOptIn", () => ({ PortalPushOptIn: () => <div data-testid="avisos" /> }));
vi.mock("../../_components/PortalVerifyGate", () => ({ PortalVerifyGate: () => <div data-testid="gate" /> }));
vi.mock("../_components/MisCasos", () => ({
  MisCasos: (props: { casos: unknown; chatAnterior: unknown[]; whatsapp: string }) => {
    h.misCasos(props);
    return <div data-testid="mis-casos" />;
  },
}));
vi.mock("../_components/NuevoCasoForm", () => ({
  NuevoCasoForm: ({ descripcionInicial }: { descripcionInicial?: string }) => (
    <div data-testid="nuevo-caso" data-descripcion={descripcionInicial ?? ""} />
  ),
}));
vi.mock("../_components/HiloDelCaso", () => ({ HiloDelCaso: () => <div data-testid="hilo-del-caso" /> }));
vi.mock("../_components/ResponderCaso", () => ({
  ResponderCaso: ({ cerrado }: { cerrado: string }) => <div data-testid="responder" data-cerrado={cerrado} />,
}));

import PortalSoportePage from "../page";
import NuevoCasoPage from "../nuevo/page";
import CasoPage from "../caso/[id]/page";

const CASO_A = "aaaaaaaa-1111-4222-8333-444444444444";
const CASO_DE_OTRO = "bbbbbbbb-1111-4222-8333-444444444444";

const caso = (cambios: Partial<CasoResumen> = {}): CasoResumen => ({
  id: CASO_A,
  codigo: "RC-2026-041",
  titulo: "Llegaron dos cajas menos",
  tipo: "faltante",
  estadoReclamo: "reportado",
  hiloId: "hilo-caso-a",
  estado: "recibido",
  creadoEn: "2026-11-28T14:00:00.000Z",
  ultimoMovimiento: "2026-12-01T14:00:00.000Z",
  cerradoEn: null,
  ...cambios,
});

const chat: PortalThreadMessage[] = [
  { id: "m1", direction: "in", body: "Hola", authorName: null, sentAt: "2026-11-01T14:00:00.000Z" },
];

const entrada = async () => render(await PortalSoportePage({ searchParams: Promise.resolve({}) }));
const nuevo = async (anterior?: string) =>
  render(await NuevoCasoPage({ searchParams: Promise.resolve(anterior ? { anterior } : {}) }));
const detalle = async (id: string) => render(await CasoPage({ params: Promise.resolve({ id }) }));

beforeEach(() => {
  h.encendido = false;
  h.bloqueado = false;
  h.casos = [];
  h.chat = [];
  h.chatViejo = [];
  h.leerHilo.mockReset();
  h.listarCasos.mockReset();
  h.misCasos.mockReset();
});
afterEach(cleanup);

describe("interruptor APAGADO: todo como hoy", () => {
  it("la entrada de Soporte es la de hoy: casos viejos y chat con su caja, sin «Mis casos»", async () => {
    h.chat = chat;
    await entrada();
    expect(screen.getByTestId("casos-de-hoy")).toBeInTheDocument();
    expect(screen.getByTestId("caja-del-chat")).toBeInTheDocument();
    expect(screen.getByTestId("en-vivo")).toHaveAttribute("data-hilo", "hilo-chat");
    expect(screen.queryByTestId("mis-casos")).toBeNull();
    // Ni siquiera se pregunta por los casos: la función respondería SC001.
    expect(h.listarCasos).not.toHaveBeenCalled();
  });

  it("«Nuevo caso» responde 404, como hoy", async () => {
    await expect(nuevo()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("el detalle de un caso responde 404 sin leer nada", async () => {
    h.casos = [caso()];
    await expect(detalle(CASO_A)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(h.listarCasos).not.toHaveBeenCalled();
    expect(h.leerHilo).not.toHaveBeenCalled();
  });

  it("apagado después de usarlo: los casos creados no aparecen y el chat vuelve a ser el de hoy", async () => {
    h.casos = [caso(), caso({ id: CASO_DE_OTRO, codigo: "RC-2026-042" })];
    h.chat = chat;
    await entrada();
    expect(screen.getByTestId("caja-del-chat")).toBeInTheDocument();
    expect(screen.queryByTestId("mis-casos")).toBeNull();
    await expect(detalle(CASO_A)).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("sin cliente del portal en la sesión, las rutas nuevas también son 404", async () => {
    h.encendido = true;
    const antes = h.principal;
    h.principal = null;
    try {
      await expect(nuevo()).rejects.toThrow("NEXT_NOT_FOUND");
      await expect(detalle(CASO_A)).rejects.toThrow("NEXT_NOT_FOUND");
    } finally {
      h.principal = antes;
    }
  });
});

describe("interruptor ENCENDIDO: el recorrido de ticket", () => {
  beforeEach(() => {
    h.encendido = true;
  });

  it("la entrada es «Mis casos», con el chat de antes y sin caja de envío", async () => {
    h.casos = [caso()];
    h.chat = chat;
    await entrada();
    expect(screen.getByTestId("mis-casos")).toBeInTheDocument();
    expect(screen.queryByTestId("caja-del-chat")).toBeNull();
    expect(screen.queryByTestId("casos-de-hoy")).toBeNull();
    const props = h.misCasos.mock.calls[0][0] as { casos: unknown; chatAnterior: unknown[]; whatsapp: string };
    expect(props.casos).toEqual([caso()]);
    expect(props.chatAnterior).toEqual(chat);
    // Encendido, la sección lee la historia completa: aparece aunque el cliente solo haya
    // escrito hace más de 90 días.
    cleanup();
    h.misCasos.mockReset();
    h.chat = [];
    h.chatViejo = [{ ...chat[0], id: "viejo", sentAt: "2026-05-01T14:00:00.000Z" }];
    await entrada();
    expect((h.misCasos.mock.calls[0][0] as { chatAnterior: { id: string }[] }).chatAnterior.map((m) => m.id)).toEqual(["viejo"]);
    expect(props.whatsapp).toMatch(/^https:\/\/wa\.me\/\d+$/);
    // Solo el refresco lento: no hay un hilo de chat que escuchar.
    expect(screen.getByTestId("en-vivo")).toHaveAttribute("data-hilo", "");
  });

  it("el gate de verificación sigue mandando: con Soporte cerrado no hay casos", async () => {
    h.bloqueado = true;
    await entrada();
    expect(screen.getByTestId("gate")).toBeInTheDocument();
    expect(screen.queryByTestId("mis-casos")).toBeNull();
    await expect(nuevo()).rejects.toThrow("NEXT_REDIRECT /portal/soporte");
  });

  it("«Nuevo caso» tiene su pantalla, con el aviso de que lo lee una persona", async () => {
    await nuevo();
    expect(screen.getByRole("heading", { name: "Crear un caso" })).toBeInTheDocument();
    expect(screen.getByText("Lo lee una persona de nuestro equipo.")).toBeInTheDocument();
    expect(screen.getByTestId("nuevo-caso")).toHaveAttribute("data-descripcion", "");
  });

  it("desde un caso cerrado fuera de plazo llega con su número prellenado; el de otro cliente no", async () => {
    h.casos = [caso({ estado: "cerrado" })];
    await nuevo(CASO_A);
    expect(screen.getByTestId("nuevo-caso")).toHaveAttribute("data-descripcion", "Continuación del caso RC-2026-041: ");
    cleanup();
    await nuevo(CASO_DE_OTRO);
    expect(screen.getByTestId("nuevo-caso")).toHaveAttribute("data-descripcion", "");
  });

  it("el detalle muestra número, título, estado, avance, hilo y caja; escucha el hilo de ESE caso", async () => {
    h.casos = [caso({ estado: "te_respondimos" })];
    await detalle(CASO_A);
    expect(screen.getByText("RC-2026-041")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Llegaron dos cajas menos" })).toBeInTheDocument();
    expect(screen.getAllByText("Te respondimos").length).toBeGreaterThan(0);
    expect(screen.getByRole("list", { name: "Avance del caso" })).toBeInTheDocument();
    expect(screen.getByTestId("hilo-del-caso")).toBeInTheDocument();
    expect(screen.getByTestId("responder")).toHaveAttribute("data-cerrado", "abierto");
    expect(screen.getByTestId("en-vivo")).toHaveAttribute("data-hilo", "hilo-caso-a");
    expect(h.leerHilo).toHaveBeenCalledWith({ admin: true }, { deposito: true }, { tenantId: "t1", hiloId: "hilo-caso-a" });
  });

  it("aceptación 8: con el id de un caso de otro cliente es un 404, sin leer hilos ni firmar archivos", async () => {
    h.casos = [caso()];
    await expect(detalle(CASO_DE_OTRO)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(h.leerHilo).not.toHaveBeenCalled();
  });

  it("un id que no es un uuid es un 404 antes de preguntar nada", async () => {
    await expect(detalle("../otro")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(h.listarCasos).not.toHaveBeenCalled();
  });

  it("cerrado hace más de 7 días: la caja ofrece un caso nuevo; dentro del plazo, responder lo reabre", async () => {
    const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();
    h.casos = [caso({ estado: "cerrado", cerradoEn: hace(8) })];
    await detalle(CASO_A);
    expect(screen.getByTestId("responder")).toHaveAttribute("data-cerrado", "fuera_de_plazo");
    cleanup();
    h.casos = [caso({ estado: "cerrado", cerradoEn: hace(6) })];
    await detalle(CASO_A);
    expect(screen.getByTestId("responder")).toHaveAttribute("data-cerrado", "reabre");
  });
});
