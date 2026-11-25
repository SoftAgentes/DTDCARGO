// @vitest-environment node
/**
 * SDD-0704 F1-A · Acciones de la pantalla «IA». Sin los dos candados (módulo admin y superadministrador) no tocan la
 * base; con ellos, validan los números y el motivo y llaman a la función de la 0570, que es la que decide (AAL2
 * incluida). El error de la base se convierte en un código, nunca en su texto.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const CUENTA = "10000000-0000-4000-8000-000000000001";

const m = vi.hoisted(() => ({
  modulo: null as string | null,
  superadmin: null as string | null,
  llamadas: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  error: null as { code?: string; message?: string } | null,
  correo: "sam@empresa.prueba" as string | null,
  contrasenaBuena: "clave-de-prueba-1",
  ingresos: [] as Array<{ email: string; password: string }>,
}));

class Redireccion extends Error {
  constructor(readonly destino: string) {
    super(destino);
  }
}

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Redireccion(destino);
  },
}));
vi.mock("@/lib/db/server", () => ({
  createClient: async () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      m.llamadas.push({ fn, args });
      return { data: null, error: m.error };
    },
    auth: {
      getUser: async () => ({ data: { user: m.correo ? { email: m.correo } : null } }),
      signInWithPassword: async (c: { email: string; password: string }) => {
        m.ingresos.push(c);
        return { error: c.password === m.contrasenaBuena ? null : { message: "Invalid login credentials" } };
      },
    },
  }),
}));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleEditDenial: async () => m.modulo }));
vi.mock("@/lib/studio/platform-admin", () => ({ platformAdminDenial: async () => m.superadmin }));

import {
  guardarCadenaAction,
  guardarCuentaAction,
  guardarModeloAction,
  guardarTopeAction,
  quitarModeloAction,
  quitarTopeAction,
} from "../actions";

function form(campos: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

const destinos: string[] = [];

async function resultado(p: Promise<void>): Promise<{ tab: string | null; r: string | null }> {
  try {
    await p;
  } catch (e) {
    if (e instanceof Redireccion) {
      destinos.push(e.destino);
      const u = new URL(e.destino, "http://x");
      expect(u.pathname).toBe("/studio/admin/ia");
      return { tab: u.searchParams.get("tab"), r: u.searchParams.get("r") };
    }
    throw e;
  }
  throw new Error("la acción no redirigió");
}

beforeEach(() => {
  m.modulo = null;
  m.superadmin = null;
  m.llamadas = [];
  m.error = null;
  m.correo = "sam@empresa.prueba";
  m.ingresos = [];
  destinos.length = 0;
});

describe("candados", () => {
  it("sin el módulo admin o sin ser superadmin, no toca la base", async () => {
    m.modulo = "No tienes permiso";
    expect(await resultado(guardarTopeAction(form({ tope: "3", motivo: "bajar el tope" }))).then((x) => x.r)).toBe("sin_permiso");
    m.modulo = null;
    m.superadmin = "No eres superadministrador";
    expect((await resultado(guardarTopeAction(form({ tope: "3", motivo: "bajar el tope" })))).r).toBe("solo_superadmin");
    expect(m.llamadas).toHaveLength(0);
  });
});

describe("tope", () => {
  it("acepta la coma decimal y llama a ia_guardar_tope", async () => {
    expect(await resultado(guardarTopeAction(form({ tope: "2,50", motivo: "bajar el tope" })))).toEqual({ tab: "gasto", r: "ok_tope" });
    expect(m.llamadas).toEqual([{ fn: "ia_guardar_tope", args: { p_funcion: "oficina", p_tope_usd: 2.5, p_motivo: "bajar el tope" } }]);
  });

  it("un número que no se entiende o un motivo corto no llegan a la base", async () => {
    expect((await resultado(guardarTopeAction(form({ tope: "dos", motivo: "bajar el tope" })))).r).toBe("invalido");
    expect((await resultado(guardarTopeAction(form({ tope: "0", motivo: "bajar el tope" })))).r).toBe("invalido");
    expect((await resultado(guardarTopeAction(form({ tope: "3", motivo: "no" })))).r).toBe("motivo");
    expect((await resultado(guardarTopeAction(form({ tope: "3", motivo: "lo pidió ana@correo.com" })))).r).toBe("motivo_con_datos");
    expect(m.llamadas).toHaveLength(0);
  });

  it("si la base pide AAL2, el aviso lo dice con su código, sin el texto de la base", async () => {
    m.error = { code: "42501", message: "ia:requiere_aal2" };
    expect((await resultado(guardarTopeAction(form({ tope: "9", motivo: "subir el tope" })))).r).toBe("requiere_aal2");
    m.error = { code: "23514", message: 'new row violates check constraint "ia_topes_techo_oficina"' };
    expect((await resultado(guardarTopeAction(form({ tope: "40", motivo: "subir el tope" })))).r).toBe("sobre_el_techo");
    m.error = { code: "42883", message: "function does not exist" };
    expect((await resultado(quitarTopeAction(form({ motivo: "volver al entorno" })))).r).toBe("sin_migracion");
  });
});

describe("cuentas", () => {
  const base = { alias: "Oficina Anthropic", proveedor: "anthropic", uso: "oficina", tipo_cobro: "por_token", motivo: "alta de la oficina" };

  it("crea una cuenta por token sin tope de llamadas", async () => {
    expect((await resultado(guardarCuentaAction(form(base)))).r).toBe("ok_cuenta");
    expect(m.llamadas[0]).toEqual({
      fn: "ia_guardar_cuenta",
      args: { p_id: null, p_alias: "Oficina Anthropic", p_proveedor: "anthropic", p_uso: "oficina", p_tipo_cobro: "por_token", p_tope_llamadas: null, p_motivo: "alta de la oficina" },
    });
  });

  it("D-2: la cuenta de la Oficina no puede ser china (antes de la base)", async () => {
    for (const proveedor of ["zai", "deepseek"]) {
      expect((await resultado(guardarCuentaAction(form({ ...base, proveedor })))).r).toBe("oficina_china");
    }
    expect(m.llamadas).toHaveLength(0);
  });

  it("plan fijo exige un tope de llamadas entero", async () => {
    expect((await resultado(guardarCuentaAction(form({ ...base, uso: "erp", tipo_cobro: "plan_fijo" })))).r).toBe("plan_fijo_sin_tope");
    expect((await resultado(guardarCuentaAction(form({ ...base, uso: "erp", tipo_cobro: "plan_fijo", tope_llamadas: "1,5" })))).r).toBe("invalido");
    expect((await resultado(guardarCuentaAction(form({ ...base, uso: "erp", tipo_cobro: "plan_fijo", tope_llamadas: "150" })))).r).toBe("ok_cuenta");
    expect(m.llamadas.at(-1)?.args.p_tope_llamadas).toBe(150);
  });

  it("un alias con correo o un proveedor fuera de la lista no entran", async () => {
    expect((await resultado(guardarCuentaAction(form({ ...base, alias: "sam@correo.com" })))).r).toBe("alias_repetido");
    expect((await resultado(guardarCuentaAction(form({ ...base, proveedor: "gemini" })))).r).toBe("invalido");
    expect(m.llamadas).toHaveLength(0);
  });
});

describe("modelos", () => {
  it("guarda la tarifa con coma decimal", async () => {
    expect(
      (await resultado(guardarModeloAction(form({ cuenta: CUENTA, modelo: "claude-haiku-5-5", entrada: "1", salida: "5,25", motivo: "tarifa nueva" })))).r,
    ).toBe("ok_modelo");
    expect(m.llamadas[0]).toEqual({
      fn: "ia_guardar_modelo",
      args: { p_cuenta_id: CUENTA, p_modelo: "claude-haiku-5-5", p_tarifa_entrada: 1, p_tarifa_salida: 5.25, p_motivo: "tarifa nueva" },
    });
  });

  it("por token sin tarifa no llega a la base; plan fijo va sin tarifa", async () => {
    expect((await resultado(guardarModeloAction(form({ cuenta: CUENTA, modelo: "claude-haiku-5-5", motivo: "sin tarifa" })))).r).toBe("invalido");
    expect(m.llamadas).toHaveLength(0);
    expect((await resultado(guardarModeloAction(form({ cuenta: CUENTA, modelo: "glm-5.3", plan_fijo: "1", motivo: "plan fijo" })))).r).toBe("ok_modelo");
    expect(m.llamadas[0].args).toMatchObject({ p_tarifa_entrada: null, p_tarifa_salida: null });
  });

  it("un modelo fuera del catálogo vuelve con su código", async () => {
    m.error = { code: "23503", message: "violates foreign key constraint" };
    expect(
      (await resultado(guardarModeloAction(form({ cuenta: CUENTA, modelo: "gpt-x", entrada: "1", salida: "2", motivo: "fuera del catálogo" })))).r,
    ).toBe("fuera_del_catalogo");
  });

  it("quitar un modelo exige un id válido", async () => {
    expect((await resultado(quitarModeloAction(form({ id: "x", motivo: "quitar el modelo" })))).r).toBe("invalido");
    expect((await resultado(quitarModeloAction(form({ id: CUENTA, motivo: "quitar el modelo" })))).r).toBe("ok_modelo_quitado");
  });
});

describe("contraseña para aflojar el freno (D-5 de Sam)", () => {
  it("con la contraseña correcta reautentica y después llama a la base", async () => {
    expect((await resultado(guardarTopeAction(form({ tope: "9", motivo: "subir el tope", contrasena: m.contrasenaBuena })))).r).toBe("ok_tope");
    expect(m.ingresos).toEqual([{ email: "sam@empresa.prueba", password: m.contrasenaBuena }]);
    expect(m.llamadas.map((l) => l.fn)).toEqual(["ia_guardar_tope"]);
  });

  it("con la contraseña equivocada no toca la base", async () => {
    expect((await resultado(guardarTopeAction(form({ tope: "9", motivo: "subir el tope", contrasena: "otra" })))).r).toBe("contrasena_incorrecta");
    expect(m.llamadas).toHaveLength(0);
  });

  it("sin contraseña no reautentica (apretar el freno no la pide)", async () => {
    await resultado(guardarTopeAction(form({ tope: "1", motivo: "bajar el tope" })));
    expect(m.ingresos).toHaveLength(0);
    expect(m.llamadas).toHaveLength(1);
  });

  it("la contraseña nunca viaja a la base, a la URL ni a la consola", async () => {
    const espia = vi.spyOn(console, "error").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    for (const accion of [guardarTopeAction, quitarTopeAction, guardarCuentaAction, guardarModeloAction, quitarModeloAction]) {
      await resultado(
        accion(
          form({
            tope: "9", motivo: "aflojar el freno", contrasena: m.contrasenaBuena, id: CUENTA, cuenta: CUENTA, modelo: "claude-haiku-5-5",
            entrada: "1", salida: "5", alias: "Cuenta", proveedor: "anthropic", uso: "erp", tipo_cobro: "por_token",
          }),
        ),
      );
    }
    for (const otra of ["otra-clave-mala"]) {
      await resultado(guardarTopeAction(form({ tope: "9", motivo: "aflojar el freno", contrasena: otra })));
    }
    const todo = JSON.stringify(m.llamadas) + destinos.join(" ") + JSON.stringify([...espia.mock.calls, ...log.mock.calls]);
    expect(todo).not.toContain(m.contrasenaBuena);
    expect(todo).not.toContain("otra-clave-mala");
    espia.mockRestore();
    log.mockRestore();
  });

  it("sin correo en la sesión, vuelve con sin_sesion", async () => {
    m.correo = null;
    expect((await resultado(guardarTopeAction(form({ tope: "9", motivo: "subir el tope", contrasena: "x" })))).r).toBe("sin_sesion");
    expect(m.llamadas).toHaveLength(0);
  });
});

describe("guardarCadenaAction (SDD-0704 F1-B)", () => {
  const cadena = (extra: Record<string, string> = {}) =>
    form({ funcion: "a1_noticias", puesto_1: "anthropic/claude-sonnet-5-5", puesto_2: "anthropic/claude-haiku-5-5", motivo: "cambio de modelo", ...extra });

  it("sin los candados no toca la base", async () => {
    m.modulo = "sin permiso";
    expect((await resultado(guardarCadenaAction(cadena()))).r).toBe("sin_permiso");
    m.modulo = null;
    m.superadmin = "no";
    expect((await resultado(guardarCadenaAction(cadena()))).r).toBe("solo_superadmin");
    expect(m.llamadas).toHaveLength(0);
  });

  it("guarda la cadena en orden y vuelve a «Funciones», sin pedir contraseña", async () => {
    const r = await resultado(guardarCadenaAction(cadena()));
    expect(r).toEqual({ tab: "funciones", r: "ok_cadena" });
    expect(m.llamadas).toEqual([
      {
        fn: "ia_guardar_cadena",
        args: {
          p_funcion: "a1_noticias",
          p_proveedores: ["anthropic", "anthropic"],
          p_modelos: ["claude-sonnet-5-5", "claude-haiku-5-5"],
          p_motivo: "cambio de modelo",
        },
      },
    ]);
    expect(m.ingresos).toHaveLength(0);
  });

  it("rechaza un chino, un repetido, un 1.º vacío y una función que no se edita, sin tocar la base", async () => {
    for (const [extra, codigo] of [
      [{ puesto_1: "zai/glm-5.3" }, "no_permitido"],
      [{ puesto_2: "deepseek/deepseek-chat" }, "no_permitido"],
      [{ puesto_3: "zai/glm-4.6" }, "no_permitido"],
      [{ puesto_2: "anthropic/claude-sonnet-5-5" }, "repetido"],
      [{ puesto_1: "" }, "cadena_invalida"],
      [{ puesto_2: "", puesto_3: "anthropic/claude-opus-5-5" }, "cadena_invalida"],
      [{ funcion: "oficina" }, "funcion_no_editable"],
      [{ puesto_1: "anthropic/modelo-inventado" }, "no_permitido"],
    ] as Array<[Record<string, string>, string]>) {
      expect((await resultado(guardarCadenaAction(cadena(extra)))).r, JSON.stringify(extra)).toBe(codigo);
    }
    expect(m.llamadas).toHaveLength(0);
  });

  it("el error de la base vuelve como código, nunca como texto", async () => {
    m.error = { code: "P0001", message: "ia:solo_superadmin texto interno de la base" };
    const r = await resultado(guardarCadenaAction(cadena()));
    expect(r.r).toBe("solo_superadmin");
    expect(destinos.join(" ")).not.toContain("texto interno");
  });
});

describe("SDD-0687 precision humana y frontera de escritura", () => {
  it.each(["1.234,50", "1,234.50", "1 2,50", "1e3", "0x10", "0.0000001", "1.0000000", "0", "-1"]) ("tope invalido %s no escribe", async tope => {
    expect((await resultado(guardarTopeAction(form({tope, motivo: "ajuste de prueba"})))).r).toBe("invalido");
    expect(m.llamadas).toEqual([]);
  });
  it.each(["0,000001", "0.000001", "15", "15,000000", "15.000000", "14,999999", "14.999999", "1.234"]) ("tope valido %s conserva payload", async tope => {
    expect((await resultado(guardarTopeAction(form({tope, motivo: "ajuste de prueba"})))).r).toBe("ok_tope");
    expect(m.llamadas).toEqual([{fn: "ia_guardar_tope", args: {p_funcion: "oficina", p_tope_usd: Number(tope.replace(",", ".")), p_motivo: "ajuste de prueba"}}]);
  });
  it.each(["0.0000001", "1e1", "0x10", "1.234,5", "1 2", "1000.000001", "1000,000001", "0", "-1"]) ("tarifa invalida %s no escribe", async entrada => {
    expect((await resultado(guardarModeloAction(form({cuenta: CUENTA, modelo: "modelo-prueba", entrada, salida: "1", motivo: "ajuste de prueba"})))).r).toBe("invalido");
    expect(m.llamadas).toEqual([]);
  });
  it.each(["1,2", "1.0", "1e3", "0x10", "1.000", "1,000", "1 000", "1000001", "9007199254740993", "999999999999999999999999999999999999"]) ("llamadas %s requieren entero literal", async tope => {
    expect((await resultado(guardarCuentaAction(form({alias: "Prueba", proveedor: "anthropic", uso: "erp", tipo_cobro: "plan_fijo", tope_llamadas: tope, motivo: "ajuste de prueba"})))).r).toBe("invalido");
    expect(m.llamadas).toEqual([]);
  });
});

describe("SDD-0687 techo aprobado antes del RPC", () => {
  it.each(["15,000001", "15.000001", "999999,999999", "999999.999999", "1000000", "999999999999999999999999999999999999"])("tope %s excede dominio aunque el doble RPC lo aceptaria", async tope => {
    expect((await resultado(guardarTopeAction(form({tope, motivo:"ajuste de prueba"})))).r).toBe("sobre_el_techo");
    expect(m.llamadas).toEqual([]);
  });
  it.each(["1", "1000000"])("llamadas %s conservan payload", async tope => {
    expect((await resultado(guardarCuentaAction(form({alias:"Prueba", proveedor:"anthropic", uso:"erp", tipo_cobro:"plan_fijo", tope_llamadas:tope, motivo:"ajuste de prueba"})))).r).toBe("ok_cuenta");
    expect(m.llamadas).toEqual([{fn:"ia_guardar_cuenta",args:{p_id:null,p_alias:"Prueba",p_proveedor:"anthropic",p_uso:"erp",p_tipo_cobro:"plan_fijo",p_tope_llamadas:Number(tope),p_motivo:"ajuste de prueba"}}]);
  });
  it.each(["1000", "999,999999", "999.999999"])("tarifa %s conserva seis decimales dentro de su dominio", async entrada => {
    expect((await resultado(guardarModeloAction(form({cuenta:CUENTA,modelo:"modelo-prueba",entrada,salida:entrada,motivo:"ajuste de prueba"})))).r).toBe("ok_modelo");
    expect(m.llamadas).toEqual([{fn:"ia_guardar_modelo",args:{p_cuenta_id:CUENTA,p_modelo:"modelo-prueba",p_tarifa_entrada:Number(entrada.replace(",",".")),p_tarifa_salida:Number(entrada.replace(",",".")),p_motivo:"ajuste de prueba"}}]);
  });
  it.each(["modulo", "superadmin"] as const)("el candado %s precede los nuevos limites", async candado => {
    m[candado] = "Denegado";
    const codigo = candado === "modulo" ? "sin_permiso" : "solo_superadmin";
    expect((await resultado(guardarTopeAction(form({tope:"15,000001",motivo:"ajuste de prueba"})))).r).toBe(codigo);
    expect((await resultado(guardarCuentaAction(form({alias:"Prueba",proveedor:"anthropic",uso:"erp",tipo_cobro:"plan_fijo",tope_llamadas:"1000001",motivo:"ajuste de prueba"})))).r).toBe(codigo);
    expect(m.llamadas).toEqual([]);
  });
});
