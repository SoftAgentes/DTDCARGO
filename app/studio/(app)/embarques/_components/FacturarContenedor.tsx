"use client";

/**
 * SDD-0674 · EXC-0674 — «Facturar» en un contenedor de la lista transitoria (hoy solo el 64).
 *
 * Solo se pinta si la página pasó `facturacion`, que lee en el servidor solo para accounting y
 * admin. Aquí no se decide ningún permiso. Decisiones de Sam (2026-11-18):
 *   · Por cliente y por contenedor completo, DOS confirmaciones seguidas de la misma persona («por
 *     embarque con doble confirmación que muestre los datos»): la primera, «¿Estás seguro de los
 *     datos?», con todo visible (el monto grande, las cajas y el CBM) y «Sí, los datos están bien»;
 *     la segunda vuelve a mostrar los datos, avisa que va al portal del cliente y a la contabilidad, y
 *     emite con «Confirmado». Nada se emite antes.
 *   · El monto lo teclea la persona: el TOTAL CON IVA en USD, mayor que 0 y con dos decimales como
 *     máximo. Se factura al aliado raíz si el cliente tiene uno (lo resuelve la base).
 *
 * SDD-0690 (Sam, 2026-11-20):
 *   · Un cliente con pre-orden (los precios del Excel) no teclea nada. El código lleva a la pre-orden.
 *     («El precio se corrige en Facturación, no aquí» quedó reemplazado por la SDD-0718.)
 *   · «Facturar todo» emite todas las pre-órdenes pendientes del contenedor en una sola llamada.
 *   · Un cliente sin pre-orden (sin precio en el Excel) sigue con el monto tecleado. (Reemplazado por la
 *     SDD-0718 §4: ahora carga sus ítems en el editor.)
 *   · Con todos los clientes facturados: «Facturado», sin botones.
 *   · En pantalla se dice «pre-orden», nunca «borrador».
 *   · Todo se calcula sobre el contenedor ENTERO (`grupo.completo.clientes`), no sobre lo que dejó el
 *     filtro: si no, un cliente con pre-orden cuyo envío quedó fuera de la búsqueda se ofrecería a
 *     teclear y la pre-orden seguiría viva (revisión de la 0690).
 *   · Una pre-orden en $0 o en otra moneda no se emite ni se teclea: se corrige en Facturación.
 *
 * SDD-0718 (Sam, 2026-12-01): «Facturar» ya no emite. Abre la previsualización flotante; desde ahí
 * «Editar ítems y precios» abre una segunda ventana encima que guarda en la pre-orden, y «Facturar» abre
 * el último sí («Sí, emitir»), que es lo único que emite. Un cliente sin pre-orden abre el editor
 * directo y, al guardar, la crea (§4). «Facturar todo» abre la lista de pendientes con «Revisar» por
 * cliente (§5). Al emitir viaja la `write_version` vista: si la pre-orden cambió, no se emite nada.
 */

import { fmtNumero } from "@/lib/shared/cifras";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { fmtUsd } from "@/lib/money";
import { claveMarkbox, esMarkboxComodin, type FacturadoExc0674 } from "@/lib/studio/exc0674";
import type { InvoiceLine } from "@/lib/studio/invoice-types";
import type { GrupoContenedor, ClienteDeContenedor } from "@/lib/studio/embarques-contenedores";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import { emitirPreordenesExc0674Action, type ResultadoFacturarExc0674 } from "../facturar-actions";
import {
  crearPreordenExc0674Action,
  guardarPreordenExc0674Action,
  leerPreordenesExc0674Action,
  type IvaDeEdicion,
  type PreordenParaFacturar,
  type ResultadoPreorden,
} from "../preorden-actions";
import {
  EditorPreorden,
  ListaFacturarTodo,
  Previsualizacion,
  UltimoSi,
  preordenEmitible,
} from "./FacturarFlotantes";

/** SDD-0690: la pre-orden pendiente de un cliente. `totalUsd` null = no está en USD. */
export type PreordenDeCliente = { invoiceId: string; invoiceCode: string; totalUsd: number | null };

/** Se emite desde Embarques solo si está en USD y es mayor que 0. */
function preordenValida(po: PreordenDeCliente): po is PreordenDeCliente & { totalUsd: number } {
  return po.totalUsd != null && po.totalUsd > 0;
}

function hrefFacturacion(codigo: string): string {
  return `/studio/facturacion/${encodeURIComponent(codigo)}`;
}

/** Las acciones del servidor; inyectables para las pruebas. */
export type AccionesFacturar = {
  emitir: typeof emitirPreordenesExc0674Action;
  leer: typeof leerPreordenesExc0674Action;
  guardar: typeof guardarPreordenExc0674Action;
  crear: typeof crearPreordenExc0674Action;
};

const ACCIONES_REALES: AccionesFacturar = {
  emitir: emitirPreordenesExc0674Action,
  leer: leerPreordenesExc0674Action,
  guardar: guardarPreordenExc0674Action,
  crear: crearPreordenExc0674Action,
};

/** Qué ventanas están abiertas. `mb` = el cliente en revisión (previsualización y editor). */
type Flujo = {
  modo: "cliente" | "todo";
  mb: string | null;
  editor: boolean;
  ultimoSi: boolean;
};

type FilaAEmitir = { cliente: ClienteDeContenedor; preorden: PreordenParaFacturar };

const TH = {
  font: "700 var(--t-piso)/1 var(--f-sans)",
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
  color: "var(--ink-soft)",
  textAlign: "right" as const,
  padding: "var(--s-2)",
  whiteSpace: "nowrap" as const,
};
const TD = {
  font: "500 var(--t-cuerpo-compacto)/1.3 var(--f-mono)",
  color: "var(--ink)",
  textAlign: "right" as const,
  padding: "var(--s-2)",
  borderTop: "1px solid var(--border)",
  whiteSpace: "nowrap" as const,
  verticalAlign: "middle" as const,
};

function cbm(c: ClienteDeContenedor): string {
  return fmtNumero(c.stats.totalCbm, { min: 2, max: 2 });
}

export function FacturarContenedor({
  grupo,
  facturados,
  preordenes = {},
  acciones = ACCIONES_REALES,
}: {
  grupo: GrupoContenedor;
  /** Shipping Mark (MAYÚSCULAS) → lo ya facturado en este contenedor. */
  facturados: Record<string, FacturadoExc0674>;
  /** SDD-0690 · Shipping Mark (MAYÚSCULAS) → su pre-orden pendiente en USD. */
  preordenes?: Record<string, PreordenDeCliente>;
  /** Para pruebas. */
  acciones?: AccionesFacturar;
}) {
  const consolidationId = grupo.contenedor?.id ?? "";
  // SDD-0731 · El contenedor entero, sin la pestaña ni la búsqueda. El comodín DTD-0000 no es un
  // cliente real: se excluye de la lista de pendientes, de «Facturar todo» y de cualquier emisión.
  const clientes = grupo.completo.clientes.filter(
    (c) => !!c.clientMarkbox && !esMarkboxComodin(c.clientMarkbox),
  );
  const [flujo, setFlujo] = useState<Flujo | null>(null);
  /** SDD-0718 · lo leído o guardado en esta sesión, por Shipping Mark. */
  const [detalles, setDetalles] = useState<Record<string, PreordenParaFacturar>>({});
  /** Líneas de cada pre-orden la primera vez que se abrió; `null` si se creó aquí. */
  const [originales, setOriginales] = useState<Record<string, InvoiceLine[] | null>>({});
  const [ivaNueva, setIvaNueva] = useState<IvaDeEdicion | null>(null);
  // Relecturas en curso (contador: dos a la vez no se apagan entre sí).
  const [enCurso, setEnCurso] = useState(0);
  const cargando = enCurso > 0;
  const [errorLectura, setErrorLectura] = useState<string | undefined>();
  const [errorEditor, setErrorEditor] = useState<string | undefined>();
  const [errorEmision, setErrorEmision] = useState<string | undefined>();
  // Estado propio, no `useTransition`: la relectura que se lanza tras un conflicto no debe quedar atada a
  // la transición (el botón quedaría en «Emitiendo…» hasta que terminara).
  const [guardando, setGuardando] = useState(false);
  const [emitiendo, setEmitiendo] = useState(false);
  /** Candado síncrono contra el doble clic, antes de que React pinte el botón desactivado. */
  const ocupadoRef = useRef(false);
  const toast = useToast();
  const tituloId = useId();

  const pendientes = clientes.filter((c) => !facturados[claveMarkbox(c.clientMarkbox)]);
  const preordenDe = (c: ClienteDeContenedor) => preordenes[claveMarkbox(c.clientMarkbox)];
  const conPreorden = pendientes.filter((c) => {
    const po = preordenDe(c);
    return !!po && preordenValida(po);
  });
  // Una pre-orden inválida (en $0 o en otra moneda) se corrige en Facturación (0690): no se revisa aquí.
  const revisables = pendientes.filter((c) => {
    const po = preordenDe(c);
    return !po || preordenValida(po);
  });
  const clienteDe = (mb: string | null) => clientes.find((c) => claveMarkbox(c.clientMarkbox) === mb) ?? null;

  /** Lee las pre-órdenes y guarda la primera versión de sus líneas para resaltar los cambios. */
  async function cargar(ids: { mb: string; invoiceId: string }[]) {
    setEnCurso((n) => n + 1);
    setErrorLectura(undefined);
    let r: Awaited<ReturnType<AccionesFacturar["leer"]>>;
    try {
      r = await acciones.leer(consolidationId, ids.map((x) => x.invoiceId));
    } catch {
      // Una acción que lanza (red caída, error del servidor) no debe dejar los botones apagados ni una
      // promesa rechazada suelta: se avisa y se puede reintentar.
      setErrorLectura("No se pudo leer. Revisa tu conexión e inténtalo de nuevo.");
      return;
    } finally {
      setEnCurso((n) => Math.max(0, n - 1));
    }
    if (!r.ok) {
      setErrorLectura(r.error);
      return;
    }
    setIvaNueva(r.ivaNueva);
    const porId = new Map(r.preordenes.map((p) => [p.invoiceId, p]));
    setDetalles((d) => {
      const n = { ...d };
      for (const x of ids) {
        const p = porId.get(x.invoiceId);
        if (p) n[x.mb] = p;
      }
      return n;
    });
    setOriginales((o) => {
      const n = { ...o };
      for (const x of ids) {
        const p = porId.get(x.invoiceId);
        if (p && !(x.mb in n)) n[x.mb] = p.lines;
      }
      return n;
    });
  }

  /** Abre la previsualización de un cliente, o el editor directo si no tiene pre-orden (§4). */
  function revisar(c: ClienteDeContenedor, modo: Flujo["modo"]) {
    const mb = claveMarkbox(c.clientMarkbox);
    const po = preordenDe(c);
    setErrorEditor(undefined);
    setErrorEmision(undefined);
    const invoiceId = detalles[mb]?.invoiceId ?? po?.invoiceId;
    setFlujo((f) => ({ modo: f?.modo ?? modo, mb, editor: !invoiceId, ultimoSi: false }));
    if (!invoiceId) {
      if (!ivaNueva) void cargar([]);
      return;
    }
    // Siempre se relee al abrir: lo leído antes puede estar viejo (otra persona guardó o un conflicto).
    // Mientras tanto no se muestra la versión vieja, para que nadie la emita.
    olvidar([mb]);
    void cargar([{ mb, invoiceId }]);
  }

  /** Quita lo leído de esos clientes (las líneas originales se conservan para resaltar los cambios). */
  function olvidar(mbs: string[]) {
    setDetalles((d) => {
      const n = { ...d };
      for (const mb of mbs) delete n[mb];
      return n;
    });
  }

  /** §5 · La lista de pendientes, con el total de cada uno leído de su pre-orden. */
  function pedirTodo() {
    setErrorEmision(undefined);
    setFlujo({ modo: "todo", mb: null, editor: false, ultimoSi: false });
    leerTodas();
  }

  /** Lee (o relee) todas las pre-órdenes de la lista, sin tocar qué ventanas están abiertas. */
  function leerTodas() {
    setErrorLectura(undefined);
    // Todas las pre-órdenes de la lista, también las creadas aquí, releídas: la lista emite lo que muestra.
    const todas = revisables
      .map((c) => {
        const mb = claveMarkbox(c.clientMarkbox);
        return { mb, invoiceId: detalles[mb]?.invoiceId ?? preordenDe(c)?.invoiceId };
      })
      .filter((x): x is { mb: string; invoiceId: string } => !!x.invoiceId);
    olvidar(todas.map((x) => x.mb));
    void cargar(todas);
  }

  /** Cierra la previsualización: en «Facturar todo» se vuelve a la lista. */
  function cerrarPrevisualizacion() {
    setErrorLectura(undefined);
    setFlujo((f) => (!f || f.modo === "cliente" ? null : { ...f, mb: null, editor: false, ultimoSi: false }));
  }

  function descartarEditor() {
    setErrorEditor(undefined);
    setFlujo((f) => {
      if (!f || !f.mb) return f;
      // Sin pre-orden no hay previsualización a la que volver.
      if (!detalles[f.mb]) return f.modo === "cliente" ? null : { ...f, mb: null, editor: false };
      return { ...f, editor: false };
    });
  }

  function guardarEditor(lineas: InvoiceLine[]) {
    const mb = flujo?.mb ?? null;
    const c = clienteDe(mb);
    if (!mb || !c) return;
    const actual = detalles[mb];
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    setErrorEditor(undefined);
    setGuardando(true);
    void (async () => {
      try {
        let r: ResultadoPreorden;
        if (actual) {
          r = await acciones.guardar(consolidationId, actual.invoiceId, actual.writeVersion, lineas);
        } else {
          const envio = c.shipments[0];
          if (!envio) {
            setErrorEditor("El cliente no tiene embarques en este contenedor.");
            return;
          }
          r = await acciones.crear(consolidationId, mb, envio.id, lineas);
        }
        if (!r.ok) {
          setErrorEditor(r.error);
          // Si fue un conflicto, lo que se tiene está viejo: se relee para que el próximo intento parta de
          // la versión actual (el editor vuelve a abrir con las líneas nuevas).
          if (actual) void cargar([{ mb, invoiceId: actual.invoiceId }]);
          return;
        }
        const preorden = r.preorden;
        setDetalles((d) => ({ ...d, [mb]: preorden }));
        setOriginales((o) => (mb in o ? o : { ...o, [mb]: null }));
        setFlujo((f) => (f ? { ...f, editor: false } : f));
      } finally {
        ocupadoRef.current = false;
        setGuardando(false);
      }
    })();
  }

  /** Lo que emite «Sí, emitir»: el cliente en revisión, o todas las revisables de la lista. */
  function filasAEmitir(): FilaAEmitir[] {
    if (!flujo) return [];
    const lista = flujo.mb ? [clienteDe(flujo.mb)].filter((c): c is ClienteDeContenedor => !!c) : revisables;
    return lista
      .map((c) => ({ cliente: c, preorden: detalles[claveMarkbox(c.clientMarkbox)] }))
      .filter((f): f is FilaAEmitir => !!f.preorden && preordenEmitible(f.preorden));
  }

  function emitir() {
    const filas = filasAEmitir();
    if (filas.length === 0 || cargando) return;
    const ids = filas.map((f) => f.preorden.invoiceId);
    const versiones = Object.fromEntries(filas.map((f) => [f.preorden.invoiceId, f.preorden.writeVersion]));
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    setErrorEmision(undefined);
    setEmitiendo(true);
    void (async () => {
      try {
        const r: ResultadoFacturarExc0674 = await acciones.emitir(consolidationId, ids, "Confirmado", versiones);
        if (!r.ok) {
          setErrorEmision(r.error);
          // Se releen: si cambiaron, el último sí muestra el total nuevo y el próximo «Sí, emitir» lleva la
          // versión nueva en vez de fallar otra vez.
          void cargar(filas.map((f) => ({ mb: claveMarkbox(f.cliente.clientMarkbox), invoiceId: f.preorden.invoiceId })));
          return;
        }
        // Lo emitido tiene que ser lo previsualizado; si la base devolvió otro total, se avisa.
        const vistos = new Map(filas.map((f) => [claveMarkbox(f.cliente.clientMarkbox), f.preorden.total]));
        const distintas = r.facturas.filter((f) => {
          const visto = vistos.get(claveMarkbox(f.clientMarkbox));
          return visto != null && Math.round(visto * 100) !== Math.round(f.totalUsd * 100);
        });
        setFlujo(null);
        setDetalles((d) => {
          const n = { ...d };
          for (const f of filas) delete n[claveMarkbox(f.cliente.clientMarkbox)];
          return n;
        });
        toast.show({
          eventKey: "shipments:exc0674-invoiced",
          tone: "success",
          message:
            r.facturas.length === 1
              ? `Factura ${r.facturas[0].invoiceCode} emitida.`
              : `${r.facturas.length} facturas emitidas.`,
          priority: "normal",
          scope: "module",
          dedupeKey: `shipments:exc0674:${consolidationId}:${r.facturas.map((f) => f.invoiceCode).join(",")}`,
        });
        for (const f of distintas) {
          toast.show({
            eventKey: "shipments:exc0674-total-distinto",
            tone: "warning",
            message: `La factura ${f.invoiceCode} se emitió por ${fmtUsd(f.totalUsd)}, distinto de lo previsualizado (${fmtUsd(vistos.get(claveMarkbox(f.clientMarkbox)) ?? 0)}). Revísala en Facturación.`,
            priority: "high",
            scope: "module",
            dedupeKey: `shipments:exc0674:distinto:${f.invoiceCode}`,
          });
        }
      } finally {
        ocupadoRef.current = false;
        setEmitiendo(false);
      }
    })();
  }

  if (!consolidationId || clientes.length === 0) return null;

  const mbRevision = flujo?.mb ?? null;
  const enRevision = clienteDe(mbRevision);
  const detalleRevision = mbRevision ? detalles[mbRevision] ?? null : null;
  const ocupado = guardando || emitiendo;
  // Solo la ventana de abajo pinta el velo: las de arriba van sin velo ni desenfoque.
  const hayLista = flujo?.modo === "todo";
  const hayPrevia = !!(flujo && enRevision && (detalleRevision || !flujo.editor));

  return (
    <section
      aria-labelledby={tituloId}
      style={{
        border: "1px solid var(--border)",
        borderRadius: "var(--r-md)",
        padding: "var(--s-3)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--s-3)",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "var(--s-2)" }}>
        <h3 id={tituloId} style={{ margin: 0, font: "700 var(--t-cuerpo)/1.2 var(--f-sans)", color: "var(--ink)" }}>
          Facturar {grupo.nombre}
        </h3>
        <span style={{ font: "500 var(--t-caption)/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
          {pendientes.length === 0
            ? "Todos los clientes tienen su factura."
            : "Regla transitoria. «Facturar» abre la previsualización; ahí corriges ítems y precios antes de emitir."}
        </span>
        {pendientes.length === 0 && (
          <span data-testid="contenedor-facturado">
            <Badge tone="success" size="sm">
              Facturado
            </Badge>
          </span>
        )}
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums", minWidth: 640 }}>
          <thead>
            <tr>
              <th scope="col" style={{ ...TH, textAlign: "left" }}>Cliente</th>
              <th scope="col" style={TH}>Cajas</th>
              <th scope="col" style={TH}>m³</th>
              <th scope="col" style={TH}>Total con IVA (USD)</th>
              <th scope="col" style={TH}>
                <span className="studio-sr-only">Acción</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {clientes.map((c) => {
              const mb = claveMarkbox(c.clientMarkbox);
              const hecho = facturados[mb];
              const po = preordenes[mb];
              const visto = detalles[mb];
              const codigo = visto?.invoiceCode ?? po?.invoiceCode;
              return (
                <tr key={c.groupKey}>
                  <th scope="row" style={{ ...TD, font: "600 var(--t-cuerpo-compacto)/1.3 var(--f-sans)", textAlign: "left", whiteSpace: "normal" }}>
                    {c.clientName}
                    <span style={{ marginLeft: "var(--s-2)", font: "700 var(--t-piso)/1 var(--f-mono)", color: "var(--ink)" }}>
                      {c.clientMarkbox}
                    </span>
                  </th>
                  <td style={TD}>{fmtNumero(c.cajas ?? 0)}</td>
                  <td style={TD}>{cbm(c)}</td>
                  {hecho ? (
                    <td style={TD} colSpan={2}>
                      Facturada{" "}
                      <Link
                        href={hrefFacturacion(hecho.invoiceCode)}
                        className="emb-doc-link"
                        title={`Abrir la factura ${hecho.invoiceCode} en Facturación`}
                      >
                        {hecho.invoiceCode}
                      </Link>{" "}
                      · {fmtUsd(hecho.totalUsd)}
                      {hecho.billedMarkbox && hecho.billedMarkbox !== mb ? ` · a ${hecho.billedMarkbox}` : ""}
                    </td>
                  ) : po && !preordenValida(po) ? (
                    <td style={{ ...TD, whiteSpace: "normal" }} colSpan={2} data-testid={`preorden-invalida-${mb}`}>
                      <span style={{ font: "600 var(--t-caption)/1.4 var(--f-sans)", color: "var(--ink)" }}>
                        Pre-orden sin monto válido: corrígela en Facturación.
                      </span>{" "}
                      <Link
                        href={hrefFacturacion(po.invoiceCode)}
                        className="emb-doc-link"
                        title={`Abrir la pre-orden ${po.invoiceCode} en Facturación`}
                      >
                        Pre-orden {po.invoiceCode}
                      </Link>
                    </td>
                  ) : (
                    <>
                      <td style={TD}>
                        {codigo ? (
                          <>
                            <Link
                              href={hrefFacturacion(codigo)}
                              className="emb-doc-link"
                              title={`Abrir la pre-orden ${codigo} en Facturación`}
                            >
                              {fmtUsd(visto ? visto.total : (po?.totalUsd ?? 0))}
                            </Link>
                            <span style={{ display: "block", font: "500 var(--t-piso)/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                              Pre-orden {codigo}
                            </span>
                          </>
                        ) : (
                          <span
                            data-testid={`sin-preorden-${mb}`}
                            style={{ font: "500 var(--t-caption)/1.3 var(--f-sans)", color: "var(--ink-soft)" }}
                          >
                            Sin pre-orden
                          </span>
                        )}
                      </td>
                      <td style={TD}>
                        <button
                          type="button"
                          className="studio-btn studio-btn-sm studio-btn-primary"
                          disabled={ocupado || cargando}
                          onClick={() => revisar(c, "cliente")}
                        >
                          Facturar
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {conPreorden.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "var(--s-2)" }}>
          <button type="button" className="studio-btn studio-btn-sm studio-btn-primary" disabled={ocupado || cargando} onClick={pedirTodo}>
            Facturar todo ({conPreorden.length === 1 ? "1 pre-orden" : `${conPreorden.length} pre-órdenes`})
          </button>
        </div>
      )}
      <style>{`
        .emb-doc-link { color: var(--accion-text); font-weight: 700; text-decoration: none; border-radius: var(--r-sm); }
        .emb-doc-link:hover { text-decoration: underline; }
        .emb-doc-link:focus-visible { outline: 2px solid var(--accion); outline-offset: 2px; }
      `}</style>

      {/* SDD-0718 · Las ventanas flotantes, en el orden en que se apilan: la última es la de arriba. */}
      {flujo?.modo === "todo" && (
        <ListaFacturarTodo
          contenedor={grupo.nombre}
          filas={revisables.map((c) => {
            const mb = claveMarkbox(c.clientMarkbox);
            return { cliente: c, preorden: detalles[mb] ?? null, tienePreorden: !!preordenDe(c) || !!detalles[mb] };
          })}
          cargando={cargando}
          error={flujo.mb || flujo.ultimoSi ? undefined : (errorLectura ?? errorEmision)}
          onCerrar={() => setFlujo(null)}
          onRevisar={(c) => revisar(c, "todo")}
          onFacturar={() => {
            setErrorEmision(undefined);
            setFlujo((f) => (f ? { ...f, ultimoSi: true } : f));
          }}
          onReintentar={flujo.mb || flujo.ultimoSi || !errorLectura || errorEmision ? undefined : leerTodas}
        />
      )}
      {flujo && enRevision && (detalleRevision || !flujo.editor) && (
        <Previsualizacion
          cliente={enRevision}
          contenedor={grupo.nombre}
          preorden={detalleRevision}
          cargando={cargando}
          hayDebajo={hayLista}
          error={errorLectura}
          original={mbRevision ? (originales[mbRevision] ?? null) : null}
          nueva={!!mbRevision && mbRevision in originales && originales[mbRevision] === null}
          onCancelar={cerrarPrevisualizacion}
          onEditar={() => {
            setErrorEditor(undefined);
            setFlujo((f) => (f ? { ...f, editor: true } : f));
          }}
          onFacturar={() => {
            setErrorEmision(undefined);
            setFlujo((f) => (f ? { ...f, ultimoSi: true } : f));
          }}
        />
      )}
      {flujo?.editor && enRevision && (
        <EditorPreorden
          key={`${mbRevision}:${detalleRevision?.writeVersion ?? "nueva"}`}
          cliente={enRevision}
          lineas={detalleRevision?.lines ?? []}
          iva={detalleRevision?.ivaEdicion ?? ivaNueva}
          nueva={!detalleRevision}
          pending={guardando}
          error={errorEditor ?? (!detalleRevision ? errorLectura : undefined)}
          onDescartar={descartarEditor}
          onGuardar={guardarEditor}
          cargando={cargando}
          hayDebajo={hayLista || hayPrevia}
        />
      )}
      {flujo?.ultimoSi && (
        <UltimoSi
          filas={filasAEmitir()}
          contenedor={grupo.nombre}
          pending={emitiendo}
          cargando={cargando}
          error={errorEmision}
          onVolver={() => {
            if (emitiendo) return;
            setErrorEmision(undefined);
            setFlujo((f) => (f ? { ...f, ultimoSi: false } : f));
          }}
          onEmitir={emitir}
        />
      )}
    </section>
  );
}
