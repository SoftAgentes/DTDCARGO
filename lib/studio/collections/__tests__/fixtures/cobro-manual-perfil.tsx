import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  crearSesionCobro, type AmbitoCobro, type ModuloCobro, type TransporteCobro,
} from "../../cobro-manual-sesion";

const rutas = { collections: "cobranzas", invoices: "facturacion" } as const;

async function solicitar(modulo: ModuloCobro, accion: string, datos: object): Promise<unknown> {
  const respuesta = await fetch(`/laboratorio/${rutas[modulo]}/${accion}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    cache: "no-store", body: JSON.stringify(datos),
  });
  if (!respuesta.ok) throw new Error("Respuesta sin confirmar");
  return respuesta.json();
}

const transporte: TransporteCobro = {
  enviar: (modulo, intento) => solicitar(modulo, "cobrar", intento),
  consultar: (modulo, clave, factura) => solicitar(modulo, "constancia", { clave, factura }),
};

function moduloDeUrl(): ModuloCobro {
  return new URLSearchParams(location.search).get("modulo") === "facturacion" ? "invoices" : "collections";
}

export function PerfilCobro({ ambito, cuenta }: { ambito: AmbitoCobro; cuenta: string }) {
  const [modulo, cambiarModulo] = useState(moduloDeUrl);
  const [sesion] = useState(() => crearSesionCobro(ambito, window.sessionStorage));
  const estado = useSyncExternalStore(sesion.suscribir, sesion.estado);
  const [lectura, cambiarLectura] = useState<{ modulo: ModuloCobro; estado: typeof estado; saldo: string } | null>(null);
  const [tercero, cambiarTercero] = useState(false);

  useEffect(() => {
    const volver = () => cambiarModulo(moduloDeUrl());
    window.addEventListener("popstate", volver);
    return () => window.removeEventListener("popstate", volver);
  }, []);

  useEffect(() => {
    const actual = sesion.estado();
    if (actual.fase === "incierta" && actual.admiteConsulta && !actual.admiteReenvio) {
      void sesion.consultar(modulo, transporte);
    }
  }, [modulo, sesion]);

  useEffect(() => {
    let vigente = true;
    void solicitar(modulo, "saldo", { factura: ambito.factura }).then((valor) => {
      const datos = valor as { invoice_id?: string; invoice_code?: string; saldo?: string } | null;
      if (vigente && datos?.invoice_id === ambito.factura.id && datos.invoice_code === ambito.factura.codigo
          && typeof datos.saldo === "string" && /^\d+(?:\.\d{2})?$/.test(datos.saldo)) {
        cambiarLectura({ modulo, estado, saldo: datos.saldo });
      }
    }).catch(() => {});
    return () => { vigente = false; };
  }, [modulo, ambito.factura, estado]);

  function navegar(siguiente: ModuloCobro) {
    history.pushState(null, "", `?modulo=${rutas[siguiente]}`);
    cambiarModulo(siguiente);
  }

  function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    void sesion.confirmar(modulo, {
      monto: String(form.get("monto")), unidad: "USD", cuenta, fecha: String(form.get("fecha")),
      metodo: "transferencia", referencia: String(form.get("referencia") ?? "").trim() || null,
      notas: String(form.get("notas") ?? "").trim() || null, pagador: tercero ? "tercero" : "cliente",
      nombre: tercero ? String(form.get("nombre")).trim() : null,
      relacion: tercero ? "socio" : null, licitud: tercero && form.has("licitud"),
    }, transporte);
  }

  return <main>
    <nav aria-label="Entradas de cobro">
      <button type="button" aria-pressed={modulo === "collections"} onClick={() => navegar("collections")}>Cobranzas</button>
      <button type="button" aria-pressed={modulo === "invoices"} onClick={() => navegar("invoices")}>Facturación</button>
    </nav>
    <h1>{modulo === "collections" ? "Cobranzas" : "Facturación"} · {ambito.factura.codigo}</h1>
    <output aria-label="Saldo actual">{lectura?.modulo === modulo && lectura.estado === estado ? lectura.saldo : "Por verificar"}</output>
    {estado.fase === "nueva" && <form onSubmit={confirmar}>
      <h2>Nueva operación</h2>
      {estado.mensaje && <p role="alert">{estado.mensaje}</p>}
      <label>Monto en USD <input name="monto" type="number" min="0.01" step="0.01" required /></label>
      <label>Fecha de cobro <input name="fecha" type="date" defaultValue="2026-06-01" required /></label>
      <label>Referencia <input name="referencia" /></label>
      <label>Notas <input name="notas" /></label>
      {modulo === "collections" && <label>
        <input type="checkbox" checked={tercero} onChange={(evento) => cambiarTercero(evento.target.checked)} /> Pago de tercero
      </label>}
      {tercero && <>
        <label>Nombre del pagador <input name="nombre" required /></label>
        <label><input type="checkbox" name="licitud" required /> Declaración de licitud</label>
      </>}
      <button type="submit">Confirmar cobro</button>
    </form>}
    {estado.fase === "en-curso" && <p role="status">Verificando el intento…</p>}
    {estado.fase === "incierta" && <section>
      <p role="status">Operación incierta</p>
      {estado.admiteConsulta && <button type="button" onClick={() => void sesion.consultar(modulo, transporte)}>Consultar constancia</button>}
      {estado.admiteReenvio && <button type="button" onClick={() => void sesion.reenviar(modulo, transporte)}>Reintentar mismo cobro</button>}
    </section>}
    {estado.fase === "constancia" && <section>
      <p role="status">{estado.recibo.estado === "voided" ? "Recibo revertido" : estado.recuperada ? "Constancia recuperada" : "Cobro confirmado"}</p>
      <p>{estado.recibo.codigo}</p>
      <button type="button" onClick={() => void sesion.consultar(modulo, transporte)}>Consultar constancia</button>
      <button type="button" onClick={() => { sesion.nuevo(); cambiarTercero(false); }}>Registrar otro pago</button>
    </section>}
  </main>;
}
