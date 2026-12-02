// @vitest-environment node
/**
 * SDD-0719 §4.6 (PR E) · scripts/chatwoot/configurar-soporte-casos.mjs.
 *
 * Contra un Chatwoot simulado en memoria que responde con la FORMA REAL de Chatwoot 4.20.1 (leída en
 * su código): `GET /macros` → `{ payload: [...] }`; `POST`/`PATCH /macros` → `{ payload: {...} }`;
 * definiciones → arreglo al listar y el objeto solo al crear o actualizar; `GET /api/v1/profile` →
 * `{ accounts: [{ id, role }], access_token, ... }`; Pundit → 401; API apagada en la cuenta → 403.
 *
 * Se prueba que:
 *   - desde cero crea las dos definiciones y la macro (solo «resolver»), y la segunda corrida no escribe;
 *   - lo idéntico no se toca; lo distinto es ALTO con los valores actuales completos, y solo se
 *     actualiza con --actualizar; un parecido (espacios, mayúsculas) o un repetido es ALTO y no se toca;
 *   - el rol se lee ANTES de escribir: un agente, o un usuario de otra cuenta, es ALTO sin escrituras;
 *   - la bandeja se lee antes de escribir: lock encendido, otro canal o sin dato = ALTO sin escrituras;
 *   - el ensayo en seco solo hace GET; un 200 que no es JSON, una redirección, un 401 o un 403 salen
 *     en 3 sin escribir, con el motivo correcto;
 *   - `--aplicar` exige `--cuenta` igual a CHATWOOT_ACCOUNT_ID;
 *   - el token no aparece en nada de lo impreso (tampoco el que devuelve /profile).
 */
import { describe, expect, it } from "vitest";

import {
  ATRIBUTOS,
  ConfigInvalida,
  MACRO,
  NOMBRE_MACRO,
  comprobarCuenta,
  diferenciasMacro,
  ejecutar,
  leerArgs,
  leerConfig,
  normalizar,
} from "../configurar-soporte-casos.mjs";

const TOKEN = "tok-secreto-de-prueba-123456";
const CFG = { origin: "https://chatwoot.example.test", accountId: 7, token: TOKEN, inboxPortalId: 12 };
const API = `${CFG.origin}/api/v1/`;
const CUENTA = `${API}accounts/7/`;
const BANDEJA_OK = { id: 12, channel_type: "Channel::Api", lock_to_single_conversation: false, webhook_url: "" };

/**
 * Un Chatwoot en memoria.
 *   fallar  = { "METODO ruta": estado } fuerza un error HTTP;
 *   crudo   = { "METODO ruta": Response } devuelve esa respuesta tal cual;
 *   redirigir = conjunto de "METODO ruta" que responden 302 (y, con `redirect: "error"`, `fetch` lanza);
 */
function chatwootFalso({
  defs = [],
  macros = [],
  rol = "administrator",
  cuentas = null,
  bandeja = BANDEJA_OK,
  fallar = {},
  crudo = {},
  redirigir = new Set(),
  visibilidadForzada = null,
  ignorarPatch = false,
} = {}) {
  const estado = { defs: structuredClone(defs), macros: structuredClone(macros), llamadas: [], siguiente: 100 };
  const json = (cuerpo, status = 200) =>
    new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

  async function fetchFalso(url, init = {}) {
    const metodo = init.method ?? "GET";
    expect(url.startsWith(API)).toBe(true);
    expect(init.headers.api_access_token).toBe(TOKEN);
    expect(init.redirect).toBe("error");
    const ruta = url.startsWith(CUENTA) ? url.slice(CUENTA.length) : `/${url.slice(API.length)}`;
    estado.llamadas.push(`${metodo} ${ruta}`);
    const clave = `${metodo} ${ruta.split("?")[0]}`;
    if (redirigir.has(clave)) throw new TypeError("fetch failed: unexpected redirect");
    if (crudo[clave]) return crudo[clave]();
    if (fallar[clave]) return json({ error: "x" }, fallar[clave]);
    const cuerpo = init.body ? JSON.parse(init.body) : undefined;

    if (metodo === "GET" && ruta === "/profile") {
      // La forma de `api/v1/models/_user.json.jbuilder`: trae el token de vuelta, a propósito.
      return json({ id: 3, access_token: TOKEN, email: "servicio@example.test", accounts: cuentas ?? [{ id: 7, role: rol }] });
    }
    if (metodo === "GET" && ruta === `inboxes/${CFG.inboxPortalId}`) return json(bandeja);
    if (metodo === "GET" && ruta === "custom_attribute_definitions?attribute_model=conversation_attribute") {
      return json(estado.defs.filter((d) => d.attribute_model === "conversation_attribute"));
    }
    if (metodo === "POST" && ruta === "custom_attribute_definitions") {
      const d = { id: estado.siguiente++, ...cuerpo.custom_attribute_definition };
      estado.defs.push(d);
      return json(d);
    }
    let m = /^custom_attribute_definitions\/(\d+)$/.exec(ruta);
    if (metodo === "PATCH" && m) {
      const d = estado.defs.find((x) => x.id === Number(m[1]));
      if (!ignorarPatch) Object.assign(d, cuerpo.custom_attribute_definition);
      return json(d);
    }
    if (metodo === "GET" && ruta === "macros") return json({ payload: estado.macros });
    if (metodo === "POST" && ruta === "macros") {
      const nueva = { id: estado.siguiente++, ...cuerpo, visibility: visibilidadForzada ?? cuerpo.visibility };
      estado.macros.push(nueva);
      return json({ payload: nueva });
    }
    m = /^macros\/(\d+)$/.exec(ruta);
    if (metodo === "PATCH" && m) {
      const x = estado.macros.find((y) => y.id === Number(m[1]));
      if (!ignorarPatch) Object.assign(x, cuerpo, { visibility: visibilidadForzada ?? cuerpo.visibility });
      return json({ payload: x });
    }
    return json({ error: "ruta no simulada" }, 404);
  }
  return { estado, fetchFalso };
}

const correr = (falso, aplicar, { cfg = CFG, actualizar = false } = {}) => {
  const impreso = [];
  return ejecutar({ cfg, aplicar, actualizar, fetchImpl: falso.fetchFalso, log: (s) => impreso.push(s) }).then((r) => ({
    ...r,
    impreso,
  }));
};
const escrituras = (falso) => falso.estado.llamadas.filter((l) => !l.startsWith("GET "));
const defsIguales = () => ATRIBUTOS.map((a, i) => ({ id: 10 + i, ...a, regex_pattern: null }));
const macroIgual = () => ({ id: 50, name: NOMBRE_MACRO, visibility: "global", actions: structuredClone(MACRO.actions), account_id: 7 });

describe("lo que se crea", () => {
  it("la macro es «Cerrar caso (portal)», global, y su única acción es resolver: no manda mensajes", () => {
    expect(MACRO).toEqual({ name: "Cerrar caso (portal)", visibility: "global", actions: [{ action_name: "resolve_conversation", action_params: [] }] });
    expect(JSON.stringify(MACRO)).not.toMatch(/send_message|add_private_note|send_email/);
  });

  it("desde cero: lee rol y bandeja, crea las dos definiciones y la macro, y la segunda corrida no escribe", async () => {
    const falso = chatwootFalso();
    const r = await correr(falso, true);
    expect(r.codigo).toBe(0);
    expect(falso.estado.llamadas.slice(0, 2)).toEqual(["GET /profile", "GET inboxes/12"]);
    expect(escrituras(falso)).toEqual(["POST custom_attribute_definitions", "POST custom_attribute_definitions", "POST macros"]);
    expect(falso.estado.defs.map((d) => [d.attribute_key, d.attribute_display_type, d.attribute_model])).toEqual([
      ["caso", "text", "conversation_attribute"],
      ["titulo", "text", "conversation_attribute"],
    ]);
    expect(falso.estado.macros).toEqual([{ id: 102, ...structuredClone(MACRO) }]);
    expect(r.impreso.at(-1)).toMatch(/^Comprobado/);
    const antes = escrituras(falso).length;
    const r2 = await correr(falso, true);
    expect(r2.codigo).toBe(0);
    expect(escrituras(falso)).toHaveLength(antes);
    expect(r2.impreso).toContain("Sin cambios: la cuenta ya está como la pide la SDD-0719.");
  });

  it("ya existe igual: no escribe nada y lo dice", async () => {
    const falso = chatwootFalso({ defs: defsIguales(), macros: [macroIgual()] });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(0);
    expect(escrituras(falso)).toEqual([]);
    expect(r.impreso.filter((l) => l.startsWith("= "))).toHaveLength(5);
  });

  it("`action_params: null` en una acción sin parámetros cuenta como []", () => {
    const macro = macroIgual();
    macro.actions[0].action_params = null;
    expect(diferenciasMacro(macro, MACRO)).toEqual([]);
  });
});

describe("lo que ya existe distinto o parecido (M1)", () => {
  const distinto = () => {
    const defs = defsIguales();
    defs[1].attribute_display_name = "Titulo";
    const macro = macroIgual();
    macro.actions = [{ action_name: "add_label", action_params: ["cerrado"] }, { action_name: "resolve_conversation", action_params: [] }];
    return { defs, macros: [macro, { id: 51, name: "Otra macro", visibility: "global", actions: [] }] };
  };

  it("distinto sin --actualizar: ALTO con los valores actuales completos y sin escribir, en seco y aplicando", async () => {
    for (const aplicar of [false, true]) {
      const falso = chatwootFalso(distinto());
      const r = await correr(falso, aplicar);
      expect(r.codigo).toBe(4);
      expect(escrituras(falso)).toEqual([]);
      expect(r.impreso).toContain(
        "ALTO ~ atributo de conversación «titulo» (id 11): existe con otros valores (attribute_display_name); no se toca sin --actualizar",
      );
      expect(r.impreso).toContain(
        '    actual: id 11, clave "titulo", tipo "text", nombre visible "Titulo", descripción "El título que escribió el cliente al crear el caso. Lo pone Studio; no se edita a mano."',
      );
      expect(r.impreso).toContain(
        '    actual: id 50, nombre "Cerrar caso (portal)", visibilidad "global", acciones [{"action_name":"add_label","action_params":["cerrado"]},{"action_name":"resolve_conversation","action_params":[]}]',
      );
      expect(r.impreso.at(-1)).toMatch(/^ALTO \(distintos sin --actualizar\)/);
    }
  });

  it("distinto con --actualizar: PATCH solo de lo distinto, al id existente, sin duplicar ni tocar otras macros", async () => {
    const falso = chatwootFalso(distinto());
    const r = await correr(falso, true, { actualizar: true });
    expect(r.codigo).toBe(0);
    expect(escrituras(falso)).toEqual(["PATCH custom_attribute_definitions/11", "PATCH macros/50"]);
    expect(falso.estado.macros).toHaveLength(2);
    expect(falso.estado.macros.find((m) => m.id === 51).actions).toEqual([]);
    expect(falso.estado.macros[0].actions).toEqual(MACRO.actions);
  });

  it("una macro con el nombre parecido (espacios o mayúsculas) es ALTO: no se ignora, no se actualiza y no se duplica", async () => {
    for (const nombre of ["Cerrar caso (portal) ", "cerrar  CASO (Portal)"]) {
      const falso = chatwootFalso({ defs: defsIguales(), macros: [{ ...macroIgual(), name: nombre }] });
      const r = await correr(falso, true, { actualizar: true });
      expect(r.codigo).toBe(4);
      expect(escrituras(falso)).toEqual([]);
      expect(r.impreso.some((l) => l.startsWith("ALTO ? macro «Cerrar caso (portal)» (global): hay 1 parecido(s)"))).toBe(true);
      expect(r.impreso.some((l) => l.includes(`nombre ${JSON.stringify(nombre)}`))).toBe(true);
    }
  });

  it("dos macros con el mismo nombre, o la exacta más una parecida: ALTO y no toca ninguna", async () => {
    for (const otra of [macroIgual(), { ...macroIgual(), name: "CERRAR CASO (PORTAL)" }]) {
      const falso = chatwootFalso({ defs: defsIguales(), macros: [macroIgual(), { ...otra, id: 51 }] });
      const r = await correr(falso, true, { actualizar: true });
      expect(r.codigo).toBe(4);
      expect(escrituras(falso)).toEqual([]);
      expect(r.impreso.some((l) => l.includes("hay 2 parecido(s)"))).toBe(true);
    }
  });

  it("una clave de atributo parecida («Caso», « caso ») es ALTO", async () => {
    const defs = defsIguales();
    defs[0].attribute_key = "Caso";
    const falso = chatwootFalso({ defs, macros: [macroIgual()] });
    const r = await correr(falso, true, { actualizar: true });
    expect(r.codigo).toBe(4);
    expect(escrituras(falso)).toEqual([]);
    expect(normalizar(" Cerrar   Caso (PORTAL) ")).toBe("cerrar caso (portal)");
  });

  it("si después de aplicar algo sigue distinto, lo dice y sale con 4", async () => {
    const falso = chatwootFalso({ ...distinto(), ignorarPatch: true });
    const r = await correr(falso, true, { actualizar: true });
    expect(r.codigo).toBe(4);
    expect(r.impreso.some((l) => l.startsWith("queda distinto:"))).toBe(true);
  });
});

describe("antes de escribir: rol y bandeja (M3, L3)", () => {
  it("un agente: ALTO sin escribir nada, también en seco", async () => {
    for (const aplicar of [false, true]) {
      const falso = chatwootFalso({ rol: "agent" });
      const r = await correr(falso, aplicar, { actualizar: aplicar });
      expect(r.codigo).toBe(4);
      expect(escrituras(falso)).toEqual([]);
      expect(r.impreso).toContain("ALTO: el usuario del token es «agent» en la cuenta 7; hace falta administrator");
    }
  });

  it("un usuario que no es de la cuenta: ALTO sin escribir", async () => {
    const falso = chatwootFalso({ cuentas: [{ id: 8, role: "administrator" }] });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(4);
    expect(escrituras(falso)).toEqual([]);
    expect(r.impreso).toContain("ALTO: el usuario del token no pertenece a la cuenta 7");
  });

  it("la red de abajo: si aun así Chatwoot devuelve la macro personal ({payload}), sale con 4", async () => {
    const falso = chatwootFalso({ defs: defsIguales(), visibilidadForzada: "personal" });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(4);
    expect(r.impreso.at(-1)).toMatch(/no global: el token no es de un administrador/);
  });

  it("lock encendido: ALTO y --aplicar no escribe nada", async () => {
    const falso = chatwootFalso({ bandeja: { ...BANDEJA_OK, lock_to_single_conversation: true } });
    const r = await correr(falso, true, { actualizar: true });
    expect(r.codigo).toBe(4);
    expect(escrituras(falso)).toEqual([]);
    expect(r.impreso.some((l) => l.includes("«lock to single conversation» ENCENDIDO"))).toBe(true);
    expect(r.impreso.at(-1)).toBe("ALTO (bandeja): no se escribió nada.");
  });

  it("otro canal, sin el dato o sin CHATWOOT_INBOX_PORTAL_ID: ALTO sin escribir", async () => {
    const casos = [
      [{ bandeja: { ...BANDEJA_OK, channel_type: "Channel::Whatsapp" } }, CFG],
      [{ bandeja: { ...BANDEJA_OK, lock_to_single_conversation: undefined } }, CFG],
      [{}, { ...CFG, inboxPortalId: undefined }],
    ];
    for (const [opciones, cfg] of casos) {
      const falso = chatwootFalso(opciones);
      const r = await correr(falso, true, { cfg });
      expect(r.codigo).toBe(4);
      expect(escrituras(falso)).toEqual([]);
      expect(r.impreso.some((l) => l.startsWith("ALTO: "))).toBe(true);
    }
  });
});

describe("errores de la API (L1)", () => {
  it("ensayo en seco: solo GET, e imprime el plan", async () => {
    const falso = chatwootFalso();
    const r = await correr(falso, false);
    expect(r.codigo).toBe(0);
    expect(escrituras(falso)).toEqual([]);
    expect(r.impreso).toEqual([
      "Chatwoot https://chatwoot.example.test, cuenta 7. Modo: ensayo en seco (no escribe).",
      "= rol en la cuenta 7: administrator",
      "= bandeja del portal (id 12): canal API, «lock to single conversation» apagado",
      "+ atributo de conversación «caso»: se crea",
      "+ atributo de conversación «titulo»: se crea",
      "+ macro «Cerrar caso (portal)» (global): se crea",
      "Pendientes: 3. Nada se escribió. Para aplicarlos: --aplicar --cuenta 7.",
    ]);
  });

  it("401 es «sin permiso» (Pundit o token) y 403 es «API no habilitada en la cuenta»; ninguno escribe", async () => {
    const f401 = chatwootFalso({ fallar: { "POST custom_attribute_definitions": 401 } });
    const r401 = await correr(f401, true);
    expect(r401.codigo).toBe(3);
    expect(escrituras(f401)).toEqual(["POST custom_attribute_definitions"]);
    expect(r401.impreso.at(-1)).toMatch(/HTTP 401 \(sin permiso: .*Pundit responde 401\)$/);

    const f403 = chatwootFalso({ fallar: { "GET inboxes/12": 403 } });
    const r403 = await correr(f403, true);
    expect(r403.codigo).toBe(3);
    expect(escrituras(f403)).toEqual([]);
    expect(r403.impreso.at(-1)).toBe("ERROR de la API: GET inboxes/12: HTTP 403 (la API no está habilitada en esta cuenta: api_and_webhooks)");
  });

  it("un error al leer las macros corta antes de escribir", async () => {
    const falso = chatwootFalso({ fallar: { "GET macros": 500 } });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(3);
    expect(escrituras(falso)).toEqual([]);
  });

  it("un 200 que no es JSON sale en 3 sin escribir", async () => {
    const falso = chatwootFalso({ crudo: { "GET macros": () => new Response("<html>login</html>", { status: 200 }) } });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(3);
    expect(escrituras(falso)).toEqual([]);
    expect(r.impreso.at(-1)).toBe("ERROR de la API: GET macros: la respuesta no es JSON");
  });

  it("una redirección no se sigue (el token no viaja a otro lado): sale en 3", async () => {
    for (const falso of [
      chatwootFalso({ redirigir: new Set(["GET /profile"]) }),
      chatwootFalso({ crudo: { "GET /profile": () => new Response(null, { status: 302, headers: { location: "https://otro.example.test/" } }) } }),
    ]) {
      const r = await correr(falso, true);
      expect(r.codigo).toBe(3);
      expect(escrituras(falso)).toEqual([]);
      expect(r.impreso.at(-1)).toMatch(/redirección/);
    }
  });

  it("sin red: sale con 3", async () => {
    const r = await ejecutar({
      cfg: CFG,
      aplicar: false,
      fetchImpl: async () => {
        throw new TypeError(`fetch failed ${TOKEN}`);
      },
      log: () => {},
    });
    expect(r.codigo).toBe(3);
    expect(r.lineas.join("\n")).not.toContain(TOKEN);
  });

  it("el token no aparece en nada de lo impreso, aunque /profile lo devuelva", async () => {
    for (const [aplicar, opciones] of [[false, {}], [true, {}], [true, { fallar: { "POST macros": 422 } }], [true, { rol: "agent" }]]) {
      const falso = chatwootFalso(opciones);
      const r = await correr(falso, aplicar);
      expect(r.impreso.join("\n")).not.toContain(TOKEN);
      expect(r.impreso.join("\n")).not.toContain("servicio@example.test");
    }
  });
});

describe("leerConfig, leerArgs y la cuenta (L2, L7)", () => {
  const env = {
    CHATWOOT_URL: "https://chatwoot.example.test",
    CHATWOOT_ACCOUNT_ID: "7",
    CHATWOOT_ROUTER_TOKEN: TOKEN,
    CHATWOOT_INBOX_PORTAL_ID: "12",
  };

  it("lee los nombres del puente", () => {
    expect(leerConfig(env)).toEqual(CFG);
    expect(leerConfig({ ...env, CHATWOOT_URL: "http://localhost:3000" }).origin).toBe("http://localhost:3000");
    expect(leerConfig({ ...env, CHATWOOT_INBOX_PORTAL_ID: "" }).inboxPortalId).toBeUndefined();
  });

  it("rechaza sin origen, http que no es local (como chatwoot-origin.ts), con ruta, cuenta inválida o sin token", () => {
    for (const malo of [
      { ...env, CHATWOOT_URL: "" },
      { ...env, CHATWOOT_URL: "http://chatwoot.example.test" },
      { ...env, CHATWOOT_URL: "http://rails:3000" },
      { ...env, CHATWOOT_URL: "https://chatwoot.example.test/app" },
      { ...env, CHATWOOT_URL: "https://u:p@chatwoot.example.test" },
      { ...env, CHATWOOT_ACCOUNT_ID: "0" },
      { ...env, CHATWOOT_ACCOUNT_ID: "1;2" },
      { ...env, CHATWOOT_ROUTER_TOKEN: "" },
      { ...env, CHATWOOT_INBOX_PORTAL_ID: "doce" },
    ]) {
      let error;
      try {
        leerConfig(malo);
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(ConfigInvalida);
      expect(error.message).not.toContain(TOKEN);
    }
  });

  it("ensayo en seco por defecto; --aplicar exige --cuenta; --actualizar solo con --aplicar", () => {
    expect(leerArgs([])).toEqual({ aplicar: false, actualizar: false, cuenta: null });
    expect(leerArgs(["--dry-run", "--cuenta", "7"])).toEqual({ aplicar: false, actualizar: false, cuenta: 7 });
    expect(leerArgs(["-", "--aplicar", "--cuenta", "7"])).toEqual({ aplicar: true, actualizar: false, cuenta: 7 });
    expect(leerArgs(["--aplicar", "--actualizar", "--cuenta", "7"])).toEqual({ aplicar: true, actualizar: true, cuenta: 7 });
    for (const malo of [["--aplicar"], ["--actualizar"], ["--aplicar", "--cuenta"], ["--aplicar", "--cuenta", "x"], ["--apply"]]) {
      expect(() => leerArgs(malo)).toThrow(ConfigInvalida);
    }
  });

  it("una --cuenta que no coincide con CHATWOOT_ACCOUNT_ID no deja seguir", () => {
    expect(() => comprobarCuenta(CFG, { cuenta: 8 })).toThrow(/no coincide/);
    expect(() => comprobarCuenta(CFG, { cuenta: 7 })).not.toThrow();
    expect(() => comprobarCuenta(CFG, { cuenta: null })).not.toThrow();
  });
});
