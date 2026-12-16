/**
 * SDD-0719 · Lo que responde la base (0574), dicho al cliente.
 *
 * El `code` que entrega PostgREST es el SQLSTATE y el `message` es la clave estable:
 *
 *   SC001 SOPORTE_CASOS_APAGADO        el interruptor está apagado
 *   SC002 SOPORTE_POR_CASOS            el chat viejo ya no recibe mensajes
 *   SC003 CASO_CERRADO_FUERA_DE_PLAZO  se cerró hace más de 7 días
 *   SC004 CASO_NO_ENCONTRADO           no existe o no es de este cliente
 *   22023 CASO_*                       validación
 *   42501                              la sesión no es un cliente del portal
 *
 * PURO. El texto de la base (`detail`) nunca se muestra tal cual.
 */
import { COPY } from "./copy";

export type ErrorDeBase = { code?: string | null; message?: string | null } | null | undefined;

export type CodigoCaso =
  | "apagado"
  | "por_casos"
  | "fuera_de_plazo"
  | "no_encontrado"
  | "sesion"
  | "sin_intento"
  | "titulo"
  | "tipo"
  | "descripcion"
  | "mensaje_vacio"
  | "mensaje_largo"
  | "otro";

const POR_CLAVE: Readonly<Record<string, CodigoCaso>> = {
  CASO_SIN_INTENTO: "sin_intento",
  CASO_TITULO_INVALIDO: "titulo",
  CASO_TIPO_INVALIDO: "tipo",
  CASO_DESCRIPCION_INVALIDA: "descripcion",
  CASO_MENSAJE_VACIO: "mensaje_vacio",
  CASO_MENSAJE_LARGO: "mensaje_largo",
};

/** El código estable de un error de las funciones de casos. Solo esto va a los logs. */
export function codigoDeError(error: ErrorDeBase): CodigoCaso {
  switch (error?.code) {
    case "SC001":
      return "apagado";
    case "SC002":
      return "por_casos";
    case "SC003":
      return "fuera_de_plazo";
    case "SC004":
      return "no_encontrado";
    case "42501":
      return "sesion";
    case "22023":
      return POR_CLAVE[(error.message ?? "").trim()] ?? "otro";
    default:
      return "otro";
  }
}

export type ErrorParaElCliente = {
  /** Aviso del formulario. */
  error?: string;
  /** Aviso bajo un campo. */
  fieldErrors?: Record<string, string>;
};

/** El aviso para quien crea un caso. */
export function avisoAlCrear(codigo: CodigoCaso): ErrorParaElCliente {
  switch (codigo) {
    case "apagado":
      return { error: COPY.errores.apagado };
    case "sesion":
      return { error: COPY.errores.sesion };
    case "sin_intento":
      return { error: COPY.errores.sinIntento };
    case "titulo":
      return { fieldErrors: { title: COPY.camposInvalidos.tituloCorto } };
    case "tipo":
      return { fieldErrors: { claim_type: COPY.camposInvalidos.tipo } };
    case "descripcion":
      return { fieldErrors: { description: COPY.camposInvalidos.descripcionVacia } };
    default:
      return { error: COPY.errores.generico };
  }
}

/** El aviso para quien responde en un caso. */
export function avisoAlResponder(codigo: CodigoCaso): ErrorParaElCliente {
  switch (codigo) {
    case "apagado":
      return { error: COPY.errores.apagado };
    case "fuera_de_plazo":
      return { error: COPY.errores.fueraDePlazo };
    case "no_encontrado":
      return { error: COPY.errores.noEncontrado };
    case "sesion":
      return { error: COPY.errores.sesion };
    case "sin_intento":
      return { error: COPY.errores.sinIntento };
    case "mensaje_vacio":
      return { fieldErrors: { body: COPY.camposInvalidos.mensajeVacio } };
    case "mensaje_largo":
      return { fieldErrors: { body: COPY.camposInvalidos.mensajeLargo } };
    default:
      return { error: COPY.errores.genericoRespuesta };
  }
}

/** ¿El chat viejo rechazó el mensaje porque Soporte ya funciona por casos? */
export function esSoportePorCasos(error: ErrorDeBase): boolean {
  return error?.code === "SC002";
}
