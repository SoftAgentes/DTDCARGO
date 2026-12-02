#!/usr/bin/env node
// scripts/chatwoot/configurar-soporte-casos.mjs — SDD-0719 §4.6 (PR E): deja en la cuenta de Chatwoot
// lo que necesitan los casos del portal, por la API de cuenta y sin tocar nada más:
//
//   1. Las definiciones de atributo personalizado de CONVERSACIÓN `caso` y `titulo` (texto). Studio
//      ya los pone al crear la conversación de un caso (PR D); con la definición, el panel los
//      muestra con su nombre.
//   2. La macro «Cerrar caso» (visibilidad global): manda al cliente el mensaje de cierre y resuelve
//      la conversación.
//
// Idempotente: busca por clave (atributos) y por nombre (macro) antes de crear, compara y solo
// cambia lo distinto. Dos macros con el mismo nombre = ambigüedad: no toca ninguna y sale con 4.
//
// Por defecto es un ENSAYO EN SECO: solo hace GET e imprime el plan. Escribe únicamente con
// `--aplicar`, y después vuelve a leer para comprobar que no quedó nada pendiente.
//
// Entorno (los mismos nombres que usa el puente del portal, `lib/studio/chatwoot/config.ts` y
// `router-api.ts`):
//   CHATWOOT_URL            origen de Chatwoot. Obligatorio aquí (el puente cae a producción si
//                           falta; este guion no: sin origen explícito no habla con nadie)
//   CHATWOOT_ACCOUNT_ID     la cuenta
//   CHATWOOT_INBOX_PORTAL_ID la bandeja «Conversaciones del portal». Opcional: si está, el guion LEE
//                           (nunca cambia) si tiene «lock to single conversation» y avisa si está
//                           encendido (con dos casos, el segundo caería en la conversación del primero)
//   CHATWOOT_ROUTER_TOKEN   token del usuario de servicio. SECRETO: nunca se imprime ni se escribe
//                           en disco. Crear la macro global y las definiciones pide un ADMINISTRADOR
//                           de la cuenta (`MacroPolicy`, `CustomAttributeDefinitionPolicy`)
//
// Cómo se corre (lo hace el Director, con su OK; runbook chatwoot-portal-encendido.md §8): dentro del
// contenedor de la web, que ya tiene las tres variables, para que el token no pase por el host:
//   docker exec -i <contenedor-web> node --input-type=module - < scripts/chatwoot/configurar-soporte-casos.mjs
//   docker exec -i <contenedor-web> node --input-type=module - --aplicar < scripts/chatwoot/configurar-soporte-casos.mjs
//
// Códigos de salida: 0 bien · 2 configuración o argumentos inválidos · 3 error de la API ·
// 4 ambigüedad, la comprobación posterior no cuadra o la bandeja del portal no está lista.

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const ATRIBUTOS = Object.freeze([
  Object.freeze({
    attribute_key: "caso",
    attribute_display_name: "Caso",
    attribute_display_type: "text",
    attribute_model: "conversation_attribute",
    attribute_description: "Número del caso del portal (RC-AAAA-NNN). Lo pone Studio; no se edita a mano.",
  }),
  Object.freeze({
    attribute_key: "titulo",
    attribute_display_name: "Título del caso",
    attribute_display_type: "text",
    attribute_model: "conversation_attribute",
    attribute_description: "El título que escribió el cliente al crear el caso. Lo pone Studio; no se edita a mano.",
  }),
]);

/** Campos de una definición que este guion gobierna. La clave y el modelo identifican; el resto se compara. */
const CAMPOS_ATRIBUTO = ["attribute_display_name", "attribute_display_type", "attribute_description"];

export const NOMBRE_MACRO = "Cerrar caso";

/**
 * El mensaje de cierre (spec §4.6). Chatwoot 4.20.1 pasa el contenido de un mensaje saliente por
 * Liquid antes de guardarlo (`Liquidable#process_liquid_in_content`), con la variable
 * `conversation` = `ConversationDrop`, cuyo `custom_attribute` devuelve los atributos
 * personalizados de la conversación. El `if` evita «tu caso .» si la conversación no tiene `caso`
 * (un chat viejo del portal, o una conversación de otra bandeja).
 */
export const MENSAJE_CIERRE =
  "Cerramos tu caso{% if conversation.custom_attribute.caso %} {{ conversation.custom_attribute.caso }}{% endif %}. " +
  "Si necesitas algo más sobre este mismo tema, respóndenos aquí dentro de los próximos 7 días y lo reabrimos.";

export const MACRO = Object.freeze({
  name: NOMBRE_MACRO,
  visibility: "global",
  actions: Object.freeze([
    Object.freeze({ action_name: "send_message", action_params: Object.freeze([MENSAJE_CIERRE]) }),
    Object.freeze({ action_name: "resolve_conversation", action_params: Object.freeze([]) }),
  ]),
});

export class ConfigInvalida extends Error {}
export class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje);
    this.estado = estado;
  }
}
export class Ambiguo extends Error {}

const ID = /^[1-9][0-9]{0,9}$/;
const HTTP_LOCAL = new Set(["localhost", "127.0.0.1", "rails"]);

/** Lee y valida el entorno. No devuelve el token en ningún texto: solo dentro del objeto. */
export function leerConfig(env = process.env) {
  const t = (k) => (env[k] ?? "").trim();
  const crudo = t("CHATWOOT_URL");
  if (!crudo) throw new ConfigInvalida("falta CHATWOOT_URL (este guion no tiene origen por defecto)");
  let url;
  try {
    url = new URL(crudo);
  } catch {
    throw new ConfigInvalida("CHATWOOT_URL no es una URL");
  }
  const local = url.protocol === "http:" && HTTP_LOCAL.has(url.hostname);
  if (url.protocol !== "https:" && !local) {
    throw new ConfigInvalida("CHATWOOT_URL tiene que ser https (http solo para localhost, 127.0.0.1 o rails)");
  }
  if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) {
    throw new ConfigInvalida("CHATWOOT_URL tiene que ser un origen, sin ruta, credenciales ni consulta");
  }
  const cuenta = t("CHATWOOT_ACCOUNT_ID");
  if (!ID.test(cuenta)) throw new ConfigInvalida("CHATWOOT_ACCOUNT_ID tiene que ser un entero positivo");
  const token = t("CHATWOOT_ROUTER_TOKEN");
  if (token.length < 8) throw new ConfigInvalida("falta CHATWOOT_ROUTER_TOKEN");
  const bandeja = t("CHATWOOT_INBOX_PORTAL_ID");
  if (bandeja && !ID.test(bandeja)) throw new ConfigInvalida("CHATWOOT_INBOX_PORTAL_ID tiene que ser un entero positivo");
  return { origin: url.origin, accountId: Number(cuenta), token, ...(bandeja ? { inboxPortalId: Number(bandeja) } : {}) };
}

export function leerArgs(argv) {
  let aplicar = false;
  for (const a of argv) {
    if (a === "-") continue; // el script llegó por stdin (`node --input-type=module -`)
    if (a === "--aplicar") aplicar = true;
    else if (a === "--dry-run" || a === "--ensayo") aplicar = false;
    else throw new ConfigInvalida(`argumento desconocido: ${a} (usa --dry-run o --aplicar)`);
  }
  return { aplicar };
}

/** Cliente mínimo de la API de cuenta. Sin seguir redirecciones: el token va en una cabecera propia. */
export function clienteCuenta(cfg, fetchImpl = globalThis.fetch) {
  const base = `${cfg.origin}/api/v1/accounts/${cfg.accountId}`;
  return async function llamar(metodo, ruta, cuerpo) {
    let r;
    try {
      r = await fetchImpl(`${base}/${ruta}`, {
        method: metodo,
        headers: {
          api_access_token: cfg.token,
          accept: "application/json",
          ...(cuerpo === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      });
    } catch (e) {
      // El mensaje de la red no lleva el token (va en una cabecera); igual se reduce al nombre.
      throw new ErrorApi(`${metodo} ${ruta}: sin respuesta (${e?.name ?? "error"})`, 0);
    }
    if (!r.ok) throw new ErrorApi(`${metodo} ${ruta}: HTTP ${r.status}`, r.status);
    if (r.status === 204) return null;
    try {
      return await r.json();
    } catch {
      throw new ErrorApi(`${metodo} ${ruta}: la respuesta no es JSON`, r.status);
    }
  };
}

const texto = (v) => (v === null || v === undefined ? "" : String(v));

/** Lo distinto entre una definición existente y la deseada (nombres de campo). */
export function diferenciasAtributo(actual, deseado) {
  return CAMPOS_ATRIBUTO.filter((c) => texto(actual?.[c]) !== texto(deseado[c]));
}

function normalizarAcciones(acciones) {
  if (!Array.isArray(acciones)) return [];
  return acciones.map((a) => ({
    action_name: texto(a?.action_name),
    action_params: Array.isArray(a?.action_params) ? a.action_params.map(texto) : [],
  }));
}

/** Lo distinto entre la macro existente y la deseada (nombres de campo). */
export function diferenciasMacro(actual, deseada) {
  const out = [];
  if (texto(actual?.visibility) !== deseada.visibility) out.push("visibility");
  if (JSON.stringify(normalizarAcciones(actual?.actions)) !== JSON.stringify(normalizarAcciones(deseada.actions))) {
    out.push("actions");
  }
  return out;
}

/** Lee el estado de la cuenta y arma el plan. Solo GET. */
export async function planificar(llamar) {
  const defs = await llamar("GET", "custom_attribute_definitions?attribute_model=conversation_attribute");
  if (!Array.isArray(defs)) throw new ErrorApi("GET custom_attribute_definitions: forma inesperada", 200);
  const plan = [];
  for (const deseado of ATRIBUTOS) {
    const iguales = defs.filter(
      (d) => d?.attribute_key === deseado.attribute_key && (d?.attribute_model ?? deseado.attribute_model) === deseado.attribute_model,
    );
    if (iguales.length > 1) throw new Ambiguo(`hay ${iguales.length} definiciones de conversación con la clave «${deseado.attribute_key}»`);
    const actual = iguales[0];
    if (!actual) plan.push({ tipo: "atributo", clave: deseado.attribute_key, accion: "crear", deseado });
    else {
      const campos = diferenciasAtributo(actual, deseado);
      plan.push({ tipo: "atributo", clave: deseado.attribute_key, id: actual.id, accion: campos.length ? "actualizar" : "igual", campos, deseado });
    }
  }

  const macros = await llamar("GET", "macros");
  const lista = Array.isArray(macros?.payload) ? macros.payload : null;
  if (!lista) throw new ErrorApi("GET macros: forma inesperada", 200);
  const iguales = lista.filter((m) => texto(m?.name).trim() === NOMBRE_MACRO);
  if (iguales.length > 1) {
    throw new Ambiguo(`hay ${iguales.length} macros llamadas «${NOMBRE_MACRO}» (ids ${iguales.map((m) => m.id).join(", ")}); deja una a mano`);
  }
  const actual = iguales[0];
  if (!actual) plan.push({ tipo: "macro", clave: NOMBRE_MACRO, accion: "crear", deseado: MACRO });
  else {
    const campos = diferenciasMacro(actual, MACRO);
    plan.push({ tipo: "macro", clave: NOMBRE_MACRO, id: actual.id, accion: campos.length ? "actualizar" : "igual", campos, deseado: MACRO });
  }
  return plan;
}

/** El plan en texto, sin secretos. */
export function describirPlan(plan) {
  const sig = { crear: "+", actualizar: "~", igual: "=" };
  return plan.map((p) => {
    const que = p.tipo === "atributo" ? `atributo de conversación «${p.clave}»` : `macro «${p.clave}» (global)`;
    const id = p.id ? ` (id ${p.id})` : "";
    if (p.accion === "crear") return `${sig.crear} ${que}: se crea`;
    if (p.accion === "actualizar") return `${sig.actualizar} ${que}${id}: cambia ${p.campos.join(", ")}`;
    return `${sig.igual} ${que}${id}: sin cambios`;
  });
}

/**
 * Solo lectura: la bandeja del portal tiene que ser de canal API y con «lock to single conversation»
 * APAGADO. Con la opción encendida, `ConversationBuilder#look_up_exising_conversation` (Chatwoot
 * 4.20.1) devuelve la última conversación del contacto en vez de crear otra, y el segundo caso de un
 * cliente no saldría (`chatwoot_portal_vincular` da 23505). Devuelve { lista, linea }.
 */
export async function revisarBandeja(llamar, inboxId) {
  if (!inboxId) {
    return { lista: true, linea: "? bandeja del portal: falta CHATWOOT_INBOX_PORTAL_ID; «lock to single conversation» NO se midió" };
  }
  const b = await llamar("GET", `inboxes/${inboxId}`);
  if (b?.channel_type !== "Channel::Api") {
    return { lista: false, linea: `ALTO: la bandeja ${inboxId} no es de canal API (${texto(b?.channel_type) || "sin tipo"})` };
  }
  if (b.lock_to_single_conversation === true) {
    return {
      lista: false,
      linea: `ALTO: la bandeja del portal (id ${inboxId}) tiene «lock to single conversation» ENCENDIDO; apágalo antes de encender soporte_casos`,
    };
  }
  if (b.lock_to_single_conversation !== false) {
    return { lista: false, linea: `ALTO: la bandeja del portal (id ${inboxId}) no dice si tiene «lock to single conversation»` };
  }
  return { lista: true, linea: `= bandeja del portal (id ${inboxId}): «lock to single conversation» apagado` };
}

async function aplicarPaso(llamar, p) {
  if (p.tipo === "atributo") {
    const cuerpo = { custom_attribute_definition: { ...p.deseado } };
    if (p.accion === "crear") return llamar("POST", "custom_attribute_definitions", cuerpo);
    return llamar("PATCH", `custom_attribute_definitions/${p.id}`, cuerpo);
  }
  const cuerpo = { name: p.deseado.name, visibility: p.deseado.visibility, actions: p.deseado.actions };
  if (p.accion === "crear") return llamar("POST", "macros", cuerpo);
  return llamar("PATCH", `macros/${p.id}`, cuerpo);
}

/**
 * Corre todo. Devuelve { codigo, lineas } y escribe cada línea con `log`. Nunca imprime el token.
 * Con `aplicar = false` solo hace GET.
 */
export async function ejecutar({ cfg, aplicar, fetchImpl = globalThis.fetch, log = console.log }) {
  const lineas = [];
  const decir = (s) => {
    lineas.push(s);
    log(s);
  };
  const llamar = clienteCuenta(cfg, fetchImpl);
  decir(`Chatwoot ${cfg.origin}, cuenta ${cfg.accountId}. Modo: ${aplicar ? "APLICAR" : "ensayo en seco (no escribe)"}.`);
  let bandejaLista = true;
  const fin = (codigo, plan) => ({ codigo: codigo === 0 && !bandejaLista ? 4 : codigo, lineas, ...(plan ? { plan } : {}) });
  try {
    const bandeja = await revisarBandeja(llamar, cfg.inboxPortalId);
    bandejaLista = bandeja.lista;
    decir(bandeja.linea);
    const plan = await planificar(llamar);
    for (const l of describirPlan(plan)) decir(l);
    const pendientes = plan.filter((p) => p.accion !== "igual");
    if (!pendientes.length) {
      decir("Sin cambios: la cuenta ya está como la pide la SDD-0719.");
      return fin(0, plan);
    }
    if (!aplicar) {
      decir(`Pendientes: ${pendientes.length}. Nada se escribió. Para aplicarlos: --aplicar.`);
      return fin(0, plan);
    }
    for (const p of pendientes) {
      const r = await aplicarPaso(llamar, p);
      if (p.tipo === "macro" && r && texto(r.visibility) && texto(r.visibility) !== "global") {
        // `Macro#set_visibility` la baja a personal si el usuario es agente: el token no es de un admin.
        throw new Ambiguo(`la macro quedó «${texto(r.visibility)}», no global: el token no es de un administrador de la cuenta`);
      }
      decir(`hecho: ${p.tipo} «${p.clave}» (${p.accion === "crear" ? "creado" : "actualizado"})`);
    }
    const despues = await planificar(llamar);
    const quedan = despues.filter((p) => p.accion !== "igual");
    if (quedan.length) {
      for (const l of describirPlan(quedan)) decir(`queda distinto: ${l}`);
      return fin(4, plan);
    }
    decir("Comprobado: después de aplicar, todo está sin cambios pendientes.");
    return fin(0, plan);
  } catch (e) {
    if (e instanceof Ambiguo) {
      decir(`ALTO: ${e.message}`);
      return fin(4);
    }
    if (e instanceof ErrorApi) {
      const pista = e.estado === 401 ? " (token inválido)" : e.estado === 403 || e.estado === 422 ? " (¿el token es de un administrador?)" : "";
      decir(`ERROR de la API: ${e.message}${pista}`);
      return fin(3);
    }
    throw e;
  }
}

async function main() {
  let cfg;
  let args;
  try {
    args = leerArgs(process.argv.slice(2));
    cfg = leerConfig();
  } catch (e) {
    if (e instanceof ConfigInvalida) {
      console.error(`configuración inválida: ${e.message}`);
      process.exit(2);
    }
    throw e;
  }
  const { codigo } = await ejecutar({ cfg, aplicar: args.aplicar });
  process.exit(codigo);
}

// Corre solo como programa: por ruta (`node scripts/chatwoot/…`) o por stdin (`node --input-type=module -`).
const porStdin = process.argv[1] === "-";
const porRuta = Boolean(process.argv[1]) && !porStdin && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (porStdin || porRuta) {
  main().catch((e) => {
    console.error(`error inesperado: ${e?.name ?? "Error"}`);
    process.exit(3);
  });
}
