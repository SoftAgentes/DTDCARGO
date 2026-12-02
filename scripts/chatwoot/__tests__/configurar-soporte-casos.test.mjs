// @vitest-environment node
/**
 * SDD-0719 §4.6 (PR E) · scripts/chatwoot/configurar-soporte-casos.mjs.
 *
 * Contra un Chatwoot simulado en memoria (un `fetch` falso que entiende las cinco rutas que usa el
 * guion), se prueba que:
 *   - desde cero crea las dos definiciones y la macro, y la comprobación posterior queda en cero;
 *   - si ya está todo igual no escribe nada;
 *   - si algo difiere, actualiza SOLO eso (PATCH con el id existente), sin crear duplicados;
 *   - el ensayo en seco solo hace GET, aunque haya cambios pendientes;
 *   - un error de la API sale con 3 y no sigue escribiendo; dos macros con el mismo nombre, con 4;
 *   - una macro que vuelve «personal» (token de agente) se detecta;
 *   - el token no aparece en ninguna línea impresa;
 *   - el texto de la macro es el de la spec, con la variable de Liquid del atributo `caso`;
 *   - la bandeja del portal se LEE (nunca se escribe): «lock to single conversation» encendido, o una
 *     bandeja que no es de canal API, dejan la salida en 4 aunque lo demás quede bien.
 */
import { describe, expect, it } from "vitest";

import {
  ATRIBUTOS,
  ConfigInvalida,
  MACRO,
  MENSAJE_CIERRE,
  NOMBRE_MACRO,
  diferenciasMacro,
  ejecutar,
  leerArgs,
  leerConfig,
} from "../configurar-soporte-casos.mjs";

const TOKEN = "tok-secreto-de-prueba-123456";
const CFG = { origin: "https://chatwoot.example.test", accountId: 7, token: TOKEN };
const BASE = `${CFG.origin}/api/v1/accounts/7/`;

/** Un Chatwoot en memoria. `fallar` = { "METODO ruta": estado } fuerza un error HTTP. */
function chatwootFalso({ defs = [], macros = [], fallar = {}, visibilidadForzada = null, ignorarPatch = false, bandeja = null } = {}) {
  const estado = { defs: structuredClone(defs), macros: structuredClone(macros), llamadas: [], siguiente: 100 };
  const json = (cuerpo, status = 200) =>
    new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

  async function fetchFalso(url, init = {}) {
    const metodo = init.method ?? "GET";
    expect(url.startsWith(BASE)).toBe(true);
    expect(init.headers.api_access_token).toBe(TOKEN);
    expect(init.redirect).toBe("error");
    const ruta = url.slice(BASE.length);
    estado.llamadas.push(`${metodo} ${ruta}`);
    const clave = `${metodo} ${ruta.split("?")[0]}`;
    if (fallar[clave]) return json({ error: "x" }, fallar[clave]);
    const cuerpo = init.body ? JSON.parse(init.body) : undefined;
    // Chatwoot que contesta 200 a un PATCH sin cambiar nada (p. ej. el rescue de MacrosController#update).
    if (ignorarPatch && metodo === "PATCH") return json({});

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
      Object.assign(d, cuerpo.custom_attribute_definition);
      return json(d);
    }
    if (metodo === "GET" && ruta === "macros") return json({ payload: estado.macros });
    if (metodo === "GET" && bandeja && ruta === `inboxes/${bandeja.id}`) return json(bandeja);
    if (metodo === "POST" && ruta === "macros") {
      const nueva = { id: estado.siguiente++, ...cuerpo, visibility: visibilidadForzada ?? cuerpo.visibility };
      estado.macros.push(nueva);
      return json(nueva);
    }
    m = /^macros\/(\d+)$/.exec(ruta);
    if (metodo === "PATCH" && m) {
      const x = estado.macros.find((y) => y.id === Number(m[1]));
      Object.assign(x, cuerpo, { visibility: visibilidadForzada ?? cuerpo.visibility });
      return json(x);
    }
    return json({ error: "ruta no simulada" }, 404);
  }
  return { estado, fetchFalso };
}

const correr = (falso, aplicar, cfg = CFG) => {
  const impreso = [];
  return ejecutar({ cfg, aplicar, fetchImpl: falso.fetchFalso, log: (s) => impreso.push(s) }).then((r) => ({ ...r, impreso }));
};
const escrituras = (falso) => falso.estado.llamadas.filter((l) => !l.startsWith("GET "));
const defsIguales = () => ATRIBUTOS.map((a, i) => ({ id: 10 + i, ...a, regex_pattern: null }));
const macroIgual = () => ({ id: 50, name: NOMBRE_MACRO, visibility: "global", actions: structuredClone(MACRO.actions), account_id: 7 });

describe("configurar-soporte-casos", () => {
  it("desde cero: crea las dos definiciones y la macro, y la comprobación posterior queda en cero", async () => {
    const falso = chatwootFalso();
    const r = await correr(falso, true);
    expect(r.codigo).toBe(0);
    expect(escrituras(falso)).toEqual(["POST custom_attribute_definitions", "POST custom_attribute_definitions", "POST macros"]);
    expect(falso.estado.defs.map((d) => [d.attribute_key, d.attribute_display_type, d.attribute_model])).toEqual([
      ["caso", "text", "conversation_attribute"],
      ["titulo", "text", "conversation_attribute"],
    ]);
    expect(falso.estado.macros).toHaveLength(1);
    expect(falso.estado.macros[0]).toMatchObject({ name: "Cerrar caso", visibility: "global" });
    expect(falso.estado.macros[0].actions.map((a) => a.action_name)).toEqual(["send_message", "resolve_conversation"]);
    expect(r.impreso.at(-1)).toMatch(/^Comprobado/);
    // Segunda corrida: idempotente.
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
    expect(r.impreso.filter((l) => l.startsWith("= "))).toHaveLength(3);
  });

  it("acepta `action_params: null` en una acción sin parámetros como igual a []", async () => {
    const macro = macroIgual();
    macro.actions[1].action_params = null;
    expect(diferenciasMacro(macro, MACRO)).toEqual([]);
  });

  it("existe distinto: actualiza solo lo distinto, con PATCH al id existente, sin duplicar", async () => {
    const defs = defsIguales();
    defs[1].attribute_display_name = "Titulo";
    const macro = macroIgual();
    macro.actions[0].action_params = ["Cerramos tu caso."];
    const otra = { id: 51, name: "Otra macro", visibility: "global", actions: [] };
    const falso = chatwootFalso({ defs, macros: [macro, otra] });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(0);
    expect(escrituras(falso)).toEqual(["PATCH custom_attribute_definitions/11", "PATCH macros/50"]);
    expect(r.impreso).toContain("~ atributo de conversación «titulo» (id 11): cambia attribute_display_name");
    expect(r.impreso).toContain("~ macro «Cerrar caso» (global) (id 50): cambia actions");
    expect(falso.estado.macros).toHaveLength(2);
    expect(falso.estado.macros.find((m) => m.id === 51).actions).toEqual([]);
    expect(falso.estado.macros[0].actions[0].action_params[0]).toBe(MENSAJE_CIERRE);
  });

  it("si después de aplicar algo sigue distinto, lo dice y sale con 4", async () => {
    const macro = macroIgual();
    macro.actions = [];
    const falso = chatwootFalso({ defs: defsIguales(), macros: [macro], ignorarPatch: true });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(4);
    expect(r.impreso.at(-1)).toBe("queda distinto: ~ macro «Cerrar caso» (global) (id 50): cambia actions");
  });

  it("una macro personal con el mismo nombre se pasa a global", async () => {
    const macro = { ...macroIgual(), visibility: "personal" };
    const falso = chatwootFalso({ defs: defsIguales(), macros: [macro] });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(0);
    expect(escrituras(falso)).toEqual(["PATCH macros/50"]);
  });

  it("ensayo en seco: solo GET, aunque falte todo, e imprime el plan", async () => {
    const falso = chatwootFalso();
    const r = await correr(falso, false);
    expect(r.codigo).toBe(0);
    expect(escrituras(falso)).toEqual([]);
    expect(falso.estado.llamadas.every((l) => l.startsWith("GET "))).toBe(true);
    expect(r.impreso).toEqual([
      "Chatwoot https://chatwoot.example.test, cuenta 7. Modo: ensayo en seco (no escribe).",
      "? bandeja del portal: falta CHATWOOT_INBOX_PORTAL_ID; «lock to single conversation» NO se midió",
      "+ atributo de conversación «caso»: se crea",
      "+ atributo de conversación «titulo»: se crea",
      "+ macro «Cerrar caso» (global): se crea",
      "Pendientes: 3. Nada se escribió. Para aplicarlos: --aplicar.",
    ]);
  });

  it("error de la API al leer: sale con 3 y no escribe", async () => {
    const falso = chatwootFalso({ fallar: { "GET macros": 500 } });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(3);
    expect(escrituras(falso)).toEqual([]);
    expect(r.impreso.at(-1)).toBe("ERROR de la API: GET macros: HTTP 500");
  });

  it("error de la API al escribir: para en el primero y no sigue", async () => {
    const falso = chatwootFalso({ fallar: { "POST custom_attribute_definitions": 403 } });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(3);
    expect(escrituras(falso)).toEqual(["POST custom_attribute_definitions"]);
    expect(r.impreso.at(-1)).toMatch(/HTTP 403 \(¿el token es de un administrador\?\)$/);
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

  it("dos macros con el mismo nombre: no toca ninguna y sale con 4", async () => {
    const falso = chatwootFalso({ defs: defsIguales(), macros: [macroIgual(), { ...macroIgual(), id: 51 }] });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(4);
    expect(escrituras(falso)).toEqual([]);
    expect(r.impreso.at(-1)).toMatch(/hay 2 macros llamadas «Cerrar caso» \(ids 50, 51\)/);
  });

  it("macro que Chatwoot deja personal (token de agente): sale con 4", async () => {
    const falso = chatwootFalso({ defs: defsIguales(), visibilidadForzada: "personal" });
    const r = await correr(falso, true);
    expect(r.codigo).toBe(4);
    expect(r.impreso.at(-1)).toMatch(/no global: el token no es de un administrador/);
  });

  it("el token no aparece en nada de lo impreso", async () => {
    for (const aplicar of [false, true]) {
      const falso = chatwootFalso({ fallar: aplicar ? { "POST macros": 422 } : {} });
      const r = await correr(falso, aplicar);
      expect(r.impreso.join("\n")).not.toContain(TOKEN);
    }
  });

  it("el texto de cierre es el de la spec §4.6, con el código por Liquid y sin «tu caso .» si falta", () => {
    expect(MENSAJE_CIERRE).toBe(
      "Cerramos tu caso{% if conversation.custom_attribute.caso %} {{ conversation.custom_attribute.caso }}{% endif %}. " +
        "Si necesitas algo más sobre este mismo tema, respóndenos aquí dentro de los próximos 7 días y lo reabrimos.",
    );
    // Simulación de lo que rinde Liquid en los dos casos (sin Ruby): reemplazo del bloque condicional.
    const rendir = (caso) =>
      MENSAJE_CIERRE.replace(/\{% if [^%]+%\}(.*?)\{% endif %\}/, (_, dentro) =>
        caso ? dentro.replace(/\{\{[^}]+\}\}/, caso) : "",
      );
    expect(rendir("RC-2026-014")).toBe(
      "Cerramos tu caso RC-2026-014. Si necesitas algo más sobre este mismo tema, respóndenos aquí dentro de los próximos 7 días y lo reabrimos.",
    );
    expect(rendir(null)).toMatch(/^Cerramos tu caso\. Si necesitas/);
    expect(MENSAJE_CIERRE).not.toContain("`"); // Chatwoot no procesa Liquid entre comillas invertidas
  });
});

describe("la bandeja del portal (solo lectura)", () => {
  const CFG_BANDEJA = { ...CFG, inboxPortalId: 12 };
  const apiBandeja = (extra) => ({ id: 12, channel_type: "Channel::Api", lock_to_single_conversation: false, ...extra });

  it("apagado: lo dice y sale con 0", async () => {
    const falso = chatwootFalso({ defs: defsIguales(), macros: [macroIgual()], bandeja: apiBandeja() });
    const r = await correr(falso, true, CFG_BANDEJA);
    expect(r.codigo).toBe(0);
    expect(r.impreso).toContain("= bandeja del portal (id 12): «lock to single conversation» apagado");
    expect(falso.estado.llamadas).toContain("GET inboxes/12");
    expect(escrituras(falso)).toEqual([]);
  });

  it("encendido: ALTO y 4, también después de aplicar lo demás, y nunca escribe en la bandeja", async () => {
    for (const aplicar of [false, true]) {
      const falso = chatwootFalso({ bandeja: apiBandeja({ lock_to_single_conversation: true }) });
      const r = await correr(falso, aplicar, CFG_BANDEJA);
      expect(r.codigo).toBe(4);
      expect(r.impreso.some((l) => l.startsWith("ALTO: la bandeja del portal (id 12) tiene «lock to single conversation» ENCENDIDO"))).toBe(true);
      expect(escrituras(falso).some((l) => l.includes("inboxes"))).toBe(false);
      expect(escrituras(falso)).toHaveLength(aplicar ? 3 : 0);
    }
  });

  it("otra clase de bandeja o sin el dato: 4", async () => {
    for (const b of [apiBandeja({ channel_type: "Channel::Whatsapp" }), apiBandeja({ lock_to_single_conversation: undefined })]) {
      const falso = chatwootFalso({ defs: defsIguales(), macros: [macroIgual()], bandeja: b });
      const r = await correr(falso, false, CFG_BANDEJA);
      expect(r.codigo).toBe(4);
    }
  });
});

describe("leerConfig y leerArgs", () => {
  const env = { CHATWOOT_URL: "https://chatwoot.example.test", CHATWOOT_ACCOUNT_ID: "7", CHATWOOT_ROUTER_TOKEN: TOKEN };

  it("lee los nombres del puente", () => {
    expect(leerConfig(env)).toEqual(CFG);
    expect(leerConfig({ ...env, CHATWOOT_URL: "http://rails:3000" }).origin).toBe("http://rails:3000");
    expect(leerConfig({ ...env, CHATWOOT_INBOX_PORTAL_ID: "12" }).inboxPortalId).toBe(12);
  });

  it("rechaza sin origen, http remoto, con ruta, cuenta inválida o sin token, sin imprimir el token", () => {
    for (const malo of [
      { ...env, CHATWOOT_URL: "" },
      { ...env, CHATWOOT_URL: "http://chatwoot.example.test" },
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

  it("ensayo en seco por defecto; --aplicar lo cambia; lo desconocido se rechaza", () => {
    expect(leerArgs([])).toEqual({ aplicar: false });
    expect(leerArgs(["--dry-run"])).toEqual({ aplicar: false });
    expect(leerArgs(["--aplicar"])).toEqual({ aplicar: true });
    expect(leerArgs(["-", "--aplicar"])).toEqual({ aplicar: true });
    expect(() => leerArgs(["--apply"])).toThrow(ConfigInvalida);
  });
});
