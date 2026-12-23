/**
 * SDD-0557 · Lectores de los controles del libro (lado servidor).
 *
 * Todo con el cliente de SESIÓN y la RLS vigente: solo lectura, sin RPC, sin
 * migración. Cada lectura que se suma o se cuenta pagina con `fetchAllPaged`
 * y señala una lectura incompleta. El cruce de gastos conserva visibles los
 * asientos cuyas líneas no se pudieron verificar (lib/db/paginate.ts).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllByIds, fetchAllPaged } from "@/lib/db/paginate";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { entryTotals } from "@/lib/studio/journal-types";
import {
  accountBalances,
  computeBalances,
  listAccounts,
  listAccountsComplete,
  type AccountBalanceMap,
} from "@/lib/studio/account-queries";
import type { Account } from "@/lib/studio/account-types";
import { balanceSheet, profitAndLoss } from "./reports";
import {
  controlDelMayor,
  ESTADOS_DE_INGRESO,
  resumirIngreso,
  type ControlDelMayor,
  type FacturaDeIngreso,
  type IngresoPeriodo,
  type RangoFechas,
  type ContextoControlI2,
} from "./ingreso-periodo";
import {
  asientoCorrespondeAlGasto,
  asientoVivo,
  asientosPorDocumento,
  balanceDeComprobacion,
  cruzarDocumentosConAsientos,
  CUENTA_CLIENTES,
  CUENTA_PROVEEDORES,
  filasDelDiario,
  ORIGEN_POR_TIPO,
  reciboVuelveNoComparable,
  reclasificacionesPorRecibo,
  type AsientoDeDocumento,
  type AsientoDelDiario,
  type CuadreDelLibro,
  type DocumentoContable,
  type FilaDiario,
  type MotivoIntegridadGasto,
  type RangoDelDiario,
  type ReportesDelLibro,
} from "./libro-control";
import { cuadreSubdiario, type SaldoDeCuenta } from "./subdiario";

type Fila = Record<string, unknown>;
type Pagina = Parameters<typeof fetchAllPaged>[0];

class ColumnaDeReversoAusente extends Error {}

/**
 * Los asientos del cruce de «Por contabilizar». Solo los orígenes documentales:
 * un `referral_credit` también guarda `invoice_id` y no es el asiento de venta.
 * SDD-0562: más `receipt_reclass`, para saber si un recibo identificado ya toca
 * 1.1.2 (el cruce de «sin asiento» no la usa: filtra por origen). SDD-0573: más
 * `invoice_reversal` y su `reverses_entry_id`, para saber qué asiento de venta
 * tiene su contra-asiento (cuenta como anulado).
 *
 * Sin la 0497 la columna no existe (42703): se vuelve a leer sin ella y la
 * pantalla degrada a lo de antes (sin reversos), en vez de no cargar.
 */
async function leerAsientosDelCruce(supabase: SupabaseClient): Promise<Fila[]> {
  const leer = (columnas: string, conVinculo: boolean) =>
    leerCompleto<Fila>("Por contabilizar · asientos", async (d, h) => {
      const respuesta = await supabase
        .from("journal_entries")
        .select(columnas)
        .is("deleted_at", null)
        .in("status", ["asentado", "anulado"])
        .in("source", [...Object.values(ORIGEN_POR_TIPO), "receipt_reclass", "invoice_reversal"])
        .order("id", { ascending: true })
        .range(d, h);
      if (respuesta.error) {
        // El code nativo se reconoce antes de que fetchAllPaged lo pierda.
        if (conVinculo && respuesta.error.code === "42703"
          && /^column (?:(?:journal_entries|"journal_entries")\.)?(?:reverses_entry_id|"reverses_entry_id") does not exist$/.test(respuesta.error.message)) {
          throw new ColumnaDeReversoAusente();
        }
        return respuesta;
      }
      if (!Array.isArray(respuesta.data)
        || respuesta.data.some(a => !a || typeof a !== "object" || Array.isArray(a))) {
        throw new Error("Por contabilizar · asientos: respuesta de página ilegible.");
      }
      return respuesta;
    });
  const base = "id, tenant_id, status, source, invoice_id, receipt_id, bill_id, supplier_payment_id, expense_id, deleted_at, updated_at";
  try {
    return await leer(`${base}, reverses_entry_id`, true);
  } catch (e) {
    if (!(e instanceof ColumnaDeReversoAusente)) throw e;
    return await leer(base, false);
  }
}

const COLUMNAS_GASTO = "id, tenant_id, expense_code, occurred_at, currency, amount, deleted_at, scope, updated_at, account_id, amount_usd, method";
const COLUMNAS_CABECERA_GASTO = "id, tenant_id, status, source, expense_id, deleted_at, updated_at";
type GastoDelCruce = Extract<DocumentoContable, { tipo: "gasto" }> & {
  ocurridoEn: string;
  version: unknown;
  cuentaContable: unknown;
  montoUsd: unknown;
  metodo: unknown;
};
type AsientoDelCruce = AsientoDeDocumento & { versionGasto?: unknown };
type IntegridadGasto = "integro" | MotivoIntegridadGasto;
type CandidatoGasto = { asiento: AsientoDelCruce; gasto: GastoDelCruce };
type CabecerasDelGasto = { gasto: GastoDelCruce; asientos: AsientoDelCruce[] };

async function leerFilasDeIntegridad(
  lectura: string,
  ids: string[],
  clave: "entry_id" | "id",
  pagina: Parameters<typeof fetchAllByIds>[1],
): Promise<Fila[] | null> {
  if (!ids.length) return [];
  const vistos = new Set<string>();
  try {
    const { rows, complete } = await fetchAllByIds<Fila>(ids, async (lote, d, h) => {
      const respuesta = await pagina(lote, d, h);
      if (respuesta.error) return respuesta;
      const admitidos = new Set(lote);
      if (!Array.isArray(respuesta.data) || respuesta.data.some((fila: Fila) => {
        if (typeof fila?.id !== "string" || !fila.id || vistos.has(fila.id)
          || typeof fila[clave] !== "string" || !admitidos.has(fila[clave])) return true;
        vistos.add(fila.id);
        return false;
      })) throw new Error("Página ilegible");
      return respuesta;
    });
    if (complete) return rows;
    console.warn("Por contabilizar · gastos: se alcanzó el tope de lectura", lectura);
  } catch {
    console.warn("Por contabilizar · gastos: no se pudo leer una página completa", lectura);
  }
  return null;
}

function montoDeLinea(valor: unknown): number {
  if (typeof valor === "number") return valor;
  return typeof valor === "string" && /^\d+(?:\.\d+)?$/.test(valor) ? Number(valor) : NaN;
}

function integridadDelAsiento(
  lineas: Fila[],
  cuentas: ReadonlyMap<string, Fila> | null,
  tenant: string,
): IntegridadGasto {
  if (lineas.length === 0) return "asiento_sin_lineas";
  if (lineas.length === 1) return "asiento_una_linea";
  if (!cuentas) return "lineas_sin_verificar";
  const importes: { debit: number; credit: number }[] = [];
  for (const l of lineas) {
    const cuenta = typeof l.account_id === "string" ? cuentas.get(l.account_id) : undefined;
    const debit = montoDeLinea(l.debit);
    const credit = montoDeLinea(l.credit);
    // Validar la fila persistida sin normalizar ni descartar líneas.
    if (cuenta?.tenant_id !== tenant || cuenta.is_postable !== true
      || !Number.isFinite(debit) || !Number.isFinite(credit)
      || !((debit > 0 && credit === 0) || (credit > 0 && debit === 0))) return "asiento_lineas_invalidas";
    importes.push({ debit, credit });
  }
  return entryTotals(importes).balanced ? "integro" : "asiento_descuadrado";
}

function mismaVersion(version: unknown, actual: unknown): boolean {
  return typeof version === "string" && version.trim().length > 0 && version === actual;
}

function conservaGastoYCabeceras(
  actual: Fila | undefined,
  gasto: GastoDelCruce,
  iniciales: AsientoDelCruce[],
): boolean {
  if (!actual || actual.id !== gasto.id || actual.tenant_id !== gasto.tenant_id
    || !mismaVersion(gasto.version, actual.updated_at)
    || actual.deleted_at !== null || actual.expense_code !== gasto.codigo || actual.scope !== gasto.scope
    || actual.occurred_at !== gasto.ocurridoEn || actual.currency !== gasto.moneda
    || montoDeLinea(actual.amount) !== gasto.monto
    || (gasto.cuentaContable !== null && typeof gasto.cuentaContable !== "string")
    || !Number.isFinite(montoDeLinea(gasto.montoUsd)) || typeof gasto.metodo !== "string"
    || actual.account_id !== gasto.cuentaContable || actual.amount_usd !== gasto.montoUsd
    || actual.method !== gasto.metodo) return false;

  // Una sola cabecera viva por gasto (índice parcial de 0132).
  if (iniciales.length !== 1 || !Array.isArray(actual.journal_entries) || actual.journal_entries.length !== 1) return false;
  const inicial = iniciales[0];
  const cabecera = actual.journal_entries[0] as Fila | null;
  return cabecera?.id === inicial.id && cabecera.tenant_id === inicial.tenant_id
    && cabecera.expense_id === inicial.expense_id && cabecera.status === inicial.status
    && cabecera.source === inicial.source && cabecera.deleted_at === inicial.deleted_at
    && mismaVersion(inicial.versionGasto, cabecera.updated_at);
}

async function revalidarGastosYCabeceras(
  supabase: SupabaseClient,
  candidatos: CandidatoGasto[],
): Promise<Set<string>> {
  const porTenant = new Map<string, Map<string, CabecerasDelGasto>>();
  for (const { asiento, gasto } of candidatos) {
    const delTenant = porTenant.get(gasto.tenant_id) ?? new Map<string, CabecerasDelGasto>();
    const registro: CabecerasDelGasto = delTenant.get(gasto.id) ?? { gasto, asientos: [] };
    registro.asientos.push(asiento);
    delTenant.set(gasto.id, registro);
    porTenant.set(gasto.tenant_id, delTenant);
  }

  const confirmados = new Set<string>();
  for (const [tenant, iniciales] of porTenant) {
    // El gasto y sus cabeceras candidatas se observan en la misma solicitud.
    // La FK permite embebido izquierdo. El índice limita el hijo a una fila.
    const actuales = await leerFilasDeIntegridad("gastos y cabeceras", [...iniciales.keys()], "id", (lote, d, h) =>
      supabase.from("expenses")
        .select(`${COLUMNAS_GASTO}, journal_entries!journal_entries_expense_id_fkey(${COLUMNAS_CABECERA_GASTO})`)
        .eq("tenant_id", tenant).in("id", lote)
        .eq("journal_entries.tenant_id", tenant)
        .eq("journal_entries.source", ORIGEN_POR_TIPO.gasto)
        .eq("journal_entries.status", "asentado")
        .is("journal_entries.deleted_at", null)
        .order("id", { ascending: true }).range(d, h));
    if (!actuales) continue;

    const porId = new Map(actuales.map((fila) => [fila.id, fila]));
    let sinConfirmar = 0;
    for (const [id, { gasto, asientos }] of iniciales) {
      if (conservaGastoYCabeceras(porId.get(id), gasto, asientos)) confirmados.add(asientos[0].id);
      else sinConfirmar++;
    }
    if (sinConfirmar) console.warn("Por contabilizar · gastos: el gasto o su cabecera cambió o dejó de ser verificable", sinConfirmar);
  }
  return confirmados;
}

async function verificarLineasDeGastos(
  supabase: SupabaseClient,
  gastos: GastoDelCruce[],
  asientos: AsientoDelCruce[],
): Promise<void> {
  const activos = new Map(gastos.filter((g) => g.vivo).map((g) => [g.id, g]));
  const candidatos = asientos.flatMap((asiento) => {
    const gasto = activos.get(asiento.expense_id ?? "");
    return gasto && asiento.id && asientoVivo(asiento) && asientoCorrespondeAlGasto(asiento, gasto)
      ? [{ asiento, gasto }]
      : [];
  });
  if (candidatos.length === 0) return;

  const idsAsiento = [...new Set(candidatos.map(({ asiento }) => asiento.id))];
  const lineas = await leerFilasDeIntegridad("journal_lines", idsAsiento, "entry_id", (lote, d, h) =>
    supabase.from("journal_lines").select("id, entry_id, account_id, debit, credit")
      .in("entry_id", lote).order("id", { ascending: true }).range(d, h));
  if (!lineas) return; // Sin integridad acreditada, el cruce informa «sin verificar».
  const lineasPorAsiento = new Map<string, Fila[]>();
  for (const l of lineas) {
    const id = String(l.entry_id);
    const grupo = lineasPorAsiento.get(id) ?? [];
    grupo.push(l);
    lineasPorAsiento.set(id, grupo);
  }
  const idsCuentas = new Set<string>();
  for (const grupo of lineasPorAsiento.values()) {
    if (grupo.length < 2) continue;
    for (const l of grupo) {
      if (typeof l.account_id === "string" && l.account_id) idsCuentas.add(l.account_id);
    }
  }
  const cuentas = await leerFilasDeIntegridad("accounts", [...idsCuentas], "id", (lote, d, h) =>
    supabase.from("accounts").select("id, tenant_id, is_postable")
      .in("id", lote).order("id", { ascending: true }).range(d, h));
  const cuentasPorId = cuentas && new Map(cuentas.map((c) => [String(c.id), c]));
  const confirmados = await revalidarGastosYCabeceras(supabase, candidatos);
  for (const { asiento, gasto } of candidatos) {
    if (!confirmados.has(asiento.id)) continue;
    asiento.integridadGasto = integridadDelAsiento(lineasPorAsiento.get(asiento.id) ?? [], cuentasPorId, gasto.tenant_id);
  }
}

/** Lee completo o lanza con el nombre de lo que no se pudo leer. */
async function leerCompleto<T>(nombre: string, page: Pagina): Promise<T[]> {
  const { rows, complete } = await fetchAllPaged<T>(page);
  if (!complete) {
    throw new Error(
      `${nombre}: la lectura supera el tope; el control no se puede calcular completo.`,
    );
  }
  return rows;
}

const str = (v: unknown): string => (v == null ? "" : String(v));
const strOrNull = (v: unknown): string | null => (v == null ? null : String(v));
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Lo que el control del mayor lee de los asientos de factura de un rango. */
export type AsientosDeFactura = {
  /** Saldos con SOLO las líneas de esos asientos. */
  saldos: AccountBalanceMap;
  /** Las facturas que tienen uno de esos asientos (`journal_entries.invoice_id`). */
  facturas: Set<string>;
};

/**
 * Los saldos del rango con SOLO las líneas de los asientos de factura
 * (`source = 'invoice'`), asentados y vivos. Es el lado del mayor que se
 * compara con lo facturado: un asiento manual a 4.5, o de cualquier otro
 * origen, no es una venta facturada y queda en «otros ingresos del mayor».
 * Estado, borrado y origen van en SQL y se repiten en memoria, también sobre
 * las líneas. El rango de fechas va solo en SQL, como en `accountBalances`:
 * no se trae `entry_date`. De la MISMA lectura salen las facturas con asiento
 * vivo, que deciden «no comparable» (decisión 7): sin otra consulta.
 */
export async function saldosDeFacturas(
  supabase: SupabaseClient,
  rango: RangoFechas,
  accounts: Account[],
): Promise<AsientosDeFactura> {
  // SDD-0573: con su contra-asiento (`invoice_reversal`), que resta en la fecha
  // en que se anuló. El par suma cero; si el original cae en un período y el
  // reverso en otro, cada uno muestra lo que pasó en el suyo.
  const asientos = await leerCompleto<Fila>("Control del mayor · asientos de factura", (d, h) =>
    supabase
      .from("journal_entries")
      .select("id, status, source, deleted_at, invoice_id")
      .eq("status", "asentado")
      .is("deleted_at", null)
      .in("source", [ORIGEN_POR_TIPO.factura, "invoice_reversal"])
      .gte("entry_date", rango.from)
      .lte("entry_date", rango.to)
      .order("id", { ascending: true })
      .range(d, h),
  );
  const vivos = asientos.filter(
    (a) =>
      a.status === "asentado" && a.deleted_at == null
      && (a.source === ORIGEN_POR_TIPO.factura || a.source === "invoice_reversal"),
  );
  // Las facturas con asiento de venta: el reverso no hace comparable a una.
  const facturas = new Set(
    vivos
      .filter((a) => a.source === ORIGEN_POR_TIPO.factura)
      .map((a) => strOrNull(a.invoice_id))
      .filter((id): id is string => id != null),
  );
  const ids = vivos.map((a) => str(a.id));
  if (ids.length === 0) return { saldos: computeBalances(accounts, []), facturas };

  const { rows: lineas, complete } = await fetchAllByIds<Fila>(ids, (lote, d, h) =>
    supabase
      .from("journal_lines")
      .select("id, entry_id, account_id, debit, credit")
      .in("entry_id", lote)
      .order("id", { ascending: true })
      .range(d, h),
  );
  if (!complete) {
    throw new Error(
      "Control del mayor · líneas de factura: la lectura supera el tope; el control no se puede calcular completo.",
    );
  }
  const deFactura = new Set(ids);
  return {
    saldos: computeBalances(
      accounts,
      lineas
        .filter((l) => deFactura.has(str(l.entry_id)))
        .map((l) => ({ account_id: str(l.account_id), debit: num(l.debit), credit: num(l.credit) })),
    ),
    facturas,
  };
}

/**
 * El control del mayor de un rango (ingreso-periodo.ts, `controlDelMayor`):
 * `balances` son los saldos del rango con todos los orígenes, que el llamador
 * ya leyó para su P&L; acá se leen los de los asientos de factura y, de la
 * misma lectura, qué facturas tienen el suyo.
 */
export async function controlDelPeriodo(
  supabase: SupabaseClient,
  rango: RangoFechas,
  accounts: Account[],
  balances: AccountBalanceMap,
): Promise<ControlDelMayor> {
  const deFacturas = await saldosDeFacturas(supabase, rango, accounts);
  return controlDelMayor(accounts, balances, deFacturas.saldos, deFacturas.facturas);
}

/** Evidencia del puente I2. Fecha sólo para candidatos; extremos y metadata
 * se resuelven por identidad sin convertirlos en ingreso oficial del rango.
 * El cliente sigue siendo el de sesión/RLS, también con mayor precalculado.
 */
async function contextoDelIngreso(
  supabase: SupabaseClient, rango: RangoFechas, facturas: readonly FacturaDeIngreso[],
): Promise<ContextoControlI2> {
  const columnas = "id, tenant_id, status, source, deleted_at, invoice_id, entry_date, reverses_entry_id";
  // El paginador compartido tolera data:null. I2 necesita acreditar cada
  // página antes de interpretar una ausencia; el dominio sigue en el puente.
  async function paginaI2(nombre: string, pagina: PromiseLike<unknown>) {
    const respuesta = await pagina;
    if (!respuesta || typeof respuesta !== "object" || Array.isArray(respuesta)
      || !("data" in respuesta) || !("error" in respuesta)) {
      throw new Error(`${nombre}: respuesta de transporte ilegible.`);
    }
    if (respuesta.error !== null) {
      // Conserva la identidad, código y causa del error nativo antes del paginador.
      if (respuesta.error && typeof respuesta.error === "object" && !Array.isArray(respuesta.error)) {
        throw respuesta.error;
      }
      throw new Error(`${nombre}: respuesta de error ilegible.`);
    }
    if (!Array.isArray(respuesta.data)) {
      throw new Error(`${nombre}: la página no contiene un array de filas.`);
    }
    const filas: unknown[] = respuesta.data;
    const legible = (fila: unknown): fila is Fila => {
      if (!fila || typeof fila !== "object" || Array.isArray(fila) || !("id" in fila)
        || typeof fila.id !== "string" || !fila.id.trim()) return false;
      return Object.values(fila).every(v => v === null || typeof v === "string" || typeof v === "number");
    };
    if (!filas.every(legible)) {
      throw new Error(`${nombre}: la página contiene una fila ilegible.`);
    }
    return { data: filas, error: null };
  }
  async function porIds(nombre: string, ids: string[], pagina: Parameters<typeof fetchAllByIds>[1]) {
    const { rows, complete } = await fetchAllByIds<Fila>([...new Set(ids)],
      (lote, d, h) => paginaI2(nombre, pagina(lote, d, h)));
    if (!complete) throw new Error(`${nombre}: la lectura supera el tope; el control no se puede calcular completo.`);
    return rows;
  }
  const asientos = await leerCompleto<Fila>("Ingreso I2 · candidatos del período", (d, h) => paginaI2(
    "Ingreso I2 · candidatos del período",
    supabase.from("journal_entries").select(columnas)
      .in("source", ["invoice", "invoice_reversal"])
      .gte("entry_date", rango.from).lte("entry_date", rango.to)
      .order("id", { ascending: true }).range(d, h)));
  const documentosIniciales = [...new Set([
    ...asientos.map(a => str(a.invoice_id)),
    ...facturas.filter(f => f.status === "anulada").map(f => f.id),
  ].filter(Boolean))];
  asientos.push(...await porIds("Ingreso I2 · asientos por documento", documentosIniciales,
    (ids, d, h) => supabase.from("journal_entries").select(columnas)
      .in("invoice_id", ids).in("source", ["invoice", "invoice_reversal"])
      .order("id", { ascending: true }).range(d, h)));
  asientos.push(...await porIds("Ingreso I2 · originales por vínculo",
    asientos.map(a => str(a.reverses_entry_id)).filter(Boolean),
    (ids, d, h) => supabase.from("journal_entries").select(columnas).in("id", ids)
      .order("id", { ascending: true }).range(d, h)));
  // Encuentra también reversos mal vinculados a otra factura, sin esconderlos
  // tras el filtro por invoice_id ni por estado/borrado/origen.
  asientos.push(...await porIds("Ingreso I2 · reversos por vínculo",
    asientos.filter(a => a.source === "invoice").map(a => str(a.id)),
    (ids, d, h) => supabase.from("journal_entries").select(columnas).in("reverses_entry_id", ids)
      .order("id", { ascending: true }).range(d, h)));
  const documentos = await porIds("Ingreso I2 · metadata documental",
    [...documentosIniciales, ...asientos.map(a => str(a.invoice_id)).filter(Boolean)],
    (ids, d, h) => supabase.from("invoices")
      .select("id, tenant_id, status, issued_at, currency, fx_rate, base_amount, fund_class, deleted_at")
      .in("id", ids).order("id", { ascending: true }).range(d, h));
  const lineas = await porIds("Ingreso I2 · líneas de los extremos", asientos.map(a => str(a.id)),
    (ids, d, h) => supabase.from("journal_lines").select("id, entry_id, account_id, debit, credit")
      .in("entry_id", ids).order("id", { ascending: true }).range(d, h));
  const cuentas: Fila[] = [];
  const solicitadas = new Set<string>();
  let pendientes = [...new Set(lineas.map(l => str(l.account_id)).filter(Boolean))];
  while (pendientes.length) {
    for (const id of pendientes) solicitadas.add(id);
    const lote = await porIds("Ingreso I2 · cuentas y ascendencia", pendientes,
      (ids, d, h) => supabase.from("accounts").select("id, tenant_id, code, type, parent_id")
        .in("id", ids).order("id", { ascending: true }).range(d, h));
    cuentas.push(...lote);
    pendientes = [...new Set(lote.map(c => str(c.parent_id))
      .filter(id => id && !solicitadas.has(id)))];
  }
  return { completo: true, documentos, asientos, lineas, cuentas };
}

/**
 * La cifra oficial de ingreso del período (ingreso-periodo.ts). El filtro va en
 * SQL por eficiencia y la regla lo repite en memoria. Trae también las
 * anuladas: no suman, pero una anulada en VES o CNY puede conservar su asiento
 * al nominal y vuelve «no comparable» el control (E1). `opts.mayor`:
 *  - un control ya calculado (`controlDelPeriodo`: Reportes y Dirección ya
 *    tienen los saldos del rango);
 *  - null para no leer el mayor;
 *  - sin pasar, se calcula con los saldos del mismo rango.
 */
export async function ingresoDelPeriodo(
  supabase: SupabaseClient,
  rango: RangoFechas,
  opts: { mayor?: ControlDelMayor | null } = {},
): Promise<IngresoPeriodo> {
  const facturas = await leerCompleto<FacturaDeIngreso>(
    "Ingreso del período · facturas",
    (d, h) =>
      supabase
        .from("invoices")
        .select("id, status, issued_at, currency, fx_rate, base_amount, fund_class, deleted_at")
        .is("deleted_at", null)
        .in("status", [...ESTADOS_DE_INGRESO, "anulada"])
        .gte("issued_at", rango.from)
        .lte("issued_at", rango.to)
        .order("id", { ascending: true })
        .range(d, h),
  );

  let mayor = opts.mayor;
  if (mayor === undefined) {
    const accounts = await listAccountsComplete(supabase);
    const balances = await accountBalances(supabase, { fromDate: rango.from, upToDate: rango.to }, accounts);
    mayor = await controlDelPeriodo(supabase, rango, accounts, balances);
  }
  const contexto = mayor == null ? undefined : await contextoDelIngreso(supabase, rango, facturas);
  return resumirIngreso(facturas, rango, mayor, contexto);
}

/**
 * Contabilidad › Reportes: P&L del período, balance general y de comprobación
 * al corte (= hasta) y la cifra oficial con el control del mismo período.
 */
export async function reportesDelLibro(
  supabase: SupabaseClient,
  rango: RangoFechas,
): Promise<ReportesDelLibro> {
  const accounts = await listAccountsComplete(supabase);
  const [delPeriodo, alCorte] = await Promise.all([
    accountBalances(supabase, { fromDate: rango.from, upToDate: rango.to }, accounts),
    accountBalances(supabase, { upToDate: rango.to }, accounts),
  ]);
  const ingreso = await ingresoDelPeriodo(supabase, rango, {
    mayor: await controlDelPeriodo(supabase, rango, accounts, delPeriodo),
  });
  return {
    rango,
    pnl: profitAndLoss(accounts, delPeriodo),
    balance: balanceSheet(accounts, alCorte),
    comprobacion: balanceDeComprobacion(accounts, alCorte, rango.to),
    ingreso,
  };
}

function saldoDeCuenta(
  accounts: Pick<Account, "id" | "code">[],
  saldos: AccountBalanceMap,
  code: string,
): SaldoDeCuenta | null {
  const a = accounts.find((x) => x.code === code);
  if (!a) return null;
  const s = saldos[a.id] ?? { debit: 0, credit: 0, balance: 0 };
  return { saldo: s.balance, debe: s.debit, haber: s.credit };
}

async function leerGastosDelCruce(supabase: SupabaseClient): Promise<GastoDelCruce[]> {
  const leer = (columnas: string) =>
    leerCompleto<Fila>("Por contabilizar · gastos", async (desde, hasta) => {
      // Mismo cliente de sesión y RLS que el resto del cruce. Se incluyen
      // anulados para detectar el caso inverso, sin cargar notas ni comprobantes.
      const respuesta = await supabase.from("expenses")
        .select(columnas)
        .order("id", { ascending: true })
        .range(desde, hasta);
      if (!respuesta.error && !Array.isArray(respuesta.data)) {
        throw new Error("Por contabilizar · gastos: respuesta de página ilegible.");
      }
      return respuesta;
    });
  let gastos: Fila[];
  try {
    gastos = await leer(COLUMNAS_GASTO + ", supplier_bill_id");
  } catch (e) {
    // Base anterior a la 0604: la columna no existe y el cruce sigue sin ella.
    if (e instanceof Error && /supplier_bill_id/i.test(e.message)) {
      gastos = await leer(COLUMNAS_GASTO);
    } else {
      throw e;
    }
  }

  return gastos.map((g) => {
    if (!g || typeof g.id !== "string" || !g.id
      || typeof g.tenant_id !== "string" || !g.tenant_id
      || typeof g.expense_code !== "string" || !g.expense_code
      || (g.scope !== "shipment" && g.scope !== "external" && g.scope !== "container")
      || typeof g.occurred_at !== "string" || typeof g.currency !== "string" || !g.currency
      || (g.deleted_at !== null && typeof g.deleted_at !== "string")
      || (typeof g.amount !== "number" && (typeof g.amount !== "string" || !g.amount.trim()))
      || !Number.isFinite(Number(g.amount))) {
      throw new Error("Por contabilizar · gastos: fila incompleta.");
    }
    return {
      tipo: "gasto",
      scope: g.scope,
      id: g.id,
      tenant_id: g.tenant_id,
      codigo: g.expense_code,
      fecha: fechaCaracas(g.occurred_at),
      ocurridoEn: g.occurred_at,
      version: g.updated_at,
      cuentaContable: g.account_id,
      montoUsd: g.amount_usd,
      metodo: g.method,
      moneda: g.currency,
      monto: Number(g.amount),
      vivo: g.deleted_at === null,
      supplier_bill_id:
        typeof g.supplier_bill_id === "string" && g.supplier_bill_id
          ? g.supplier_bill_id
          : null,
    };
  });
}

/**
 * Contabilidad › Por contabilizar: documentos sin asiento vivo, anulados con
 * asiento vivo y subdiario contra mayor. `saldos` son los saldos VIVOS (sin
 * rango) que la página ya leyó.
 */
export async function cuadreDelLibro(
  supabase: SupabaseClient,
  ctx: { accounts: Pick<Account, "id" | "code">[]; saldos: AccountBalanceMap; hoy: string },
): Promise<CuadreDelLibro> {
  const [facturas, recibos, cxp, pagos, gastos, asientos] = await Promise.all([
    // Sin borradores (no se asientan por diseño) y sin borradas.
    leerCompleto<Fila>("Por contabilizar · facturas", (d, h) =>
      supabase
        .from("invoices")
        .select("id, invoice_code, status, issued_at, currency, fx_rate, total_amount, paid_amount")
        .is("deleted_at", null)
        .in("status", [...ESTADOS_DE_INGRESO, "anulada"])
        .order("id", { ascending: true })
        .range(d, h),
    ),
    // Los anulados también: anular un recibo es `deleted_at` y la RLS de
    // SELECT no lo filtra (0470), así que se trae a propósito.
    leerCompleto<Fila>("Por contabilizar · recibos", (d, h) =>
      supabase
        .from("payment_receipts")
        .select("id, receipt_code, received_at, currency, amount, journal_entry_id, deleted_at, invoice_id, identified_at")
        .order("id", { ascending: true })
        .range(d, h),
    ),
    leerCompleto<Fila>("Por contabilizar · CxP", (d, h) =>
      supabase
        .from("supplier_bills")
        .select("id, bill_code, issue_date, currency, fx_rate, total_amount, paid_amount, status, journal_entry_id")
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(d, h),
    ),
    leerCompleto<Fila>("Por contabilizar · pagos a proveedor", (d, h) =>
      supabase
        .from("supplier_payments")
        .select("id, payment_code, paid_at, currency, amount, journal_entry_id, deleted_at")
        .order("id", { ascending: true })
        .range(d, h),
    ),
    leerGastosDelCruce(supabase),
    leerAsientosDelCruce(supabase),
  ]);

  const docs: DocumentoContable[] = [
    ...facturas.map((f) => ({
      tipo: "factura" as const,
      id: str(f.id),
      codigo: str(f.invoice_code),
      fecha: strOrNull(f.issued_at),
      moneda: str(f.currency),
      monto: num(f.total_amount),
      vivo: f.status !== "anulada",
    })),
    ...recibos.map((r) => ({
      tipo: "recibo" as const,
      id: str(r.id),
      codigo: str(r.receipt_code),
      fecha: strOrNull(r.received_at),
      moneda: str(r.currency),
      monto: num(r.amount),
      vivo: r.deleted_at == null,
      journal_entry_id: strOrNull(r.journal_entry_id),
    })),
    ...cxp.map((b) => ({
      tipo: "cxp" as const,
      id: str(b.id),
      codigo: str(b.bill_code),
      fecha: strOrNull(b.issue_date),
      moneda: str(b.currency),
      monto: num(b.total_amount),
      vivo: b.status !== "anulada",
      journal_entry_id: strOrNull(b.journal_entry_id),
    })),
    ...pagos.map((p) => ({
      tipo: "pago_proveedor" as const,
      id: str(p.id),
      codigo: str(p.payment_code),
      fecha: strOrNull(p.paid_at),
      moneda: str(p.currency),
      monto: num(p.amount),
      vivo: p.deleted_at == null,
      journal_entry_id: strOrNull(p.journal_entry_id),
    })),
    ...gastos,
  ];
  const vinculos: AsientoDelCruce[] = asientos.map((a) => {
    if (a.source !== "invoice" && a.source !== "invoice_reversal") {
      // Transporte legado completo; no aporta tenant para certificar un par.
      return {
        id: str(a.id),
        status: str(a.status),
        source: str(a.source),
        deleted_at: strOrNull(a.deleted_at),
        invoice_id: strOrNull(a.invoice_id),
        receipt_id: strOrNull(a.receipt_id),
        bill_id: strOrNull(a.bill_id),
        supplier_payment_id: strOrNull(a.supplier_payment_id),
        ...(a.source === "expense" && {
          tenant_id: typeof a.tenant_id === "string" ? a.tenant_id : undefined,
          expense_id: typeof a.expense_id === "string" ? a.expense_id : null,
          versionGasto: a.updated_at,
          deleted_at: a.deleted_at === null ? null : undefined,
        }),
        reverses_entry_id: strOrNull(a.reverses_entry_id),
      };
    }
    return {
      id: typeof a.id === "string" ? a.id : "",
      tenant_id: typeof a.tenant_id === "string" ? a.tenant_id : undefined,
      status: typeof a.status === "string" ? a.status : "",
      source: typeof a.source === "string" ? a.source : "",
      deleted_at: a.deleted_at === null ? null : typeof a.deleted_at === "string" ? a.deleted_at : undefined,
      invoice_id: typeof a.invoice_id === "string" ? a.invoice_id : null,
      receipt_id: strOrNull(a.receipt_id),
      bill_id: strOrNull(a.bill_id),
      supplier_payment_id: strOrNull(a.supplier_payment_id),
      reverses_entry_id: a.reverses_entry_id === null ? null : typeof a.reverses_entry_id === "string" ? a.reverses_entry_id : undefined,
    };
  });

  await verificarLineasDeGastos(supabase, gastos, vinculos);
  const porDocumento = asientosPorDocumento(docs, vinculos);
  // SDD-0562 · Solo los recibos que tocan 1.1.2 (con factura y, si se
  // identificaron, ya reclasificados): la definición canónica de la radiografía
  // (SDD-0559), por decisión del Director del 2026-10-19.
  const docsRecibo = docs.filter((d) => d.tipo === "recibo");
  const reclasificaciones = reclasificacionesPorRecibo(docsRecibo, vinculos);
  const filaRecibo = new Map(recibos.map((r) => [str(r.id), r]));
  const recibosNoUsdConAsiento = docsRecibo.filter((d) => {
    const r = filaRecibo.get(d.id);
    return reciboVuelveNoComparable({
      vivo: d.vivo,
      moneda: d.moneda,
      conFactura: strOrNull(r?.invoice_id) != null,
      identificado: strOrNull(r?.identified_at) != null,
      asientosCobro: porDocumento.get(`recibo:${d.id}`)?.vivos ?? 0,
      reclasificaciones: reclasificaciones.get(d.id) ?? 0,
    });
  }).length;

  return {
    fecha: ctx.hoy,
    documentos: cruzarDocumentosConAsientos(docs, vinculos),
    subdiario: cuadreSubdiario({
      fecha: ctx.hoy,
      facturas: facturas.map((f) => ({
        status: str(f.status),
        currency: str(f.currency),
        fx_rate: (f.fx_rate as number | null) ?? null,
        total_amount: num(f.total_amount),
        paid_amount: num(f.paid_amount),
        // El mismo cruce de «sin asiento»: asiento `invoice` vivo (decisión 7).
        asientoVivo: (porDocumento.get(`factura:${str(f.id)}`)?.vivos ?? 0) > 0,
      })),
      cxp: cxp.map((b) => ({
        status: str(b.status),
        currency: str(b.currency),
        fx_rate: (b.fx_rate as number | null) ?? null,
        total_amount: num(b.total_amount),
        paid_amount: num(b.paid_amount),
      })),
      recibosNoUsdConAsiento,
      mayorClientes: saldoDeCuenta(ctx.accounts, ctx.saldos, CUENTA_CLIENTES),
      mayorProveedores: saldoDeCuenta(ctx.accounts, ctx.saldos, CUENTA_PROVEEDORES),
    }),
  };
}

/**
 * El diario COMPLETO, sin el tope de 500 de la pantalla: solo asientos
 * asentados y vivos (así cuadra con el balance de comprobación al corte), una
 * fila por línea. `from`/`to` opcionales sobre `entry_date`.
 */
export async function leerDiarioCompleto(
  supabase: SupabaseClient,
  rango: RangoDelDiario,
): Promise<FilaDiario[]> {
  const [cabeceras, cuentas] = await Promise.all([
    leerCompleto<Fila>("Diario · asientos", (d, h) => {
      let q = supabase
        .from("journal_entries")
        .select("id, entry_code, entry_date, memo, source")
        .eq("status", "asentado")
        .is("deleted_at", null);
      if (rango.from) q = q.gte("entry_date", rango.from);
      if (rango.to) q = q.lte("entry_date", rango.to);
      return q.order("id", { ascending: true }).range(d, h);
    }),
    listAccounts(supabase),
  ]);

  const ids = cabeceras.map((c) => str(c.id));
  const { rows: lineas, complete } = await fetchAllByIds<Fila>(ids, (lote, d, h) =>
    supabase
      .from("journal_lines")
      .select("id, entry_id, account_id, debit, credit, line_memo")
      .in("entry_id", lote)
      .order("id", { ascending: true })
      .range(d, h),
  );
  if (!complete) {
    throw new Error(
      "Diario · líneas: la lectura supera el tope; el diario saldría incompleto.",
    );
  }

  const porAsiento = new Map<string, NonNullable<AsientoDelDiario["lines"]>>();
  for (const l of lineas) {
    const k = str(l.entry_id);
    const lista = porAsiento.get(k) ?? [];
    lista.push({
      id: str(l.id),
      account_id: str(l.account_id),
      debit: num(l.debit),
      credit: num(l.credit),
      line_memo: strOrNull(l.line_memo),
    });
    porAsiento.set(k, lista);
  }

  const asientos: AsientoDelDiario[] = cabeceras.map((c) => ({
    id: str(c.id),
    entry_code: str(c.entry_code),
    entry_date: str(c.entry_date),
    memo: strOrNull(c.memo),
    source: str(c.source) || "manual",
    lines: porAsiento.get(str(c.id)) ?? [],
  }));
  const mapaCuentas = new Map(cuentas.map((a) => [a.id, { code: a.code, name: a.name }]));
  return filasDelDiario(asientos, mapaCuentas);
}
