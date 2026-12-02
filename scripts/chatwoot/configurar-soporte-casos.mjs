#!/usr/bin/env node
// scripts/chatwoot/configurar-soporte-casos.mjs — SDD-0719 §4.6 (PR E): deja en una cuenta de Chatwoot
// lo que necesitan los casos del portal, por la API de cuenta y sin tocar nada más:
//
//   1. Las definiciones de atributo personalizado de CONVERSACIÓN `caso` y `titulo` (texto). Studio
//      ya los pone al crear la conversación de un caso (PR D); con la definición, el panel los
//      muestra con su nombre.
//   2. La macro «Cerrar caso (portal)» (visibilidad global), con UNA sola acción: resolver la
//      conversación. No manda mensaje (decisión del Director en la revisión de la #873): una macro
//      de Chatwoot vale para todas las bandejas de la cuenta, y una que escribiera «Cerramos tu
//      caso» llegaría también a WhatsApp o Instagram si alguien la usa ahí. Solo resolviendo es
//      inofensiva en cualquier bandeja (hace lo mismo que el botón «Resolver»). El mensaje de cierre
//      al cliente lo escribe el sistema en el hilo del caso cuando la conversación pasa a resuelta.
//
// Antes de escribir, siempre en este orden y solo leyendo:
//   a. el ROL del usuario del token en la cuenta (`GET /api/v1/profile`, `accounts[].role`): crear la
//      macro global y las definiciones exige `administrator` (`MacroPolicy`,
//      `CustomAttributeDefinitionPolicy`; un agente vería su macro bajada a personal);
//   b. la bandeja del portal: canal API y «lock to single conversation» apagado;
//   c. lo que ya existe, buscado por clave/nombre exactos y también NORMALIZADOS (espacios y
//      mayúsculas). Un parecido que no es idéntico, o algo idéntico con valores distintos, es ALTO:
//      se muestran los valores actuales completos y no se toca. Lo distinto se actualiza solo con
//      `--actualizar` además de `--aplicar`.
// Con cualquier ALTO, `--aplicar` no escribe nada.
//
// Por defecto es un ENSAYO EN SECO: solo hace GET e imprime el plan. Escribe únicamente con
// `--aplicar --cuenta <id>` (el id tiene que coincidir con CHATWOOT_ACCOUNT_ID), y después vuelve a
// leer para comprobar que no quedó nada pendiente.
//
// Entorno (los mismos nombres que usa el puente del portal, `lib/studio/chatwoot/config.ts`,
// `router-api.ts` y `portal.ts`):
//   CHATWOOT_URL             origen de Chatwoot. Obligatorio aquí (el puente cae a producción si
//                            falta; este guion no: sin origen explícito no habla con nadie)
//   CHATWOOT_ACCOUNT_ID      la cuenta
//   CHATWOOT_INBOX_PORTAL_ID la bandeja «Conversaciones del portal». Sin ella, el ensayo avisa y
//                            `--aplicar` no escribe
//   CHATWOOT_ROUTER_TOKEN    token del usuario de servicio. SECRETO: nunca se imprime ni se escribe
//                            en disco. La respuesta de `/profile` lo trae de vuelta: no se imprime nada
//                            de ella salvo el rol
//
// Cómo se corre (lo hace el Director, con su OK; runbook chatwoot-portal-encendido.md §8.6): dentro
// del contenedor de la web, que ya tiene las variables, para que el token no pase por el host:
//   docker exec -i <contenedor-web> node --input-type=module - --cuenta <id> < scripts/chatwoot/configurar-soporte-casos.mjs
//   docker exec -i <contenedor-web> node --input-type=module - --aplicar --cuenta <id> < scripts/chatwoot/configurar-soporte-casos.mjs
//
// Códigos de salida: 0 bien · 2 configuración o argumentos inválidos · 3 error de la API ·
// 4 ALTO (rol, bandeja, parecido, distinto sin --actualizar o comprobación posterior que no cuadra).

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

export const NOMBRE_MACRO = "Cerrar caso (portal)";

export const MACRO = Object.freeze({
  name: NOMBRE_MACRO,
  visibility: "global",
  actions: Object.freeze([Object.freeze({ action_name: "resolve_conversation", action_params: Object.freeze([]) })]),
});

export class ConfigInvalida extends Error {}
export class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje);
    this.estado = estado;
  }
}
export class Alto extends Error {}

const ID = /^[1-9][0-9]{0,9}$/;
/** Las mismas reglas de `lib/runtime/chatwoot-origin.ts`: https, y http solo para desarrollo local. */
const HTTP_LOCAL = new Set(["localhost", "127.0.0.1"]);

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
    throw new ConfigInvalida("CHATWOOT_URL tiene que ser https (http solo para localhost o 127.0.0.1, como chatwoot-origin.ts)");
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

/**
 * Argumentos: `--dry-run` (por defecto), `--aplicar`, `--actualizar` (solo con `--aplicar`) y
 * `--cuenta <id>`, obligatoria con `--aplicar`.
 */
export function leerArgs(argv) {
  let aplicar = false;
  let actualizar = false;
  let cuenta = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-") continue; // el script llegó por stdin (`node --input-type=module -`)
    if (a === "--aplicar") aplicar = true;
    else if (a === "--actualizar") actualizar = true;
    else if (a === "--dry-run" || a === "--ensayo") aplicar = false;
    else if (a === "--cuenta") {
      const v = argv[++i] ?? "";
      if (!ID.test(v)) throw new ConfigInvalida("--cuenta necesita el id numérico de la cuenta");
      cuenta = Number(v);
    } else throw new ConfigInvalida(`argumento desconocido: ${a} (usa --dry-run, --aplicar, --actualizar o --cuenta <id>)`);
  }
  if (actualizar && !aplicar) throw new ConfigInvalida("--actualizar solo vale junto con --aplicar");
  if (aplicar && cuenta === null) throw new ConfigInvalida("--aplicar exige --cuenta <id>, igual a CHATWOOT_ACCOUNT_ID");
  return { aplicar, actualizar, cuenta };
}

/** La cuenta del argumento tiene que ser la del entorno: así no se escribe en la cuenta equivocada. */
export function comprobarCuenta(cfg, args) {
  if (args.cuenta !== null && args.cuenta !== cfg.accountId) {
    throw new ConfigInvalida(`--cuenta ${args.cuenta} no coincide con CHATWOOT_ACCOUNT_ID (${cfg.accountId}); no se escribe nada`);
  }
}

/**
 * Cliente mínimo de la API. Sin seguir redirecciones: el token va en una cabecera propia
 * (`api_access_token`), que `fetch` no quita al saltar a otro origen. Las rutas sin «/» inicial son
 * de la cuenta; las que empiezan con «/» cuelgan de `/api/v1`.
 */
export function clienteCuenta(cfg, fetchImpl = globalThis.fetch) {
  const base = `${cfg.origin}/api/v1`;
  return async function llamar(metodo, ruta, cuerpo) {
    const url = ruta.startsWith("/") ? `${base}${ruta}` : `${base}/accounts/${cfg.accountId}/${ruta}`;
    let r;
    try {
      r = await fetchImpl(url, {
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
      // Una redirección con `redirect: "error"` también cae aquí. El mensaje de la red no lleva el
      // token (va en una cabecera); igual se reduce al nombre del error.
      throw new ErrorApi(`${metodo} ${ruta}: sin respuesta o con redirección (${e?.name ?? "error"})`, 0);
    }
    if (r.status >= 300 && r.status < 400) throw new ErrorApi(`${metodo} ${ruta}: redirección (HTTP ${r.status})`, r.status);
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
/** Para buscar parecidos: sin espacios de más y sin mayúsculas. */
export const normalizar = (v) => texto(v).trim().replace(/\s+/g, " ").toLowerCase();

function normalizarAcciones(acciones) {
  if (!Array.isArray(acciones)) return [];
  return acciones.map((a) => ({
    action_name: texto(a?.action_name),
    action_params: Array.isArray(a?.action_params) ? a.action_params.map(texto) : [],
  }));
}

/** Lo distinto entre una definición existente y la deseada (nombres de campo). */
export function diferenciasAtributo(actual, deseado) {
  return CAMPOS_ATRIBUTO.filter((c) => texto(actual?.[c]) !== texto(deseado[c]));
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

/** Los valores actuales completos de lo que existe, para que quien corre el guion decida. */
export function valoresActuales(tipo, o) {
  if (tipo === "atributo") {
    return `id ${o?.id}, clave ${JSON.stringify(texto(o?.attribute_key))}, tipo ${JSON.stringify(texto(o?.attribute_display_type))}, ` +
      `nombre visible ${JSON.stringify(texto(o?.attribute_display_name))}, descripción ${JSON.stringify(texto(o?.attribute_description))}`;
  }
  return `id ${o?.id}, nombre ${JSON.stringify(texto(o?.name))}, visibilidad ${JSON.stringify(texto(o?.visibility))}, ` +
    `acciones ${JSON.stringify(o?.actions ?? null)}`;
}

/**
 * Solo lectura: el rol del usuario del token en la cuenta. `GET /api/v1/profile` (Chatwoot 4.20.1,
 * `api/v1/models/_user.json.jbuilder`) trae `accounts[]` con `id` y `role`. La respuesta trae también
 * el propio token y datos del usuario: de ella solo se usa el rol.
 */
export async function revisarRol(llamar, accountId) {
  const perfil = await llamar("GET", "/profile");
  const cuentas = Array.isArray(perfil?.accounts) ? perfil.accounts : null;
  if (!cuentas) throw new ErrorApi("GET /profile: forma inesperada", 200);
  const aqui = cuentas.find((c) => Number(c?.id) === accountId);
  if (!aqui) return { listo: false, linea: `ALTO: el usuario del token no pertenece a la cuenta ${accountId}` };
  const rol = texto(aqui.role);
  if (rol !== "administrator") {
    return { listo: false, linea: `ALTO: el usuario del token es «${rol || "sin rol"}» en la cuenta ${accountId}; hace falta administrator` };
  }
  return { listo: true, linea: `= rol en la cuenta ${accountId}: administrator` };
}

/**
 * Solo lectura: la bandeja del portal tiene que ser de canal API y con «lock to single conversation»
 * APAGADO. Con la opción encendida, `ConversationBuilder#look_up_exising_conversation` (Chatwoot
 * 4.20.1) devuelve la última conversación del contacto en vez de crear otra, y el segundo caso de un
 * cliente no saldría (`chatwoot_portal_vincular` da 23505).
 */
export async function revisarBandeja(llamar, inboxId) {
  if (!inboxId) {
    return { listo: false, linea: "ALTO: falta CHATWOOT_INBOX_PORTAL_ID; «lock to single conversation» NO se midió" };
  }
  const b = await llamar("GET", `inboxes/${inboxId}`);
  if (b?.channel_type !== "Channel::Api") {
    return { listo: false, linea: `ALTO: la bandeja ${inboxId} no es de canal API (${texto(b?.channel_type) || "sin tipo"})` };
  }
  if (b.lock_to_single_conversation === true) {
    return {
      listo: false,
      linea: `ALTO: la bandeja del portal (id ${inboxId}) tiene «lock to single conversation» ENCENDIDO; apágalo antes de seguir`,
    };
  }
  if (b.lock_to_single_conversation !== false) {
    return { listo: false, linea: `ALTO: la bandeja del portal (id ${inboxId}) no dice si tiene «lock to single conversation»` };
  }
  return { listo: true, linea: `= bandeja del portal (id ${inboxId}): canal API, «lock to single conversation» apagado` };
}

/**
 * Lee lo que existe y arma el plan. Solo GET. Cada paso: `crear`, `igual`, `distinto` (idéntico por
 * clave o nombre pero con otros valores) o `parecido` (coincide solo al normalizar, o hay más de uno).
 */
export async function planificar(llamar) {
  const defs = await llamar("GET", "custom_attribute_definitions?attribute_model=conversation_attribute");
  if (!Array.isArray(defs)) throw new ErrorApi("GET custom_attribute_definitions: forma inesperada", 200);
  const plan = [];
  for (const deseado of ATRIBUTOS) {
    const delModelo = defs.filter((d) => (d?.attribute_model ?? deseado.attribute_model) === deseado.attribute_model);
    const parecidos = delModelo.filter((d) => normalizar(d?.attribute_key) === normalizar(deseado.attribute_key));
    const exactos = parecidos.filter((d) => d?.attribute_key === deseado.attribute_key);
    const base = { tipo: "atributo", clave: deseado.attribute_key, deseado };
    if (!parecidos.length) plan.push({ ...base, accion: "crear" });
    else if (parecidos.length > 1 || exactos.length !== 1) plan.push({ ...base, accion: "parecido", actuales: parecidos });
    else {
      const campos = diferenciasAtributo(exactos[0], deseado);
      plan.push({ ...base, id: exactos[0].id, accion: campos.length ? "distinto" : "igual", campos, actuales: [exactos[0]] });
    }
  }

  const macros = await llamar("GET", "macros");
  const lista = Array.isArray(macros?.payload) ? macros.payload : null;
  if (!lista) throw new ErrorApi("GET macros: forma inesperada", 200);
  const parecidas = lista.filter((m) => normalizar(m?.name) === normalizar(NOMBRE_MACRO));
  const exactas = parecidas.filter((m) => m?.name === NOMBRE_MACRO);
  const base = { tipo: "macro", clave: NOMBRE_MACRO, deseado: MACRO };
  if (!parecidas.length) plan.push({ ...base, accion: "crear" });
  else if (parecidas.length > 1 || exactas.length !== 1) plan.push({ ...base, accion: "parecido", actuales: parecidas });
  else {
    const campos = diferenciasMacro(exactas[0], MACRO);
    plan.push({ ...base, id: exactas[0].id, accion: campos.length ? "distinto" : "igual", campos, actuales: [exactas[0]] });
  }
  return plan;
}

/** El plan en texto, sin secretos. `actualizar` dice si los «distinto» se van a cambiar. */
export function describirPlan(plan, { actualizar = false } = {}) {
  const lineas = [];
  for (const p of plan) {
    const que = p.tipo === "atributo" ? `atributo de conversación «${p.clave}»` : `macro «${p.clave}» (global)`;
    const id = p.id ? ` (id ${p.id})` : "";
    if (p.accion === "crear") lineas.push(`+ ${que}: se crea`);
    else if (p.accion === "igual") lineas.push(`= ${que}${id}: sin cambios`);
    else if (p.accion === "distinto") {
      lineas.push(
        actualizar
          ? `~ ${que}${id}: cambia ${p.campos.join(", ")} (--actualizar)`
          : `ALTO ~ ${que}${id}: existe con otros valores (${p.campos.join(", ")}); no se toca sin --actualizar`,
      );
      for (const a of p.actuales) lineas.push(`    actual: ${valoresActuales(p.tipo, a)}`);
    } else {
      lineas.push(`ALTO ? ${que}: hay ${p.actuales.length} parecido(s) que no son idénticos o están repetidos; no se toca ninguno`);
      for (const a of p.actuales) lineas.push(`    actual: ${valoresActuales(p.tipo, a)}`);
    }
  }
  return lineas;
}

async function aplicarPaso(llamar, p) {
  if (p.tipo === "atributo") {
    const cuerpo = { custom_attribute_definition: { ...p.deseado } };
    // Chatwoot 4.20.1 responde la definición sola (`custom_attribute_definitions/create|update.json.jbuilder`).
    return p.accion === "crear"
      ? llamar("POST", "custom_attribute_definitions", cuerpo)
      : llamar("PATCH", `custom_attribute_definitions/${p.id}`, cuerpo);
  }
  const cuerpo = { name: p.deseado.name, visibility: p.deseado.visibility, actions: p.deseado.actions };
  // Responde `{ payload: { …macro } }` (`macros/create|update.json.jbuilder`).
  const r = p.accion === "crear" ? await llamar("POST", "macros", cuerpo) : await llamar("PATCH", `macros/${p.id}`, cuerpo);
  const macro = r?.payload;
  if (!macro || typeof macro !== "object") throw new ErrorApi(`${p.accion === "crear" ? "POST" : "PATCH"} macros: forma inesperada`, 200);
  if (texto(macro.visibility) !== "global") {
    // `Macro#set_visibility` la baja a personal si el usuario es agente. El rol se revisó antes; esto es la red.
    throw new Alto(`la macro quedó «${texto(macro.visibility)}», no global: el token no es de un administrador de la cuenta`);
  }
  return macro;
}

const PISTAS = {
  401: " (sin permiso: token inválido, cuenta suspendida o el usuario no puede hacer esto; Pundit responde 401)",
  403: " (la API no está habilitada en esta cuenta: api_and_webhooks)",
  404: " (no existe: revisa la cuenta o el id)",
  422: " (Chatwoot rechazó los datos)",
};

/**
 * Corre todo. Devuelve { codigo, lineas } y escribe cada línea con `log`. Nunca imprime el token.
 * Sin `aplicar` solo hace GET. Con `aplicar`, cualquier ALTO deja la cuenta sin tocar.
 */
export async function ejecutar({ cfg, aplicar, actualizar = false, fetchImpl = globalThis.fetch, log = console.log }) {
  const lineas = [];
  const decir = (s) => {
    lineas.push(s);
    log(s);
  };
  const llamar = clienteCuenta(cfg, fetchImpl);
  const modo = aplicar ? (actualizar ? "APLICAR y ACTUALIZAR lo distinto" : "APLICAR (solo crear)") : "ensayo en seco (no escribe)";
  decir(`Chatwoot ${cfg.origin}, cuenta ${cfg.accountId}. Modo: ${modo}.`);
  try {
    const rol = await revisarRol(llamar, cfg.accountId);
    decir(rol.linea);
    const bandeja = await revisarBandeja(llamar, cfg.inboxPortalId);
    decir(bandeja.linea);
    const plan = await planificar(llamar);
    for (const l of describirPlan(plan, { actualizar })) decir(l);

    const altos = [];
    if (!rol.listo) altos.push("rol");
    if (!bandeja.listo) altos.push("bandeja");
    if (plan.some((p) => p.accion === "parecido")) altos.push("parecidos");
    if (!actualizar && plan.some((p) => p.accion === "distinto")) altos.push("distintos sin --actualizar");
    // Un «distinto» sin --actualizar ya cortó arriba como ALTO: aquí solo llegan los que se pueden escribir.
    const pendientes = plan.filter((p) => p.accion === "crear" || p.accion === "distinto");

    if (altos.length) {
      decir(`ALTO (${altos.join(", ")}): ${aplicar ? "no se escribió nada" : "con --aplicar no se escribiría nada"}.`);
      return { codigo: 4, lineas, plan };
    }
    if (!pendientes.length) {
      decir("Sin cambios: la cuenta ya está como la pide la SDD-0719.");
      return { codigo: 0, lineas, plan };
    }
    if (!aplicar) {
      decir(`Pendientes: ${pendientes.length}. Nada se escribió. Para aplicarlos: --aplicar --cuenta ${cfg.accountId}.`);
      return { codigo: 0, lineas, plan };
    }
    for (const p of pendientes) {
      await aplicarPaso(llamar, p);
      decir(`hecho: ${p.tipo} «${p.clave}» (${p.accion === "crear" ? "creado" : "actualizado"})`);
    }
    const despues = await planificar(llamar);
    const quedan = despues.filter((p) => p.accion !== "igual");
    if (quedan.length) {
      for (const l of describirPlan(quedan)) decir(`queda distinto: ${l}`);
      return { codigo: 4, lineas, plan };
    }
    decir("Comprobado: después de aplicar, todo está sin cambios pendientes.");
    return { codigo: 0, lineas, plan };
  } catch (e) {
    if (e instanceof Alto) {
      decir(`ALTO: ${e.message}`);
      return { codigo: 4, lineas };
    }
    if (e instanceof ErrorApi) {
      decir(`ERROR de la API: ${e.message}${PISTAS[e.estado] ?? ""}`);
      return { codigo: 3, lineas };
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
    comprobarCuenta(cfg, args);
  } catch (e) {
    if (e instanceof ConfigInvalida) {
      console.error(`configuración inválida: ${e.message}`);
      process.exit(2);
    }
    throw e;
  }
  const { codigo } = await ejecutar({ cfg, aplicar: args.aplicar, actualizar: args.actualizar });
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
