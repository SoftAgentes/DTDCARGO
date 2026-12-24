import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { canAccessModule } from "../../lib/studio/rbac";
import { KPI_CATALOG } from "../../lib/studio/dashboard/dashboard-catalog";

// SDD-0357: inventario de llamadas literales, NO autorización genérica ni
// análisis de flujo. Nuevos callers requieren revisión de su guard y su tenant.
const BASELINE = {
  // SDD-0720: +1 archivo y +2 lecturas. `leerPreordenes` y `leerResumenOperativo`
  // (conteo) leen `invoices` con el admin client de la API de lectura, detrás de
  // la llave `dtd_ro_` con scope `preorders:read` o `reports:read` (rol viewer,
  // sin escritura ni administración). Tenant explícito de la fila de la llave;
  // nunca se acepta del cliente. Sólo `status = 'borrador'`, `deleted_at is null`
  // y columnas de identidad: sin montos, moneda, pagos ni líneas (facturación
  // sigue fuera del alcance de esta cuenta).
  "lib/studio/api-lectura/queries.ts": 2,
  // SDD-0574 adenda: 3 lecturas acotadas (directa por shipment_id, lote por id,
  // líneas por shipmentCode). Sesión/RLS, tenant explícito de getStudioAccess;
  // reports + accounting/admin + moduleViewDenial(invoices) antes de consultar.
  // No montos; dedupe por invoice.id; lectura parcial o sin permiso = no verificable.
  "lib/studio/reports/container-coverage-queries.ts": 3,
  "app/portal/(app)/facturas/[code]/reportar/actions.ts": 1,
  "app/studio/(app)/cobranzas/actions.ts": 1,
  "app/studio/(app)/cobranzas/recibo/[code]/page.tsx": 1,
  // SDD-0718: +2 archivos y +4 lecturas, todas con el cliente de SESIÓN bajo `invoices_accounting_select`
  // (0414, accounting/admin del propio tenant), nunca el admin client, y detrás de
  // `moduleEditDenial(supabase, "invoices")` y `rolFacturaExc0674` al tope de cada acción:
  //   · `facturar-actions.ts` (1): `emitirPreordenesExc0674Action` lee `id, write_version` de las pre-órdenes
  //     a emitir para negarse si cambiaron desde la previsualización. Decide el mensaje, no la autoridad: la
  //     RPC 0569 revalida rol, tenant, lista y estado `borrador`.
  //   · `preorden-actions.ts` (3): `leerFilas` (la pre-orden que se previsualiza y la que se guarda, en
  //     borrador y del tenant), la guarda de «una sola pre-orden viva por cliente y contenedor» de
  //     `crearPreordenExc0674Action` (solo `id`) y la relectura del `id` de la pre-orden recién creada por su
  //     código. Las escrituras van SOLO por `updateInvoice` y `createInvoice` de Facturación.
  "app/studio/(app)/embarques/facturar-actions.ts": 1,
  "app/studio/(app)/embarques/preorden-actions.ts": 3,
  // SDD-0465: +1 por la lectura previa de `softDeleteInvoice` (id, status,
  // invoice_code, deleted_at), detrás de moduleEditDenial("invoices") y con el
  // cliente de sesión bajo RLS; decide el mensaje antes del UPDATE condicionado.
  // SDD-0487: +1 en `lookupInvoiceBillingOptions`, que lee sólo `bill_to_kind`
  // del borrador que se edita, con el cliente de sesión bajo RLS
  // (`invoices_accounting_select`: accounting/admin del tenant).
  // Adenda propuesta SDD-0488: −1. El código y saldo del cobro manual los
  // consulta el adaptador acotado por sesión y factura indicado más abajo.
  "app/studio/(app)/facturacion/actions.ts": 11,
  // SDD-0496: −1. El UPDATE final de `applyReferralCredit` (paid_amount +
  // status del abono no monetario) pasó a `apply_referral_credit` (0471), que
  // toma la factura FOR UPDATE. Queda SÓLO la lectura previa de `invoiceId`
  // (:425), con el cliente de sesión bajo RLS y detrás de
  // moduleEditDenial("accounting") (:393): decide el mensaje de error, no la
  // autoridad — la RPC revalida cliente, estado, moneda, compra nueva y saldo
  // bajo el lock.
  "app/studio/(app)/fidelizacion/actions.ts": 1,
  "lib/portal/portal-legal-queries.ts": 3,
  "lib/portal/portal-queries.ts": 2,
  // SDD-0734: +1 archivo y +1 lectura. `leerFacturasVivas` detecta la factura
  // emitida del principal (estados emitida/parcial/pagada/vencida, no borrador
  // ni anulada) para mostrar el monto real y ocultar el estimado en los
  // detalles de compra y envío del Portal. Revisión del contrato:
  //   · tenant/cliente: cliente ADMIN con filtros EXPLÍCITOS por `tenant_id` y
  //     `client_markbox` del principal de sesión (`deleted_at is null`), nunca
  //     ids ni filtros recibidos del navegador;
  //   · uso: sólo lectura; la factura sólo decide si hay monto real y se pinta
  //     código, estado, moneda, total y tasa de la propia factura del cliente,
  //     con enlace a su detalle. No escribe ni cambia saldos;
  //   · sin factura viva el estimado se calcula aparte y queda rotulado como
  //     «Estimado», sin tocar `invoices`, estado de cuenta ni facturación.
  "lib/portal/precio-estimado.ts": 1,
  // SDD-0560: +1 archivo y +1 lectura. `leerFacturas`, del asistente de borrado
  // de embarques, lee `id, invoice_code, status, paid_amount` de las facturas
  // vivas y no anuladas de UN embarque (el predicado de la guarda `invoices` de
  // la 0476). Revisión del contrato:
  //   · candado: sólo la llaman `leerPlanDeBorradoAction` y
  //     `ejecutarPasoDeBorradoAction`, con `capabilityDenial(…, "delete_shipments")`
  //     (admin) al tope, antes de leer nada;
  //   · tenant: cliente de SESIÓN bajo `invoices_accounting_select` (0414,
  //     accounting/admin del propio tenant); nunca el admin client;
  //   · uso: decide qué paso ofrecer, no la autoridad: la lista tiene que cuadrar
  //     con el conteo de la RPC de la 0476 y cada paso lo revalida la acción de
  //     Facturación. Al cliente cruza sólo el código y el estado.
  "lib/studio/borrado/asistente-servidor.ts": 1,
  // SDD-0496: aquí estaba `lib/studio/accounting/referral-credit-posting.ts`: 2.
  // SALE del inventario. `revertReferralCreditsForInvoice` leía la factura y le
  // escribía el pagado con guard optimista y relectura; las dos cosas pasaron a
  // `revert_referral_credits` (0471). El módulo ya no nombra `invoices`: sólo
  // llama a la RPC con el cliente del usuario y anula los asientos con el admin
  // client. NO confundir con `lib/studio/fidelizacion/referral-credit-queries.ts`,
  // de abajo, que es otro archivo y al que la 0495 le SUMÓ una lectura.
  // SDD-0488: −4. Las escrituras de la factura al cobrar, identificar y anular
  // pasaron a las RPC de 0467, y la anulación ya no lee la factura. Quedan las
  // dos lecturas previas del cobro y de la identificación (sólo mensajes).
  "lib/studio/collections-actions.ts": 2,
  // Adenda propuesta SDD-0488: +1. Código y saldo vigente de una sola factura
  // con cliente de sesión (RLS 0414) y tenant explícito. Cobranzas y Facturación
  // aplican el gate de vista para saldo y de edición para la comprobación previa
  // al cobro. El recibo se confirma aparte y la RPC vuelve a autorizar y validar.
  "lib/studio/collections/cobro-manual-servidor.ts": 1,
  // SDD-0557: +1 archivo y +2 lecturas, las dos de solo lectura con el cliente
  // de SESIÓN bajo `invoices_accounting_select` (0414, accounting/admin del
  // propio tenant); nunca el admin client.
  //   · `ingresoDelPeriodo` lee `status, issued_at, currency, fx_rate,
  //     base_amount, fund_class, deleted_at` de las facturas del período: es
  //     la cifra oficial de ingreso. Sus callers están detrás de su candado:
  //     Contabilidad (layout, `accounting`), Reportes (layout, `reports`) y
  //     Dirección (página admin-only). Al cliente cruzan solo sumas y conteos.
  //   · `cuadreDelLibro` lee código, estado, fecha, moneda y montos de las
  //     facturas no borrador para «Por contabilizar» (Contabilidad, layout
  //     `accounting`). Al cliente cruzan código, fecha, moneda y monto; sin
  //     nombre ni RIF del cliente.
  // SDD-0573 I2: +1 metadata por IDs fuera de emisión en contextoDelIngreso,
  // llamado siempre por ingresoDelPeriodo con mayor (también precalculado).
  // Sesión/RLS, tenant en documentos/headers/cuentas y validación relacional;
  // layouts accounting/reports y Dirección admin-only. Sólo agregados al cliente.
  "lib/studio/accounting/libro-control-queries.ts": 3,
  // SDD-0572: −1 al eliminar latestVesFxRate (display desde facturas).
  // Revenue conserva cliente de sesión, candados de Costing y RLS del tenant.
  // El display usa ultimaTasa/fx_rates con ese mismo cliente, nunca admin.
  "lib/studio/costing/queries.ts": 1,
  "lib/studio/dashboard/dashboard-kpi-queries.ts": 1,
  // SDD-0661: +1 archivo y +1 lectura. `leerMontosDeContenedores` (Embarques
  // por contenedor) lee `shipment_id, currency, total_amount, paid_amount,
  // status` de las facturas vivas (`deleted_at is null`) y no anuladas de los
  // embarques que van en un contenedor, para «Por cobrar» y «Cobrado».
  // Revisión del contrato:
  //   · candado: la llama SOLO `app/studio/(app)/embarques/page.tsx`, y solo si
  //     el rol es accounting o admin Y `moduleViewDenial(…, "invoices")` deja
  //     pasar. Sin eso no se consulta y la prop `montos` no existe;
  //   · tenant: cliente de SESIÓN bajo `invoices_accounting_select` (0414,
  //     accounting/admin del propio tenant); nunca el admin client;
  //   · uso: solo lectura; al cliente cruzan sumas por embarque (facturas,
  //     por cobrar, cobrado, cuántas en otra moneda), sin código, id, cliente
  //     ni RIF de la factura.
  "lib/studio/embarques-contenedores-queries.ts": 1,
  // SDD-0674 · regla transitoria EXC-0674 («Facturar» en Embarques, contenedor
  // 64): +0 llamadas y ninguna excepción de rol. Facturan y ven el monto solo
  // accounting y admin, los mismos de la 0414 (Sam, 2026-11-18: «El rol
  // operaciones no factura y tampoco ve los valores.»). No se lee `invoices`
  // con un literal:
  //   · Embarques lee `exc0674_contenedores` y `exc0674_facturas` (migr 0564;
  //     RLS accounting/admin del tenant) y la RPC `exc0674_facturar` (security
  //     definer, accounting/admin) crea y emite;
  //   · `reporteSinFacturar` (0574) lee la vista `exc0674_envios_cubiertos`
  //     (security_invoker sobre invoices: la RLS 0414 manda), con código y
  //     estado, sin montos;
  //   · candado: `rolFacturaExc0674(role)` en `app/studio/(app)/embarques/page.tsx`
  //     y en `facturar-actions.ts`; el contrato de la RPC y la vista está
  //     congelado en lib/studio/__tests__/exc0674.migration.test.ts.
  // Si una versión futura lee `invoices` para esto, entra aquí con su número.
  // SDD-0690 · EXC-0674 ampliada a pre-orden («Facturar» emite el borrador y
  // «Facturar todo»): +0 llamadas literales desde la migración. La RPC
  // `exc0674_emitir_borradores` (migr 0569; security definer, accounting/admin
  // del tenant) lee y emite los borradores dentro de la base y deja el rastro
  // en `exc0674_facturas` con `origen_monto = 'borrador'`. Si la pantalla lee
  // `invoices` para listar las pre-órdenes, ese caller entra aquí con su número
  // y su candado (rol accounting/admin y moduleViewDenial de `invoices`).
  // SDD-0495: +1 por `strandedReferralCredits`, que mira si las facturas donde
  // se aplicó un crédito de referido quedaron 'anulada' (el crédito varado que
  // avisa la pantalla de Fidelización).
  //
  // En SDD-0495 era el único caller que leía con el CLIENTE ADMIN (SDD-0576
  // incorpora abajo el readback acotado de Warehouse), y la
  // razón es este mismo contrato: al exigir revisar «el guard y el tenant»
  // apareció que `invoices_accounting_select` (migr 0414) niega el SELECT a
  // `commercial` y `support`, que son justo los roles de esa pantalla — con el
  // cliente de sesión el aviso devolvía cero filas y no se pintaba nunca. La
  // matriz de módulos de `rbac.ts` y la RLS de la tabla NO dicen lo mismo.
  //
  // Candados, decididos por el Director el 2026-09-20: `tenant_id` explícito en
  // la query, resuelto por la base con `get_user_tenant_id` y nunca recibido del
  // llamador (sin sesión no se consulta nada); los ids salen de `referrals` del
  // propio tenant, re-filtrados antes de ir al admin; se pide sólo `id`; y al
  // cliente cruza únicamente el bit derivado, sin código, id, monto ni estado de
  // factura. Los tres candados tienen prueba y mutante en
  // `lib/studio/fidelizacion/__tests__/stranded-referral-credits.test.ts`.
  //
  // Seguimiento declarado en la SDD-0495: una RPC `security definer` que
  // responda «de estos ids, cuáles están anuladas en mi tenant» es la forma
  // correcta y quita el admin de acá. Exige migración y OK nominal de Sam.
  "lib/studio/fidelizacion/referral-credit-queries.ts": 2,
  "lib/studio/fiscal/queries.ts": 1,
  // SDD-0487: `domicilioFiscalSellado` lee sólo `client_fiscal_address` de una
  // factura ya autorizada por su caller, con el cliente de sesión bajo RLS: el
  // PDF del Studio (canAccessModule(role, "invoices") + getInvoiceByCode) y el
  // del Portal (getMyInvoiceForPrincipal + «invoices portal self read»).
  "lib/studio/invoice-client-doc.ts": 1,
  "lib/studio/invoice-queries.ts": 3,
  // SDD-0558: aquí estaba `lib/studio/kommo-contact-status.ts`: 1. SALE del
  // inventario. El job de Kommo leía las facturas de los clientes vinculados
  // con el cliente ADMIN y sumaba el saldo en TS; ahora lo pide a
  // `client_outstanding` (0492), la definición única del saldo por cliente, por
  // `listClientOutstanding` en `client-queries.ts`. No nombra `invoices`.
  "lib/studio/payment-queries.ts": 1,
  // SDD-0574: +1 archivo y +1 lectura. `reporteSinFacturar` («Embarques sin
  // facturar», 4.5 del plan contable) lee `id, invoice_code, shipment_id,
  // client_markbox, status` de las facturas vivas de un lote de envíos, para
  // saber qué recepción ya tiene factura fiscal. Revisión del contrato:
  //   · candado: la llaman SOLO dos server components — la página del reporte,
  //     bajo el layout de Reportes (`requireModuleView("reports")`: accounting
  //     + admin), y Dirección (`requireModuleView("direccion")` + rol admin);
  //   · tenant: cliente de SESIÓN bajo `invoices_accounting_select` (0414,
  //     accounting/admin del propio tenant); nunca el admin client;
  //   · uso: solo lectura (ni escribe `invoices` ni toca `lib/studio/accounting`);
  //     decide «facturada / pre-factura / sin factura» por envío y Shipping Mark.
  //     Al cliente cruza el código de la pre-factura, nunca montos de factura.
  // Columnas avisadas a la sesión «Contabilidad» el 2026-10-20 (pedido del Director).
  "lib/studio/rate-snapshots/sin-facturar.ts": 1,
  "lib/studio/renditions/queries.ts": 3,
  // SDD-0736: +1 archivo y +2 lecturas. `leerFacturas` (P&L por contenedor y
  // Aging CxC/CxP) lee columnas de identidad, montos y fechas de facturas vivas
  // (`deleted_at is null`), y `resolverOrigenesAsiento` lee solo `invoice_code`
  // de la factura enlazada al asiento para el drill-down. Revisión del contrato:
  //   · candado: todas las páginas y rutas PDF de Reportes contables exigen
  //     `requireModuleView("reports")` (accounting + admin) y
  //     `denegacionLecturaReportesContables` antes de consultar;
  //   · tenant: cliente de SESIÓN bajo `invoices_accounting_select` (0414;
  //     accounting/admin del propio tenant); nunca el admin client;
  //   · uso: solo lectura; el P&L/aging agrega y muestra documentos del propio
  //     tenant y el detalle de asiento muestra el código de la factura origen.
  // SDD-0757: +2 lecturas en este archivo al unificar la central en el Módulo
  // Reportes: `consultarPosicionIva` (ventas emitidas del rango por
  // `created_at`) y `consultarFacturadoContraCobrado` (facturas vivas por
  // `issued_at ?? created_at`). Mismo candado de las páginas/PDF de Reportes
  // contables, cliente de SESIÓN bajo RLS y solo lectura.
  "lib/studio/reports/contables/queries.ts": 4,
  // SDD-0757: −2 lecturas aquí. `cashflowReport` e `ivaPosition` dejaron de
  // leer `invoices` directamente: ahora delegan en los lectores del módulo
  // (`consultarFacturadoContraCobrado` y `consultarPosicionIva`) de la entrada
  // anterior. Quedan las 2 lecturas de revenue por `shipment_code` y del
  // constructor de facturas, con el mismo cliente de sesión/RLS.
  "lib/studio/reports/queries.ts": 2,
  // SDD-0576: cliente ADMIN ya recibido por el motor Warehouse, detrás de sus
  // gates y de RPC outcome=invoiced con UUID válido. Solo si issued_at está
  // AUSENTE: select id/tenant_id/issued_at de esa factura, tenant confiable y
  // deleted_at IS NULL; limit 2 detecta ambigüedad, se exige exactamente 1 fila
  // coherente y calendario válido. Error no habilita poster, reloj ni otra RPC.
  // No cambia el guard/RLS ni autoriza lecturas generales de facturas.
  // SDD-0731: +1 lectura (→ 2) en `bloqueoPorPreordenOFacturaVigente`, ANTES
  // de la RPC `sales_order_claim_and_invoice`, con el mismo cliente ADMIN que ya
  // usaba el motor legado. Lee solo `id, invoice_code, status` de facturas vivas
  // no anuladas del tenant con `shipment_id` de los embarques del cliente; su
  // resultado solo decide si NO se emite (fail-closed si la lectura falla).
  // Nunca escribe ni manda datos al navegador. La RPC 0128 no se toca.
  "lib/studio/sales-orders/actions.ts": 2,
};

function filesUnder(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name);
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

// SDD-0486: lectura en paralelo con tope. Leer los ~1.600 archivos uno por uno
// sumaba la latencia de cada apertura (en Windows, el escaneo del antivirus). Con 32
// lecturas a la vez, la lectura baja de ~2 s a ~0,6 s con la máquina quieta.
async function readAll(paths, limit = 32) {
  const sources = new Array(paths.length);
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < paths.length) {
      const i = next++;
      sources[i] = await readFile(paths[i], "utf8");
    }
  }));
  return sources;
}

// SDD-0486: un literal cuyo valor es "invoices" aparece tal cual en el fuente, salvo
// que use escapes (`"invo\x69ces"`, continuación de línea), y entonces lleva una barra
// invertida. Un archivo sin ninguna de las dos cosas no puede sumar llamadas, así que
// no hace falta parsearlo. El conteo no cambia. Solo se parsean ~360 de ~1.600 archivos.
function mayCallInvoices(source) {
  return source.includes("invoices") || source.includes("\\");
}

function invoiceCalls(source) {
  // Sin punteros al padre: el recorrido usa forEachChild y no los necesita.
  const ast = ts.createSourceFile("source.tsx", source, ts.ScriptTarget.Latest, false);
  let count = 0;
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const method = ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : ts.isElementAccessExpression(callee) && ts.isStringLiteralLike(callee.argumentExpression)
          ? callee.argumentExpression.text
          : null;
      const arg = node.arguments[0];
      if (method === "from" && arg && ts.isStringLiteralLike(arg) && arg.text === "invoices") count++;
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return count;
}

describe("SDD-0357 · frontera de lectura de facturas", () => {
  // L07, ronda 3: tope propio de 60 s. La prueba lee unos 1.600 módulos y, bajo la
  // carga de `pnpm verify`, tardó 22,4 s y 20,8 s contra el tope global de 20 s. En
  // la suite completa local llegó a 92 s (SDD-0486). La lectura en paralelo y el
  // prefiltro la bajan de ~5,6 s a ~1,5 s con la máquina quieta. El inventario
  // exigido no cambia.
  it("congela el inventario de callers de producción sin contar comentarios o fixtures", async () => {
    const paths = ["app", "lib", "supabase/functions"]
      .flatMap((root) => filesUnder(resolve(root)))
      .filter((path) => /\.[cm]?[jt]sx?$/.test(path) && !/(__tests__|\.test\.|\.spec\.)/.test(path));
    const sources = await readAll(paths);
    const actual = {};
    paths.forEach((path, i) => {
      const count = mayCallInvoices(sources[i]) ? invoiceCalls(sources[i]) : 0;
      if (count) actual[relative(process.cwd(), path).replaceAll("\\", "/")] = count;
    });
    expect(actual).toEqual(BASELINE);
    // SDD-0496: 19 → 18 archivos. Sale `referral-credit-posting.ts` entero.
    // SDD-0560: 18 → 19. Entra `lib/studio/borrado/asistente-servidor.ts`.
    // SDD-0557: 19 → 20. Entra `lib/studio/accounting/libro-control-queries.ts`.
    // SDD-0558: 20 → 19. Sale `lib/studio/kommo-contact-status.ts` entero.
    // SDD-0574: 19 → 20. Entra `lib/studio/rate-snapshots/sin-facturar.ts`.
    // SDD-0576: 20 → 21 por el readback de fecha persistida de Warehouse.
    // SDD-0661: 21 → 22. Entra `lib/studio/embarques-contenedores-queries.ts`.
    // SDD-0718: 22 → 24. Entran `embarques/facturar-actions.ts` y `embarques/preorden-actions.ts`.
    // Adenda propuesta SDD-0488: 24 → 25. Entra el adaptador del cobro manual.
    // SDD-0574 adenda: +1 lector de cobertura por contenedor.
    // SDD-0720: 26 → 27. Entra el lector de la API de solo lectura.
    // SDD-0734: 27 → 28. Entra `lib/portal/precio-estimado.ts` (factura emitida
    // del principal para mostrar el monto real y ocultar el estimado).
    // SDD-0736: 28 → 29. Entra `lib/studio/reports/contables/queries.ts`
    // (P&L por contenedor y Aging CxC/CxP con drill-down, SDD-0736).
    expect(Object.keys(actual)).toHaveLength(29);
    // El total va aparte del mapa a propósito: si alguien «arregla» el mapa
    // moviendo una llamada de un archivo a otro, el mapa vuelve a cuadrar y
    // este número no.
    // SDD-0495: 44 → 45 por la lectura de `strandedReferralCredits`.
    // SDD-0496: −3 sobre eso (−1 en fidelizacion/actions, −2 al salir
    // referral-credit-posting), las tres a las RPC de la 0471. Los dos cambios
    // tocan archivos DISTINTOS y no se solapan: la lectura que sumó la 0495
    // está en `fidelizacion/referral-credit-queries.ts`, y ninguna de las tres
    // que quité está ahí. Número recalculado sobre el árbol fusionado, no
    // deducido de la aritmética.
    // SDD-0560: 42 → 43 por la lectura de `leerFacturas` (asistente de borrado).
    // SDD-0557: 43 → 45 por `ingresoDelPeriodo` y `cuadreDelLibro`.
    // SDD-0558: 45 → 44. La lectura de Kommo pasó a la 0492; recalculado sobre
    // origin/main bb6bb3e4 con la 0555, la 0556, la 0557 y la 0560 ya fusionadas.
    // SDD-0574: 44 → 45 por la lectura de `reporteSinFacturar`.
    // SDD-0573 I2: una lectura literal de metadata adicional, mismas 20 rutas del compuesto.
    // SDD-0572: 46 → 45, solo sale la lectura de display latestVesFxRate.
    // SDD-0576: 45 → 46, exclusivamente issued_at ausente tras emisión real.
    // SDD-0661: 46 → 47 por `leerMontosDeContenedores` (Embarques por contenedor).
    // SDD-0718: 47 → 51, las cuatro lecturas de Embarques de arriba (1 + 3).
    // SDD-0574 adenda: +3 lecturas con sesión, tenant y guard de invoices.
    // SDD-0720: 54 → 56, las dos lecturas de la API de solo lectura.
    // SDD-0731: 56 → 57, la guarda del motor legado frente a pre-órdenes del contenedor.
    // SDD-0734: 57 → 58, detección de factura emitida en el Portal (precio estimado).
    // SDD-0736: 58 → 60, las dos lecturas de Reportes contables (P&L/aging y código de factura del asiento).
    // SDD-0757: 60 → 60, sin altas ni bajas: las dos lecturas de Posición IVA y
    // Facturado contra cobrado se movieron de `reports/queries.ts` a
    // `reports/contables/queries.ts` al unificar la central en el módulo.
    expect(Object.values(actual).reduce((sum, count) => sum + count, 0)).toBe(60);
  }, 60_000);

  it("reconoce llamadas literales y no confunde ejemplos o comentarios con código", () => {
    expect(invoiceCalls(`// db.from("invoices")
      const example = 'db.from("invoices")';
      db.from("clients"); db.from("invoices"); db["from"]('invoices');
    `)).toBe(2);
  });

  it("el prefiltro deja pasar todo archivo que pueda llamar a invoices, también con escapes", () => {
    // Ninguno contiene la palabra tal cual: sólo la barra invertida los delata.
    for (const source of ['db.from("invo\\x69ces")', 'db["fr\\u006fm"]("\\u0069nvoices")', 'db.from("invo\\\nices")']) {
      expect(source).not.toContain("invoices");
      expect(invoiceCalls(source)).toBe(1);
      expect(mayCallInvoices(source)).toBe(true);
    }
    expect(mayCallInvoices('db.from("clients"); db.from(`payments`)')).toBe(false);
  });

  it("mantiene los cuatro widgets financieros detrás del candado invoices", () => {
    for (const id of ["monthRevenue", "invoicesDue", "pendingCollect", "avgTicket"]) {
      expect(KPI_CATALOG.find((kpi) => kpi.id === id)?.module).toBe("invoices");
    }
    for (const role of ["commercial", "operations", "warehouse", "support", "marketing"]) {
      expect(canAccessModule(role, "invoices", { [`${role}:invoices`]: { view: true, edit: true } })).toBe(false);
    }
    expect(canAccessModule("accounting", "invoices")).toBe(true);
    expect(canAccessModule("admin", "invoices")).toBe(true);
  });
});
