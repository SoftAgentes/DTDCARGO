# SDD-0687 - QA hidratada y senales de origen en Studio

## OBJETIVO ORIGINAL
Retomar b6f8e9261; comprobar las siete superficies hidratadas, con CSS y fuentes de producto, ambos temas y escritorio/movil, mediante servicios en memoria. Investigar report.amount normalizado y entregar evidencia y bloqueos reproducibles. Ampliaciones del coordinador: msg_9963f1a5f0b5 (dolar en vacio), msg_ca7e2af7a99c (renglones/reportes), msg_8d3d9d411b37 (Receivable tipado y TS focal).

Owner/sesion 54135a93-f062-41fd-91e6-28edfb4af073. Rama SoftAgentes/rebrand-0687-moneda-detalles-y-cobros, worktree Orca asignado; claim propio. Una sesion escritora, sin helpers.

## COMPLETADO
Commit de producto 53d60e56ae7d0428d3377012dcace898da7b297f; base b6f8e9261. Allowlist previa en seccion 17 de spec. No hay cambios de producto posteriores a ese commit.

1. Identificar vacio: eliminado el dolar literal, regresion de texto completo USD/CNY. Seleccion y confirmacion usan un saldo conocido obtenido por getInvoiceByCode real. Receivable tipado completo: stage al-dia, balanceUsd coherente con tasa ficticia, lastActivity y promiseDate null. Cliente Supabase real con fetch en memoria que exige GET, sin doble cast de Receivable o transporte.
2. Renglones: coerce de invoice-queries agrega senales opcionales precio/cantidad antes de num. Detalle oculta precio o total de linea si el origen no era interpretable. Valores canonicos de qty/unitPrice no cambian. Las entradas siguen usando linesToDraft/draftToLines, que no propagan el metadato a payloads.
3. Reportes: mapPaymentReportRow compartido conserva exactamente Number(row.amount ?? 0) y no recibe metadatos. Solo listInvoiceReports (lector Studio) agrega importeDisponiblePantalla antes de esa normalizacion. PaymentReportPantalla es extension opcional en Studio; lista del Portal y PaymentReport externo conservados. Fila y confirmacion de Studio consumen la senal.

## VALIDACION
PASO: TypeScript focal sobre ambos tests nuevos y sus dependencias transitivas, exit 0 sin diagnosticos. Config y comando en evidencia externa tsconfig.focal.json y validation.json. No fue typecheck general ni verify.
PASO: suite final de cinco archivos, 77 tests, maxWorkers=1, 105.21 s; incluye nuevas regresiones, invoice-queries, importes-presentacion-lectura y payment-reports del Portal. Hubo previamente 41 casos en cuatro archivos y 7 regresiones nuevas. El fixture de Receivable incompleto fue corregido antes de esta comprobacion final.
PASO: governance:check, components:check, docs:check y diff --check.
PASO: primera matriz 464/464 comprobaciones funcionales con SSR + hydrateRoot; cuatro monedas, claro/oscuro, 1440x1000 y 390x844, valido/cero/ausente/ilegible y estado vacio de Identificar. Usa CSS real; globals aun sin preprocesar en esta primera serie.
PASO: segunda matriz 200/200 con globals compilado por Tailwind/PostCSS ya instalado, source(none) para evitar exploracion masiva, CSS Studio/tokens completos y fuentes locales. Todas las rutas/monedas/temas/tamanos para caso valido; cero/ausente/ilegible en USD y vacio CNY. Se verifican importe conocido, seleccion, confirmacion, ausencia/zero, saldo y leyenda Bs. Ningun error recuperable de hidratacion, excepcion de browser ni intento de escritura en casos aceptados.
PASO: serie adicional 64/64, resultados definitivos en supplement.json; cubre cantidad ausente con precio valido, precio ausente, promesa y cambio de moneda; cuatro monedas/temas/tamanos. Lee los resultados y el recibo de cierre externo junto con este handoff. El primer acceso tras reiniciar el optimizador tuvo un timeout de navegacion de 6 s; se conserva en supplement-inicial.json y se repite solo ese caso sin modificar producto ni umbral.

## FUENTES Y EVIDENCIA
Directorio real: C:/Users/AKX generator/AppData/Local/DTD-rebrand-evidencia/0687-hidratado.
- server.cjs, fixture.jsx, client.jsx, services.js: arnes, mapeo de rutas y dobles en memoria; root.json fija checkout.
- run.cjs / results.json: primera serie. Los casos iniciados antes del commit registran b6f8e9261 con dirty tree; esos bytes de producto son los posteriormente commiteados en 53d60e56a, sin editar durante la serie.
- compile-css.cjs, globals.compiled.css, run-css.cjs / results-css.json: segunda serie sobre SHA 53d60e56a.
- supplement.cjs / supplement.json: casos separados de origen y acciones locales; no confirma ninguna mutacion.
- manifest.json: SHA candidato y actual, hashes SHA256 de fuentes, CSS, fuentes WOFF2, scripts y capturas; sourceClean verifica identidad de archivos de producto con 53d60e56a.
- validation.json: recibo de TS focal y suite; tsconfig.focal.json permite repetirlos.
- Capturas css-*.png son las de CSS compilado. extra-*-promise.png muestra Cobranza con Receivable completo y stage contractual; las primeras series tenian el typo al_dia en el arnes, que no modifica el saldo pero no sirve para aceptar color/texto de ese badge.

Se cargan los binarios Sora, Nunito Sans y JetBrains Mono del repo mediante @font-face y las mismas variables de lib/fonts.ts; document.fonts.load/check exige carga real antes de capturar. Los nombres de familia locales Fixture* solo identifican esos mismos archivos. Se conserva .studio-sys y estilos del producto. No se instalo nada; dependencies del principal por junction; cache final del arnes aislada en su directorio. Navegacion y servicios server son dobles, todas las mutaciones lanzan error y aumentan contador; red browser restringida a localhost. No DB real, credenciales, permisos, PDFs, impuestos, FX, payloads ni reglas financieras modificados.

### Rutas
| Superficie | Ruta producto / montaje focal |
|---|---|
| InvoiceDrawer | /studio/facturacion, editar; /fixture/InvoiceDrawer |
| InvoiceDetailClient | /studio/facturacion/F-DEMO, registrar pago; /fixture/InvoiceDetailClient |
| StudioInvoicePaymentReports | /studio/facturacion/F-DEMO, reportes y confirmacion; /fixture/StudioInvoicePaymentReports |
| detalle [code]/page | /studio/facturacion/F-DEMO; /fixture/detalle |
| CobranzaDrawer | /studio/cobranzas, abrir y registrar/promesa; /fixture/CobranzaDrawer |
| IdentifyPaymentDrawer | /studio/cobranzas, identificar; /fixture/IdentifyPaymentDrawer |
| PendingReportsNotice | /studio/cobranzas, aviso dentro de cobro; /fixture/PendingReportsNotice |

El arnes monta los componentes/pagina reales por rutas propias, con router/permisos en memoria; no valida middleware ni routing completo de Next ni acceso real.

## HALLAZGOS VISUALES ABIERTOS
1. Recorte de subtotal en detalle movil, ambos temas. Repro: /fixture/detalle?theme=light&currency=USD&scenario=missing a 390x844; tambien ocurre con valor valido/cero y otras monedas. En results-css.json hay 14 casos con seccion clientWidth 388 y scrollWidth 452. app/studio/(app)/facturacion/[code]/page.tsx mantiene grilla 1fr 80px 120px 120px y overflow hidden. La captura css-detalle-light-mobile-USD-missing.png deja ver precio pero recorta subtotal. Bloquea lectura completa de ese renglon en movil; la asercion monetaria sobre DOM no implica legibilidad visual. No se redisenio la tabla en esta tarea.
2. Modal de cobro de InvoiceDetailClient ajustado/desbordado al borde derecho en 390px: width min(460px,96vw) dentro de overlay con padding20. Repro /fixture/InvoiceDetailClient?theme=light&currency=VES&scenario=normal, abrir Registrar pago. Evidencia css-InvoiceDetailClient-light-mobile-VES-normal.png. Registrado como hallazgo de geometria, sin tocar layout compartido.

## ESCENARIOS DE NORMALIZACION RESTANTES
La ruta Studio estandar ya conserva la senal de report.amount null/ilegible/cero/valido. Un caller antiguo o construido por fuera que solo entregue mapPaymentReportRow(null) sin senal sigue siendo indistinguible de cero genuino: se conserva compatibilidad y no se altera el contrato del Portal. La suite demuestra que el mapper compartido no agrega la senal y que el numero canonico es identico en el lector Studio.

Las entradas del editor y la cantidad de linea siguen mostrando su valor canonico normalizado; no se ampliaron entradas ni presentacion de medidas. El total de linea si conoce invalidez de cantidad. Notas libres, promesa, tasas y creditos conservan reglas previas; los cambios nuevos no las reinterpretan ni calculan deuda.

## COMMITS / PR / HANDOFF AL DIRECTOR
Producto: 53d60e56a. Cierre posterior solo tests/documentacion. Sin push, PR, merge, limpieza de rama/worktree ni produccion. verify general NO EJECUTADO, reservado al turno Portal. La spec global no se marca done. Impacto documental: allowlist SDD y este handoff; no se crean reglas.

Pendientes de integracion: revision independiente en SHA final, turno general del Portal y decision sobre los dos hallazgos visuales. La presente tarea entrega QA y bloqueos reproducibles; no acepta visualmente el detalle movil completo.
