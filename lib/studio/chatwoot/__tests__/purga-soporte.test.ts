// @vitest-environment node
/**
 * SDD-0719 (PR D) · la conservación de los archivos de los casos en el cron `chatwoot-reintentos`
 * (§4.3 y §4.9). Qué se purga lo decide la 0576 (su contrato:
 * lib/portal/soporte-casos/__tests__/soporte-casos-puente.migration.test.ts). Aquí, el orden del
 * servidor: el objeto se borra ANTES de sellar `purged_at`, y si el depósito falla no se sella; lo
 * que sobra se borra por la API de Storage; sin la 0576, `omitido`; en los logs, solo códigos.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../platform-api", () => ({ listarMiembrosCuenta: vi.fn(), borrarUsuario: vi.fn() }));

import { purgarSoporteCasos, TOPE_BARRIDO_POR_CORRIDA, TOPE_VENCIDOS_POR_CORRIDA } from "../purga";

const T1 = "10000000-0000-4000-8000-000000000001";
const RUTA_VIEJA = `${T1}/20000000-0000-4000-8000-0000000000aa/70000000-0000-4000-8000-0000000000dd/archivo-sintetico.jpg`;
const RUTA_PENDIENTE = `${T1}/pendientes/50000000-0000-4000-8000-0000000000cc/i/archivo-sintetico.png`;

type Respuesta = { data: unknown; error: { code: string } | null };

function doble(opciones: { rpc?: Record<string, Respuesta>; borrarFalla?: boolean } = {}) {
  const orden: string[] = [];
  const rpc = vi.fn(async (nombre: string, args?: unknown) => {
    orden.push(`rpc:${nombre}`);
    void args;
    return opciones.rpc?.[nombre] ?? { data: null, error: { code: "PGRST202" } };
  });
  const remove = vi.fn(async (rutas: string[]) => {
    orden.push(`remove:${rutas.length}`);
    return opciones.borrarFalla ? { data: null, error: { name: "StorageError", statusCode: "500" } } : { data: rutas.map((name) => ({ name })), error: null };
  });
  const from = vi.fn(() => ({ remove }));
  return { admin: { rpc, storage: { from } } as unknown as Parameters<typeof purgarSoporteCasos>[0], rpc, remove, from, orden };
}

const todoBien = (): Record<string, Respuesta> => ({
  soporte_casos_purgar_vacios: { data: 2, error: null },
  soporte_adjuntos_vencidos: { data: [{ adjunto_id: "a1", ruta: RUTA_VIEJA }], error: null },
  soporte_adjuntos_sellar: { data: 1, error: null },
  soporte_adjuntos_por_barrer: { data: [{ ruta: RUTA_PENDIENTE, motivo: "pendiente" }], error: null },
  soporte_adjuntos_siguen_sobrando: { data: [RUTA_PENDIENTE], error: null },
});

let avisos: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  avisos = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => avisos.mockRestore());

describe("purgarSoporteCasos (SDD-0719 §4.9)", () => {
  it("borra los vacíos, los objetos vencidos (y después los sella) y lo que sobra en el depósito", async () => {
    const d = doble({ rpc: todoBien() });
    expect(await purgarSoporteCasos(d.admin)).toEqual({ vacios: 2, vencidos: 1, barridos: 1, fallidos: 0 });
    expect(d.from).toHaveBeenCalledWith("soporte-adjuntos");
    expect(d.remove).toHaveBeenNthCalledWith(1, [RUTA_VIEJA]);
    expect(d.remove).toHaveBeenNthCalledWith(2, [RUTA_PENDIENTE]);
    expect(d.rpc).toHaveBeenCalledWith("soporte_adjuntos_vencidos", { p_limite: TOPE_VENCIDOS_POR_CORRIDA });
    expect(d.rpc).toHaveBeenCalledWith("soporte_adjuntos_sellar", { p_ids: ["a1"] });
    expect(d.rpc).toHaveBeenCalledWith("soporte_adjuntos_por_barrer", { p_limite: TOPE_BARRIDO_POR_CORRIDA });
    expect(d.rpc).toHaveBeenCalledWith("soporte_adjuntos_siguen_sobrando", { p_rutas: [RUTA_PENDIENTE] });
    expect(d.orden.indexOf("rpc:soporte_adjuntos_siguen_sobrando")).toBeLessThan(d.orden.lastIndexOf("remove:1"));
    // Primero el objeto, después el sello.
    expect(d.orden.indexOf("remove:1")).toBeLessThan(d.orden.indexOf("rpc:soporte_adjuntos_sellar"));
  });

  it("si el depósito no borra, no sella: el archivo vuelve en la próxima corrida", async () => {
    const d = doble({ rpc: todoBien(), borrarFalla: true });
    const r = await purgarSoporteCasos(d.admin);
    expect(d.rpc).not.toHaveBeenCalledWith("soporte_adjuntos_sellar", expect.anything());
    expect(r).toMatchObject({ vencidos: 0, barridos: 0, fallidos: 2 });
    // Solo códigos en los logs: ni rutas ni ids.
    const logs = avisos.mock.calls.flat().join(" ");
    expect(logs).not.toContain(T1);
    expect(logs).not.toContain("archivo-sintetico");
  });

  it("sin nada que purgar no llama al depósito", async () => {
    const d = doble({
      rpc: {
        soporte_casos_purgar_vacios: { data: 0, error: null },
        soporte_adjuntos_vencidos: { data: [], error: null },
        soporte_adjuntos_por_barrer: { data: [], error: null },
      },
    });
    expect(await purgarSoporteCasos(d.admin)).toEqual({ vacios: 0, vencidos: 0, barridos: 0, fallidos: 0 });
    expect(d.remove).not.toHaveBeenCalled();
  });

  it("sin la 0576 responde omitido y no toca el depósito", async () => {
    const d = doble();
    expect(await purgarSoporteCasos(d.admin)).toEqual({ omitido: true });
    expect(d.remove).not.toHaveBeenCalled();
    expect(avisos).not.toHaveBeenCalled();
  });

  it("un paso que falla no frena los demás", async () => {
    const rpc = todoBien();
    rpc.soporte_adjuntos_vencidos = { data: null, error: { code: "XX000" } };
    const d = doble({ rpc });
    expect(await purgarSoporteCasos(d.admin)).toEqual({ vacios: 2, vencidos: 0, barridos: 1, fallidos: 1 });
    expect(avisos.mock.calls.flat().join(" ")).toContain("XX000");
  });

  it("antes de borrar vuelve a preguntar: solo borra lo que sigue sobrando (M3)", async () => {
    const rpc = todoBien();
    const otra = RUTA_PENDIENTE.replace("archivo-sintetico.png", "otro-sintetico.png");
    rpc.soporte_adjuntos_por_barrer = { data: [{ ruta: RUTA_PENDIENTE, motivo: "pendiente" }, { ruta: otra, motivo: "pendiente" }], error: null };
    // En el medio, la primera se registró: ya no sobra.
    rpc.soporte_adjuntos_siguen_sobrando = { data: [otra], error: null };
    const d = doble({ rpc });
    expect(await purgarSoporteCasos(d.admin)).toMatchObject({ barridos: 1, fallidos: 0 });
    expect(d.remove).toHaveBeenLastCalledWith([otra]);
  });

  it("si no puede volver a preguntar, no borra nada del barrido", async () => {
    const rpc = todoBien();
    rpc.soporte_adjuntos_siguen_sobrando = { data: null, error: { code: "XX000" } };
    const d = doble({ rpc });
    expect(await purgarSoporteCasos(d.admin)).toMatchObject({ barridos: 0, fallidos: 1 });
    expect(d.remove).toHaveBeenCalledTimes(1);
    expect(d.remove).toHaveBeenCalledWith([RUTA_VIEJA]);
  });
});
