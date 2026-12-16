"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { fmtDocEnDolares } from "@/lib/shared/montos-en-dolares";
import {
  CAMBIO_COBRO_MANUAL, idsDeCobrosGuardados, sesionDeCobro,
  type ClaveCobro, type DatosCobro, type EstadoPosteoCobro, type FacturaCobro,
  type IdentidadCobro, type IntentoCobro, type ModuloCobro,
} from "./cobro-manual-sesion";

type SaldoCobro = { factura: FacturaCobro; saldo: number; moneda: string; tasa: number | null };

export type AccionesCobroManual = {
  modulo: ModuloCobro;
  identidad: () => Promise<IdentidadCobro | null>;
  enviar: (identidad: IdentidadCobro, intento: IntentoCobro) => Promise<unknown>;
  consultar: (identidad: IdentidadCobro, clave: ClaveCobro, factura: FacturaCobro) => Promise<unknown>;
  saldo: (identidad: IdentidadCobro, invoiceId: string) => Promise<SaldoCobro | null>;
  recuperarAsiento: (identidad: IdentidadCobro, reciboId: string) => Promise<EstadoPosteoCobro>;
};

type Sesion = ReturnType<typeof sesionDeCobro>;
const sinEstado = () => null;
const sinSuscripcion = () => () => {};

export function useCobroManual(factura: FacturaCobro, acciones: AccionesCobroManual, habilitado = true) {
  const { id, codigo } = factura;
  const [contexto, setContexto] = useState<{ id: string; codigo: string; identidad: IdentidadCobro | null; sesion: Sesion | null } | null>(null);
  useEffect(() => {
    if (!habilitado) return;
    let vigente = true;
    const bloquear = () => {
      if (vigente) setContexto({ id, codigo, identidad: null, sesion: null });
    };
    void acciones.identidad().then((identidad) => {
      if (!vigente) return;
      if (!identidad) return bloquear();
      const sesion = sesionDeCobro({ ...identidad, factura: { id, codigo } }, window.sessionStorage);
      setContexto({ id, codigo, identidad, sesion });
    }).catch(bloquear);
    return () => { vigente = false; };
  }, [acciones, id, codigo, habilitado]);

  const actual = habilitado && contexto?.id === id && contexto.codigo === codigo ? contexto : null;
  const sesion = actual?.sesion;
  const estado = useSyncExternalStore(sesion?.suscribir ?? sinSuscripcion, sesion?.estado ?? sinEstado, sinEstado);
  const identidad = actual?.identidad;
  const leerSaldo = useCallback(() => identidad ? acciones.saldo(identidad, id) : Promise.resolve(null), [acciones, identidad, id]);
  const transporte = {
    enviar: (_modulo: ModuloCobro, intento: IntentoCobro) => identidad ? acciones.enviar(identidad, intento) : Promise.resolve(null),
    consultar: (_modulo: ModuloCobro, clave: ClaveCobro, factura: FacturaCobro) =>
      identidad ? acciones.consultar(identidad, clave, factura) : Promise.resolve(null),
  };
  return {
    estado,
    noDisponible: actual !== null && !sesion,
    async confirmar(datos: DatosCobro) {
      await sesion?.confirmar(acciones.modulo, datos, transporte);
      return sesion?.estado();
    },
    consultar: () => sesion?.consultar(acciones.modulo, transporte),
    reenviar: () => sesion?.reenviar(acciones.modulo, transporte),
    recuperarAsiento: () => identidad && sesion
      ? sesion.recuperarAsiento((reciboId) => acciones.recuperarAsiento(identidad, reciboId))
      : undefined,
    nuevo: () => sesion?.nuevo(),
    leerSaldo,
    factura,
    modulo: acciones.modulo,
  };
}

type Control = ReturnType<typeof useCobroManual>;

export function CobroManualRecovery({ control, permiteNuevo = false, permiteReenvio = true }: {
  control: Control;
  permiteNuevo?: boolean;
  permiteReenvio?: boolean;
}) {
  const { estado } = control;
  if (control.noDisponible) return <Aviso tono="atencion" compacto>No se pudo abrir el control de cobro. Vuelve a abrir la factura.</Aviso>;
  if (!estado) return null;
  if (estado.fase === "nueva") return estado.mensaje ? <Aviso tono="error" compacto>{estado.mensaje}</Aviso> : null;
  if (estado.fase === "en-curso") return <p role="status">Verificando el cobro…</p>;
  if (estado.fase === "incierta") {
    return (
      <div>
        <Aviso tono="atencion" compacto>
          Operación incierta. Consulta el recibo antes de registrar otro pago. Si aún no aparece, verifica el historial y contacta a Contabilidad con el código {control.factura.codigo}.
        </Aviso>
        {estado.admiteConsulta && (
          <button type="button" className="studio-btn studio-btn-secondary studio-btn-sm" onClick={() => void control.consultar()}>
            Consultar recibo
          </button>
        )}
        {permiteReenvio && estado.admiteReenvio && (
          <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={() => void control.reenviar()}>
            Reenviar el mismo intento
          </button>
        )}
      </div>
    );
  }
  return <ConstanciaVisible control={control} estado={estado} permiteNuevo={permiteNuevo} />;
}

const MENSAJES_POSTEO: Readonly<Record<EstadoPosteoCobro, string>> = {
  asentado: "Asiento registrado.",
  pendiente: "Asiento por verificar.",
  periodo_cerrado: "Asiento pendiente por cierre contable.",
  pendiente_configuracion: "Asiento pendiente. Falta configurar el cierre contable.",
  requiere_revision: "Contabilidad debe revisar el asiento.",
  recibo_no_activo: "Consulta el recibo para verificar su estado.",
  sin_permiso: "Tu rol no puede recuperar el asiento desde este módulo.",
};

function ConstanciaVisible({ control, estado, permiteNuevo }: {
  control: Control;
  estado: Extract<Control["estado"], { fase: "constancia" }>;
  permiteNuevo: boolean;
}) {
  const [saldo, setSaldo] = useState<SaldoCobro | null>(null);
  // La identidad y las acciones ya están resueltas cuando hay constancia.
  const { leerSaldo } = control;
  useEffect(() => {
    let vigente = true;
    void leerSaldo().then((s) => {
      if (vigente && s?.factura.id === control.factura.id && s.factura.codigo === control.factura.codigo) setSaldo(s);
    }).catch(() => {});
    return () => { vigente = false; };
  }, [leerSaldo, control.factura.id, control.factura.codigo]);
  const { recibo } = estado;
  const mensajePosteo = estado.posteando ? "Verificando el asiento…" : estado.posteo && MENSAJES_POSTEO[estado.posteo];
  return (
    <div>
      <Aviso tono={recibo.estado === "voided" ? "atencion" : "info"} compacto>
        {recibo.estado === "voided" ? "Recibo revertido" : estado.recuperada ? "Constancia recuperada" : "Cobro registrado"} ·{" "}
        {control.modulo === "collections"
          ? <Link href={`/studio/cobranzas/recibo/${encodeURIComponent(recibo.codigo)}`}>{recibo.codigo}</Link>
          : recibo.codigo}
        {" · Saldo vigente "}{saldo ? fmtDocEnDolares(saldo.saldo, { currency: saldo.moneda, fx_rate: saldo.tasa }) : "por verificar"}
      </Aviso>
      {recibo.estado === "active" && mensajePosteo && <p role="status">{mensajePosteo}</p>}
      <button type="button" className="studio-btn studio-btn-secondary studio-btn-sm"
        onClick={() => void control.consultar()} disabled={estado.posteando}>
        Consultar recibo
      </button>
      {recibo.estado === "active" && estado.posteo !== "asentado" && estado.posteo !== "sin_permiso" && (
        <button type="button" className="studio-btn studio-btn-secondary studio-btn-sm"
          onClick={() => void control.recuperarAsiento()} disabled={estado.posteando}>
          Recuperar asiento
        </button>
      )}
      {permiteNuevo && saldo && saldo.saldo > 0 && (
        <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm"
          onClick={control.nuevo} disabled={estado.posteando}>
          Registrar otro pago
        </button>
      )}
    </div>
  );
}

/** La cola de Cobranzas omite las facturas saldadas. Su constancia sigue accesible aquí. */
export function ConstanciasFueraDeLaCola({ acciones, visibles }: { acciones: AccionesCobroManual; visibles: string[] }) {
  const [guardadas, setGuardadas] = useState<{ identidad: IdentidadCobro; ids: string[] } | null>(null);
  useEffect(() => {
    let vigente = true;
    let identidad: IdentidadCobro | null = null;
    function cargar() {
      if (vigente && identidad) setGuardadas({ identidad, ids: idsDeCobrosGuardados(identidad, window.sessionStorage) });
    }
    void acciones.identidad().then((sesion) => { identidad = sesion; cargar(); }).catch(() => {});
    window.addEventListener(CAMBIO_COBRO_MANUAL, cargar);
    return () => { vigente = false; window.removeEventListener(CAMBIO_COBRO_MANUAL, cargar); };
  }, [acciones]);
  if (!guardadas) return null;
  return guardadas.ids.filter((id) => !visibles.includes(id)).map((id) => (
    <ConstanciaFueraDeLaCola key={id} id={id} identidad={guardadas.identidad} acciones={acciones} />
  ));
}

function ConstanciaFueraDeLaCola({ id, identidad, acciones }: { id: string; identidad: IdentidadCobro; acciones: AccionesCobroManual }) {
  const [factura, setFactura] = useState<FacturaCobro | null>(null);
  useEffect(() => {
    let vigente = true;
    void acciones.saldo(identidad, id).then((r) => { if (vigente && r?.factura.id === id) setFactura(r.factura); }).catch(() => {});
    return () => { vigente = false; };
  }, [id, identidad, acciones]);
  return factura ? <ConstanciaFueraPanel factura={factura} acciones={acciones} /> : null;
}

function ConstanciaFueraPanel({ factura, acciones }: { factura: FacturaCobro; acciones: AccionesCobroManual }) {
  const control = useCobroManual(factura, acciones);
  return <CobroManualRecovery control={control} permiteReenvio={false} />;
}
