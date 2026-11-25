# CSV comercial: tasa sin p?rdida de escala

Owner: f9a68a7b-89f7-47d0-baed-e59bc8e6d420.
Rama: SoftAgentes/rebrand-0687-csv-tasa-precision.
Base: ab49993d8200c97b9eb706ae56526e9ca3ec7dfe. SDD-0687.

## OBJETIVO ORIGINAL
Conservar precisión de tasa recibida por buildFacturasCsv, hasta ocho decimales,
sin modificar el resto del archivo ni fronteras de datos.

## COMPLETADO
Preparación est?tica; pendiente focal autorizado.

## CONTRATO Y CONSUMIDORES
- Migración 0495: invoices.fx_rate numeric(20,8); no se modifica SQL.
- Invoice.fx_rate: number | null; invoice-queries.ts:40-69 aplica Number.
  El literal sintético 999999999999.12345678 ya llega como
  999999999999.1234: límite IEEE-754 previo; no se inventan dígitos.
- FacturacionClient.tsx:134 enlaza /api/studio/comercial/export?tipo=facturas;
  route.ts:91-100 usa listInvoices y sus filtros antes de buildFacturasCsv.
  FacturacionPage usa la misma consulta. No cambia autenticación ni permisos.
- F18 (estado de cuenta Studio de SDD-0558): page.tsx y pdf/route.ts
  de clientes/[markbox]/estado-de-cuenta leen listInvoices y arman ledger;
  filasParaLedger no transporta fx_rate ni consume buildFacturasCsv. No hay
  cambio de su pantalla/PDF, saldo o conversión; este CSV es otro consumidor.
- nulo se conserva vacío, 0/-0 como 0.00; enteros y tasas hasta dos
  decimales mantienen dos cifras. Las tasas persistidas positivas conservan
  hasta ocho, sin agrupación ni exponentes y con punto decimal fijo.

## GOBERNANZA E IMPACTO DOCUMENTAL
Cumplimiento: aislado, allowlist previa, SDD y máquina separada de formato humano.
No aplica: controles UI, formularios, avisos y auditoría de escritura: no se
modifican interfaces ni operaciones. Spec y handoff son el impacto documental.
No conformidad previa reparada: la tasa se formateaba como dinero con toFixed(2).
Shared memory dtd-cerebro: pull --ff-only falló Cannot fast-forward to multiple
branches; historia ajena preservada, sin reconciliación ni publicación.

## VALIDACIÓN
- Baseline real: ab49993d8 con el banco candidato: exit 1, 9 fallos y 25/34 PASO.
  Reproduce tasas redondeadas a dinero, escala perdida en extremo y consulta real.
- Candidato: exit 0, 34/34 PASO en un archivo, Vitest 5.1.0; maxWorkers=1,
  sin paralelismo entre archivos. 18 casos nuevos; los 16 previos se conservan.
- Lectura independiente con Python 3 csv.reader (requisito del banco); comas,
  comillas, salto de línea, BOM, 18 columnas, dos filas y ceros iniciales.
  Comparador bigint de unidades de 10^-8 más round-trip al number recibido;
  fila completa esperada, otras filas intactas e input sin mutación.
- Controles negativos: monto.toFixed(2) pierde tasas y el CSV no puede coincidir
  con es-VE ni contener comas, agrupación o exponentes en la celda tasa.
- Casos: 0.00000001, 0.0000001, 0.004, 0.01, 1.2345678, 12.34567891,
  123456789.12345678, 999999999999 y 999999999999.99; enteros, dos decimales,
  null, 0 y -0. Valores sintéticos, no datos ni operaciones de negocio reales.
- Tipos focales exit 0; ESLint focal exit 0 sin warnings.
- docs:check, governance:check y components:check canónicos: exit 0.
- git diff --check y harness guard: exit 0.
- NO EJECUTADO por alcance: verify/build general, navegador, descarga real,
  DB, servicios, envíos, migraciones, push y publicación.

Incidencias de ejecución conservadas: el primer arranque tuvo imports duplicados
en el test (exit 1, cero casos); se corrigieron antes del baseline válido.
El validador del plugin 0.1.2 salió 1 por policy-registry.json desactualizado;
el gate canónico del repo dio 0. Un intento con ruta components-check.mjs
inexistente dio 1; el comando real validate-component-registry.mjs dio 0.
No se cambiaron dependencias ni registros para ocultar estos resultados.

Recibos locales no versionados: output/csv-tasa/{baseline.log,final.log,
resultado.json,checks.json,tsconfig.json,run.py,arranque-*}.
run.py conserva candidato en finally y ejecuta base/candidato secuencialmente.
Lock compartido idéntico SHA256
FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D;
junction node_modules al hijo packing-proveedor-portal, sin instalación.
RAM previa al banco: 9765384 KiB libres.

## COMMITS
SHA de entrega registrado tras commit en output/csv-tasa/entrega.json; la base
es inmutable y el recibo incluye hashes de fuente, pruebas y logs.

## PR / BRANCH
Sin PR ni push. Rama local SoftAgentes/rebrand-0687-csv-tasa-precision.

## PENDIENTES DE ESTA TAREA
Revisión independiente e integración por Director; sin autorización de publicación.

## FUERA DE ALCANCE DETECTADO
Límite IEEE-754 anterior del DTO (documentado arriba), sin ampliación de esquema.
Plugin de gobernanza 0.1.2 desactualizado frente al registro del repo.
La memoria compartida no se reconcilió: pull ff-only rechazado.

## HANDOFF AL DIRECTOR
Relevo autorizado por msg_bb7cb4ecb436 y liberación física de ctx_7264c07027d2.
Focal cerrado y recurso cedido directamente a QA0559 ctx_eb5cdfb08cce
(msg_d80c960bdeb6), con copia al integrador (msg_d9024864318a) y Director
(msg_04a8147371ef). Ningún proceso propio pendiente; solo cierre Git estático.
