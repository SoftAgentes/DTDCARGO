"use server";

/**
 * SDD-0719 · Las acciones de Soporte por casos del portal.
 *
 * Todas empiezan igual: el principal sale de la sesión y el interruptor `soporte_casos` se
 * lee por su tenant. Apagado, ninguna hace nada: responden que no está disponible. El
 * tenant y el cliente nunca llegan del navegador.
 *
 * El caso y la respuesta los crea la base (`portal_caso_crear`, `portal_caso_responder`) con
 * la sesión del cliente; la credencial de servicio se usa solo para el depósito y para la
 * tabla de archivos, que el cliente del portal no toca.
 *
 * El orden de un envío con archivos está en `lib/portal/soporte-casos/subida.ts`: revisar
 * los objetos, crear el mensaje, registrar los archivos. La reserva vacía se conserva
 * para recuperar el mismo intento hasta la purga de la 0576.
 */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { getPortalClientPrincipal } from "@/lib/portal/portal-queries";
import { isClaimType } from "@/lib/studio/reclamos/claims-types";
import { pedirEnvioPortal } from "@/lib/studio/chatwoot/portal";
import { notifyConversationInbound } from "@/lib/studio/conversation-inbound-notify";
import { readClientRequestId } from "@/lib/shared/client-request";
import {
  archivosDeMensajes,
  completarMensajeVacio,
  crearCaso,
  mensajeDelIntento,
  responderCaso,
} from "@/lib/portal/soporte-casos/base";
import { COPY } from "@/lib/portal/soporte-casos/copy";
import { depositoDeSupabase } from "@/lib/portal/soporte-casos/deposito";
import { avisoAlCrear, avisoAlResponder, codigoDeError } from "@/lib/portal/soporte-casos/errores";
import { soporteCasosEncendido } from "@/lib/portal/soporte-casos/interruptor";
import { esUuid, type Intento } from "@/lib/portal/soporte-casos/rutas";
import {
  emitirPermiso,
  intentoDelTexto,
  leerPedidos,
  prepararAdjuntos,
  quitarPendiente,
  registrarAdjuntos,
  type ArchivoFallido,
  type EnvioPrevio,
  type Permiso,
} from "@/lib/portal/soporte-casos/subida";

export type CasoNuevoState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  casoId?: string;
  codigo?: string;
  /** El caso ya existía: un reintento del mismo envío (SDD-0599). */
  replayed?: boolean;
  /** No pasaron la revisión: el caso NO se creó. */
  archivosRechazados?: ArchivoFallido[];
  /** El caso se creó, pero estos archivos no quedaron guardados. */
  archivosSinGuardar?: ArchivoFallido[];
};

export type RespuestaState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  replayed?: boolean;
  /** La respuesta reabrió un caso cerrado. */
  reabierto?: boolean;
  /** SC003: se cerró hace más de 7 días; se ofrece crear uno nuevo. */
  fueraDePlazo?: boolean;
  archivosRechazados?: ArchivoFallido[];
  archivosSinGuardar?: ArchivoFallido[];
};

async function contexto() {
  const sesion = await createClient();
  const principal = await getPortalClientPrincipal(sesion);
  if (!principal) return { fallo: COPY.errores.sesion } as const;
  const admin = createAdminClient();
  if (!(await soporteCasosEncendido(admin, principal.tenantId))) return { fallo: COPY.errores.apagado } as const;
  return { sesion, admin, principal, deposito: depositoDeSupabase(admin) } as const;
}

function anotar(codigo: string): void {
  console.warn(`[soporte-casos] ${codigo}`);
}

/** Lo que este intento ya dejó en la base, si es un reintento. */
async function envioPrevio(admin: ReturnType<typeof createAdminClient>, intento: Intento): Promise<EnvioPrevio | null | "incierto"> {
  const mensaje = await mensajeDelIntento(admin, intento);
  if (mensaje === "incierto") return "incierto";
  if (!mensaje) return null;
  const registrados = await archivosDeMensajes(admin, {
    tenantId: intento.tenantId, mensajeIds: [mensaje.mensajeId], activosDelPortal: true,
  });
  if (!registrados) return "incierto";
  return {
    destino: { tenantId: intento.tenantId, hiloId: mensaje.hiloId, mensajeId: mensaje.mensajeId },
    registrados,
  };
}

/** Permiso para subir un archivo directo al depósito. La ruta la decide el servidor. */
export async function pedirPermisoDeSubidaAction(pedido: {
  intento: string;
  tipo: string;
  peso: number;
}): Promise<Permiso> {
  if (!esUuid(pedido?.intento) || typeof pedido.tipo !== "string" || typeof pedido.peso !== "number") {
    return { ok: false, motivo: "permiso" };
  }
  const ctx = await contexto();
  if ("fallo" in ctx) return { ok: false, motivo: "permiso" };
  return emitirPermiso(
    ctx.deposito,
    { tenantId: ctx.principal.tenantId, clienteId: ctx.principal.client.id, intento: pedido.intento },
    { tipo: pedido.tipo, peso: pedido.peso },
  );
}

/** El cliente quitó un archivo antes de enviar. */
export async function quitarArchivoAction(pedido: { intento: string; archivoId: string }): Promise<void> {
  if (!esUuid(pedido?.intento) || !esUuid(pedido.archivoId)) return;
  const ctx = await contexto();
  if ("fallo" in ctx) return;
  await quitarPendiente(
    ctx.deposito,
    { tenantId: ctx.principal.tenantId, clienteId: ctx.principal.client.id, intento: pedido.intento },
    pedido.archivoId,
  );
}

export async function crearCasoAction(_prev: CasoNuevoState, formData: FormData): Promise<CasoNuevoState> {
  const ctx = await contexto();
  if ("fallo" in ctx) return { error: ctx.fallo };
  const { sesion, admin, principal, deposito } = ctx;

  const titulo = String(formData.get("title") ?? "").trim().replace(/\s+/g, " ");
  const tipo = String(formData.get("claim_type") ?? "").trim();
  const descripcion = String(formData.get("description") ?? "").trim();
  const envio = String(formData.get("shipment_id") ?? "").trim();

  const fieldErrors: Record<string, string> = {};
  if (!isClaimType(tipo)) fieldErrors.claim_type = COPY.camposInvalidos.tipo;
  if (titulo.length < 3) fieldErrors.title = COPY.camposInvalidos.tituloCorto;
  else if (titulo.length > 120) fieldErrors.title = COPY.camposInvalidos.tituloLargo;
  if (!descripcion) fieldErrors.description = COPY.camposInvalidos.descripcionVacia;
  else if (descripcion.length > 2000) fieldErrors.description = COPY.camposInvalidos.descripcionLarga;
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const intentoId = readClientRequestId(formData);
  if (!intentoId) return { error: COPY.errores.sinIntento };
  const intento: Intento = { tenantId: principal.tenantId, clienteId: principal.client.id, intento: intentoId };

  const previo = await envioPrevio(admin, intento);
  if (previo === "incierto") return { error: COPY.nuevo.noSeConfirmo };
  const preparacion = await prepararAdjuntos(
    deposito,
    intento,
    leerPedidos(formData.get("adjuntos")),
    previo,
  );
  if (!preparacion.ok) {
    if (preparacion.fallidos.length === 0) return { error: COPY.nuevo.noSeConfirmo };
    return { error: COPY.archivos.noEntraron, archivosRechazados: preparacion.fallidos };
  }

  const { caso, error } = await crearCaso(sesion, {
    titulo,
    tipo,
    descripcion,
    envioId: esUuid(envio) ? envio : null,
    intento: intentoId,
  });
  if (!caso) {
    const codigo = codigoDeError(error);
    anotar(`crear:${codigo}`);
    return avisoAlCrear(codigo);
  }

  const registro = await registrarAdjuntos(
    deposito,
    admin,
    { tenantId: principal.tenantId, hiloId: caso.hiloId, mensajeId: caso.mensajeId },
    preparacion.listos,
  );
  if (!registro.incierto) {
    for (const fallido of registro.fallidos) await quitarPendiente(deposito, intento, fallido.id);
  }

  // El aviso al equipo y el envío a Chatwoot salen DESPUÉS de registrar los archivos, y
  // nunca rompen el caso (E10-D24). Un reintento no avisa otra vez.
  if (!caso.repetido) {
    await notifyConversationInbound(admin, { conversationId: caso.hiloId, body: `${caso.codigo} · ${titulo}` });
  }
  try {
    pedirEnvioPortal(caso.hiloId);
  } catch {
    // Lo manda el cron.
  }

  revalidatePath("/portal/soporte");
  if (registro.incierto) return { error: COPY.nuevo.noSeConfirmo };
  return {
    ok: true,
    casoId: caso.casoId,
    codigo: caso.codigo,
    ...(caso.repetido ? { replayed: true } : {}),
    ...(registro.fallidos.length > 0 ? { archivosSinGuardar: registro.fallidos } : {}),
  };
}

export async function responderCasoAction(_prev: RespuestaState, formData: FormData): Promise<RespuestaState> {
  const ctx = await contexto();
  if ("fallo" in ctx) return { error: ctx.fallo };
  const { sesion, admin, principal, deposito } = ctx;

  const casoId = String(formData.get("claim_id") ?? "");
  if (!esUuid(casoId)) return { error: COPY.errores.noEncontrado };
  const cuerpo = String(formData.get("body") ?? "").trim();
  const pedidos = leerPedidos(formData.get("adjuntos"));
  if (!cuerpo && pedidos.length === 0) return { fieldErrors: { body: COPY.camposInvalidos.mensajeVacio } };
  if (cuerpo.length > 4000) return { fieldErrors: { body: COPY.camposInvalidos.mensajeLargo } };

  const intentoId = readClientRequestId(formData);
  if (!intentoId) return { error: COPY.errores.sinIntento };
  const intento: Intento = { tenantId: principal.tenantId, clienteId: principal.client.id, intento: intentoId };

  const previo = await envioPrevio(admin, intento);
  if (previo === "incierto") return { error: COPY.detalle.noSeConfirmo };
  const preparacion = await prepararAdjuntos(deposito, intento, pedidos, previo);
  if (!preparacion.ok) {
    if (preparacion.fallidos.length === 0) return { error: COPY.detalle.noSeConfirmo };
    return { error: COPY.archivos.noEntraron, archivosRechazados: preparacion.fallidos };
  }
  const yaRegistrados = previo?.registrados.length ?? 0;

  const { respuesta, error } = await responderCaso(sesion, {
    casoId,
    cuerpo,
    intento: intentoId,
    conArchivos: preparacion.listos.length + yaRegistrados > 0,
  });
  if (!respuesta) {
    const codigo = codigoDeError(error);
    anotar(`responder:${codigo}`);
    return { ...avisoAlResponder(codigo), ...(codigo === "fuera_de_plazo" ? { fueraDePlazo: true } : {}) };
  }

  const destino = { tenantId: principal.tenantId, hiloId: respuesta.hiloId, mensajeId: respuesta.mensajeId };
  // Una lectura fallida no demuestra que el mensaje esté vacío. Comprobar la identidad
  // devuelta por la RPC antes de mover archivos o considerar un segundo mensaje de texto.
  let guardado = cuerpo;
  if (respuesta.repetido) {
    const mensaje = await mensajeDelIntento(admin, intento);
    if (!mensaje || mensaje === "incierto" || mensaje.mensajeId !== destino.mensajeId || mensaje.hiloId !== destino.hiloId) {
      return { error: COPY.detalle.noSeConfirmo };
    }
    guardado = mensaje.cuerpo;
  }

  const registro = await registrarAdjuntos(deposito, admin, destino, preparacion.listos);
  if (registro.incierto) return { error: COPY.detalle.noSeConfirmo };
  for (const fallido of registro.fallidos) await quitarPendiente(deposito, intento, fallido.id);

  const archivosDelMensaje = yaRegistrados + registro.registrados;
  let textoNuevo = respuesta.repetido && cuerpo !== "" && cuerpo !== guardado;

  // Un mensaje guardado sin texto termina de armarse con el texto del reintento: así deja de
  // estar vacío y los reintentos siguientes lo encuentran completo («ya estaba»).
  if (textoNuevo && guardado === "") {
    // Si se pierde la respuesta al completar, otro envío duplicaría el texto ya guardado.
    const confirmado = await completarMensajeVacio(admin, { ...destino, cuerpo }).catch(() => false);
    if (!confirmado) return { error: COPY.detalle.noSeConfirmo };
    textoNuevo = false;
  } else if (guardado === "" && archivosDelMensaje === 0 && !textoNuevo) {
    // Un conteo local en cero no permite borrar el mensaje. La FK eliminaría también los
    // adjuntos que haya confirmado otro envío del mismo intento.
    revalidatePath(`/portal/soporte/caso/${casoId}`);
    return { error: COPY.archivos.noSeGuardaron, archivosRechazados: registro.fallidos };
  }
  const completado = respuesta.repetido && guardado === "" && cuerpo !== "" && !textoNuevo;

  // Si lo guardado ya tenía OTRO texto, el nuevo no se pierde: va como su propio mensaje, con un
  // intento que sale del original y del texto (otro reintento con el mismo texto no lo duplica).
  let conTexto = respuesta;
  if (textoNuevo) {
    const otro = await responderCaso(sesion, {
      casoId,
      cuerpo,
      intento: intentoDelTexto(intentoId, cuerpo),
      conArchivos: false,
    });
    if (!otro.respuesta) {
      const codigo = codigoDeError(otro.error);
      anotar(`responder_texto:${codigo}`);
      revalidatePath(`/portal/soporte/caso/${casoId}`);
      return { ...avisoAlResponder(codigo), ...(codigo === "fuera_de_plazo" ? { fueraDePlazo: true } : {}) };
    }
    conTexto = otro.respuesta;
  }

  const archivoNuevo = registro.registrados > 0 && !registro.soloRecuperados;
  const huboAlgoNuevo = !respuesta.repetido || completado || archivoNuevo || (textoNuevo && !conTexto.repetido);
  if (huboAlgoNuevo) {
    await notifyConversationInbound(admin, { conversationId: respuesta.hiloId, body: cuerpo || "Archivos adjuntos" });
  }
  try {
    pedirEnvioPortal(respuesta.hiloId);
  } catch {
    // Lo manda el cron.
  }

  revalidatePath("/portal/soporte");
  revalidatePath(`/portal/soporte/caso/${casoId}`);
  return {
    ok: true,
    ...(huboAlgoNuevo ? {} : { replayed: true }),
    ...(respuesta.reabierto || (textoNuevo && conTexto.reabierto) ? { reabierto: true } : {}),
    ...(registro.fallidos.length > 0 ? { archivosSinGuardar: registro.fallidos } : {}),
  };
}
