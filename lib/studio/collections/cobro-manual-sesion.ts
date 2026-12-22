import { esCodigoReciboValido } from "@/lib/shared/codigo-documento";

export type ModuloCobro = "collections" | "invoices";
export type FacturaCobro = Readonly<{ id: string; codigo: string }>;
export type IdentidadCobro = Readonly<{ actor: string; tenant: string }>;
export type AmbitoCobro = IdentidadCobro & Readonly<{ factura: FacturaCobro }>;

export type DatosCobro = Readonly<{
  monto: string;
  unidad: "USD" | "original";
  cuenta: string;
  fecha: string;
  metodo: string;
  referencia: string | null;
  notas: string | null;
  pagador: "cliente" | "tercero";
  nombre: string | null;
  relacion: string | null;
  licitud: boolean;
}>;

export type ClaveCobro = Readonly<{ version: 1; id: string }>;
export type IntentoCobro = Readonly<{ clave: ClaveCobro; factura: FacturaCobro; datos: DatosCobro }>;
export type ConstanciaCobro = Readonly<{ id: string; codigo: string; estado: "active" | "voided" }>;

const ESTADOS_POSTEO = [
  "asentado", "pendiente", "periodo_cerrado", "pendiente_configuracion",
  "requiere_revision", "recibo_no_activo", "sin_permiso",
] as const;
export type EstadoPosteoCobro = typeof ESTADOS_POSTEO[number];

export type EstadoCobro =
  | { fase: "nueva"; mensaje?: string }
  | { fase: "en-curso" }
  | { fase: "incierta"; admiteReenvio: boolean; admiteConsulta: boolean }
  | { fase: "constancia"; recibo: ConstanciaCobro; recuperada: boolean; posteo?: EstadoPosteoCobro; posteando?: boolean };

export interface TransporteCobro {
  enviar(modulo: ModuloCobro, intento: IntentoCobro): Promise<unknown>;
  consultar(modulo: ModuloCobro, clave: ClaveCobro, factura: FacturaCobro): Promise<unknown>;
}

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const uuidCobroValido = (valor: unknown): valor is string => typeof valor === "string" && UUID.test(valor);

function registro(valor: unknown): Record<string, unknown> | null {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor)
    ? valor as Record<string, unknown> : null;
}

function leerClave(valor: string): ClaveCobro | null {
  const fila = registro(JSON.parse(valor));
  if (fila?.version !== 1 || typeof fila.id !== "string" || !UUID.test(fila.id)) return null;
  return Object.freeze({ version: 1, id: fila.id });
}

export function comprobarConstancia(valor: unknown, clave: ClaveCobro, factura: FacturaCobro, anterior: ConstanciaCobro | null = null) {
  const fila = registro(valor);
  if (fila?.request_id !== clave.id || fila.invoice_id !== factura.id || fila.invoice_code !== factura.codigo
      || typeof fila.receipt_id !== "string" || !UUID.test(fila.receipt_id)
      || !esCodigoReciboValido(fila.receipt_code)
      || (fila.receipt_state !== "active" && fila.receipt_state !== "voided")) return null;
  if (anterior && (fila.receipt_id !== anterior.id || fila.receipt_code !== anterior.codigo
      || (anterior.estado === "voided" && fila.receipt_state === "active"))) return null;
  return Object.freeze({ id: fila.receipt_id, codigo: fila.receipt_code, estado: fila.receipt_state });
}

const prefijo = ({ actor, tenant }: IdentidadCobro) => `cobro-manual:${tenant}:${actor}:`;

export function idsDeCobrosGuardados(identidad: IdentidadCobro, storage: Storage): string[] {
  const inicio = prefijo(identidad);
  const ids: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const llave = storage.key(i);
    if (llave?.startsWith(inicio)) {
      const id = llave.slice(inicio.length);
      if (uuidCobroValido(id)) ids.push(id);
    }
  }
  return ids;
}

/** Una sola sesión por actor, tenant y factura mientras vive la pestaña. */
const sesiones = new Map<string, ReturnType<typeof crearSesionCobro>>();
export const CAMBIO_COBRO_MANUAL = "dtd-cobro-manual";

export function sesionDeCobro(ambito: AmbitoCobro, storage: Storage) {
  const llave = prefijo(ambito) + ambito.factura.id;
  const anterior = sesiones.get(llave);
  if (anterior) return anterior;
  const nueva = crearSesionCobro(ambito, storage);
  nueva.suscribir(() => window.dispatchEvent(new Event(CAMBIO_COBRO_MANUAL)));
  sesiones.set(llave, nueva);
  return nueva;
}

export function crearSesionCobro(ambito: AmbitoCobro, storage: Pick<Storage, "getItem" | "setItem" | "removeItem">) {
  const factura = Object.freeze({ ...ambito.factura });
  const llave = prefijo(ambito) + factura.id;
  let clave: ClaveCobro | null = null;
  let intento: IntentoCobro | null = null;
  let anterior: ConstanciaCobro | null = null;
  let estado: EstadoCobro = { fase: "nueva" };
  const cambios = new Set<() => void>();

  const incierta = (): EstadoCobro => ({ fase: "incierta", admiteReenvio: intento !== null, admiteConsulta: clave !== null });
  function actualizar(siguiente: EstadoCobro) {
    estado = siguiente;
    cambios.forEach((aviso) => aviso());
  }

  try {
    const guardado = storage.getItem(llave);
    if (guardado !== null) {
      clave = leerClave(guardado);
      estado = incierta();
    }
  } catch {
    // Si no podemos saber si hay una operación previa, cerramos el envío.
    estado = incierta();
  }

  function limpiar() {
    storage.removeItem(llave);
    clave = null;
    intento = null;
    anterior = null;
  }

  async function resolver(operacion: () => Promise<unknown>, recuperada: boolean) {
    const esperada = clave;
    if (!esperada || estado.fase === "en-curso" || (estado.fase === "constancia" && estado.posteando)) return;
    const posteoAnterior = estado.fase === "constancia" ? estado.posteo : undefined;
    actualizar({ fase: "en-curso" });
    try {
      const respuesta = await operacion();
      const recibo = comprobarConstancia(respuesta, esperada, factura, anterior);
      if (recibo) {
        anterior = recibo;
        intento = null; // El recibo ya tiene constancia. Se libera el contenido del pagador.
        const fila = registro(respuesta);
        const posteo = ESTADOS_POSTEO.find((opcion) => opcion === fila?.posteo) ?? posteoAnterior;
        actualizar({
          fase: "constancia", recibo, recuperada: recuperada || fila?.replayed === true,
          ...(recibo.estado === "active" && posteo ? { posteo } : {}),
        });
        return;
      }
      const rechazo = registro(respuesta);
      // Solo el primer envío puede descartar una clave por rechazo confirmado.
      // Tras cualquier incertidumbre, incluso un rechazo en el reenvío exige constancia.
      if (!recuperada && rechazo?.resultado === "rechazo" && typeof rechazo.mensaje === "string") {
        limpiar();
        actualizar({ fase: "nueva", mensaje: rechazo.mensaje });
        return;
      }
      actualizar(incierta());
    } catch {
      actualizar(incierta());
    }
  }

  return {
    estado: () => estado,
    suscribir(aviso: () => void) {
      cambios.add(aviso);
      return () => { cambios.delete(aviso); };
    },
    async confirmar(modulo: ModuloCobro, datos: DatosCobro, transporte: TransporteCobro) {
      if (estado.fase !== "nueva") return;
      let nueva: ClaveCobro;
      try {
        nueva = Object.freeze({ version: 1, id: crypto.randomUUID() });
        // Nunca se guarda el objeto IntentoCobro ni el cuerpo del cobro.
        storage.setItem(llave, JSON.stringify(nueva));
      } catch {
        actualizar({ fase: "nueva", mensaje: "No se pudo guardar la clave del cobro. El cobro sigue sin enviarse." });
        return;
      }
      clave = nueva;
      const capturado = Object.freeze({ clave: nueva, factura, datos: Object.freeze({ ...datos }) });
      intento = capturado;
      await resolver(() => transporte.enviar(modulo, capturado), false);
    },
    async reenviar(modulo: ModuloCobro, transporte: TransporteCobro) {
      const capturado = intento;
      if (estado.fase !== "incierta" || !capturado) return;
      await resolver(() => transporte.enviar(modulo, capturado), true);
    },
    async consultar(modulo: ModuloCobro, transporte: TransporteCobro) {
      const guardada = clave;
      if ((estado.fase !== "incierta" && estado.fase !== "constancia") || !guardada) return;
      await resolver(() => transporte.consultar(modulo, guardada, factura), true);
    },
    async recuperarAsiento(recuperar: (id: string) => Promise<EstadoPosteoCobro>) {
      if (estado.fase !== "constancia" || estado.recibo.estado !== "active" || estado.posteando) return;
      const actual = estado;
      actualizar({ ...actual, posteando: true });
      let posteo: EstadoPosteoCobro = "pendiente";
      try {
        posteo = await recuperar(actual.recibo.id);
      } catch {
        // El saldo y la constancia se conservan aunque el asiento siga por verificar.
      }
      actualizar({ ...actual, posteo, posteando: false });
    },
    nuevo() {
      if (estado.fase !== "constancia" || estado.posteando) return;
      try {
        limpiar();
      } catch {
        return;
      }
      actualizar({ fase: "nueva" });
    },
  };
}
