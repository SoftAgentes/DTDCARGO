# SDD-0687: detalles, cobros e identificacion

## OBJETIVO ORIGINAL
Fases 3/4 de SDD-0687, base 94f284768; solo pantalla. Owner/sesion: 54135a93-f062-41fd-91e6-28edfb4af073. Rama SoftAgentes/rebrand-0687-moneda-detalles-y-cobros; worktree Orca asignado, claim adquirido.

## COMPLETADO
Allowlist previa en seccion 16 de spec. Las siete superficies usan formatoImportePantalla. USD sigue contrato venezolano; otras monedas conservan contrato existente en-US con codigo. NumericInput agrega CNY/USDT, conserva USD/EUR/VES y reserva espacio para codigo. Entradas de precio, cobro y promesa usan moneda de factura.

Procedencia comprobada: lineas, base, IVA, total y saldo pertenecen a invoice.currency (calcInvoiceTotals no convierte); cobro/promesa pertenecen a la misma factura; recibos usan r.currency; identificacion exige igualdad de moneda mediante filtro existente; reportes usan report.currency; creditos de referido rewardUsd y su suma son USD aunque factura sea otra moneda. Notas de gestion siguen siendo texto libre; no se interpretan ni reescriben sus cifras. Tasa es unidades de moneda por USD y no es un importe: no se pasa al formateador monetario ni se modifica su raw/payload.

Senales opcionales antes de coaccion en query: base/IVA ademas de total/pagado; importe de recibos y suma de reportes. Cero original permanece cero; normalizado invalido se presenta no disponible. Equivalentes y estado Pagada derivado se ocultan cuando no hay origen valido; se conserva estado persistido. Leyenda referencial sigue la visibilidad de equivalentes.

No se tocaron recibo/papel, PDF, enlaces externos, mensajes de WhatsApp, acciones, FX ni IVA. Pagina de detalle es UI y enlaza PDF separado: no comparte plantilla impresa. Enlaces a recibos conservados literalmente.

## VALIDACION
PASO: 88 casos en seis archivos (NumericInput, importe-pantalla, dos InvoiceDrawer, anulacion y PendingReportsNotice); posteriormente 34 casos de helper/senales y lectura. Corridas seriales, maxWorkers=1. Dependencias existentes del principal mediante junction local ignorada node_modules; sin instalar.
PASO: fixture independiente del Director para Identificar, render real jsdom y seleccion cliente/factura USD/VES/CNY/USDT, excluye otra moneda, cero invocaciones de identifyPayment. Baseline 94f284768 del Director y candidato local; el fixture original omitia total/paid de invoice, por lo que la copia candidata se completo con valores coherentes para validar saldo.
PASO: detalle.cjs del Director usa getInvoiceByCode y pagina reales con transporte ficticio y tasa valida: cero real conserva Pagada/equivalente; null/texto invalido muestran no disponible y ocultan derivados. Director tambien verifico pagado/base ausentes. Sin DB real.
PASO: governance:check, components:check, docs:check y diff --check.
FALLO: tsc global solo por errores fuera de alcance shipment-data-panel-cifras.test.tsx:108/109 (Element/HTMLElement), qa-conjunto-escape.test.tsx:16 (pending requerido). Sin diagnosticos en candidato.
NO EJECUTADO: verify general/build por turno Portal reservado.
Evidencia local en LOCALAPPDATA/DTD-rebrand-evidencia/0687-identificar-moneda-director: JSON baseline/candidato y candidato-claro.png/candidato-oscuro.png. Capturas inspeccionadas, DOM real serializado del drawer con CSS minimo sintetico: sirven para lectura monetaria, no equivalen a QA visual del tema completo de Studio. Script candidato-visual.cjs y panels.html conservados fuera de Git. Intento inicial de screenshot fallo por resolucion de playwright; separado en proceso usando @playwright/test existente paso.
Comparacion canonica: tests verifican raw 1234,50, hidden y FormData 1234.5 en cinco monedas; logica de seleccion y calculo sin cambios en diff, sin envio real.

## COMMITS / PR / BRANCH
Commit local de esta entrega; sin push, PR, merge ni produccion. Spec global sigue approved.

## PENDIENTES DE ESTA TAREA
Revision independiente sobre SHA exacto y verify general del Portal. Evidencia visual completa con CSS real y matrices de todos los drawers queda para QA integrada; capturas actuales solo cubren Identificar sintetico.

## FUERA DE ALCANCE DETECTADO
Valores imposibles de distinguir tras normalizacion: unitPrice/qty de lineas usan num y pierden null/texto antes de pantalla; report.amount en lib/portal/payment-report-queries.ts usa Number(row.amount ?? 0), por lo que null ya es cero en StudioInvoicePaymentReports. Se reportan sin ampliar query Portal ni calculos. Creditos rewardUsd pueden llegar normalizados desde su query; no se amplian sin evidencia focal. Promesa existente mantiene numOrNull (null significa opcional ausente) y no se reinterpretan notas libres. Errores tsc anteriores ajenos a alcance.

## HANDOFF AL DIRECTOR
Aplicar revision y QA integrada, mantener fronteras de publicacion. Impacto documental: spec allowlist y este handoff; sin nuevas reglas. Clasificacion: cumplimiento monetario en superficies modificadas, no aplica a papel/PDF, limites de cobertura anteriores explicitados. Cerebro pull --ff-only fallo por historia divergente; no se cambio historia ajena.
