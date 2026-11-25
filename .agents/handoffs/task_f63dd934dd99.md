# F18 Facturacion paginada ? task_f63dd934dd99

## OBJETIVO ORIGINAL

Preparar lista acotada en servidor con conteos completos, estado restaurable y
KPI conservados desde 60d2a7a14925731f7df15b242b6d98fda4b8ceb1, sin DB real.
Owner/sesion 5a89e19b-fed0-44b3-bc5e-66d42d00ae11.
Worktree C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/facturacion-paginacion-servidor.
Rama SoftAgentes/facturacion-paginacion-servidor. SDD-0688, fase 18.

## COMPLETADO EN PREPARACION

Clasificacion focal de Facturacion, Clientes, Auditoria, runs de Agentes,
Cobros y lectores de agregados/opciones en qa/f18-facturacion-paginacion.md.
Recibo original externo 0688-f18-paginacion-60d2/resultado.json leido: 201 filas,
pagada en posicion 201 -> conteo 0; dentro de prefijo -> 1. No se sube el cap.
Propuesta previa a tocar esquema: RPC vs vista vs scan de metadatos Next;
Direccion autorizo RPC LOCAL y asigno 0573, msg_2bb12d818159.
Reserva por commit selectivo 3c1c44bdd97d14ce4577cc196cb99b15e3837415.
Se revalidaran colisiones antes de integrar, sin asumir disponibilidad remota.

Preparada RPC studio_invoice_page SECURITY INVOKER/STABLE/search_path vacio,
solo EXECUTE a authenticated; sin grants de tablas ni cambio de RLS. Consulta
poblacion permitida y excluye deleted_at. Proyeccion explicita igual a lector
legado; columnas completas solo para IDs de pagina, nunca filas fuera de ella.
Clasificacion/counts/pagina comparten sentencia y snapshot. Sort validado con
CASE estatico, columna e id de desempate, NULLS LAST. Maximo 50 filas; pagina
fuera de rango se ajusta a ultima existente (vacio -> 1). No recibe tenant.

Nuevo listInvoicePage valida respuesta y no cae al cap legado si falta RPC.
URL conserva q/client/tab/sort/dir/page y contexto ajeno; cambiar filtro/orden
reinicia pagina. Tabla no vuelve a filtrar la muestra paginada; indicadores de
cantidad, pagina y orden, nav accesible y aria-busy. Otros consumidores directos
del componente pueden conservar el modo previo sin pagination.
Captura un dia de Caracas por carga, tambien para displayStatus/isOverdue.
Exportador legado sin cambios; tooltip y nombre accesible aclaran su limite 200.

Semantica: vencida no requiere saldo ni excluye borrador; depende de fecha y
estado no pagada/anulada. Pendiente requiere computeBalance > 0, no pagada ni
anulada, no vencida por fecha; borrador positivo no vencido si entra. Numeric
real es (14,2); diferencia de centavos permite equivalencia de signo con el
round2 JS. NaN/Infinity se normalizan como coerce para la clasificacion, sin
alterar montos crudos ni senales de validez de la salida. No se suman monedas
desde la pagina ni cambian FY, conversiones, poblacion o precision del KPI.

## VALIDACION HASTA AHORA

Evidencia externa LOCALAPPDATA/DTD-rebrand-evidencia/task_f63dd934dd99.
- PASO control ligero manual con transporte ficticio, control-ligero.log y
  contrato-transporte.json: listInvoicePage real entrega 50, conserva conteo
  remoto 1 aunque la pagada no esta en la pagina, URL mantiene filtros/contexto,
  error RPC no degrada al legado y KPI real calcula 20100/20000/0 con 201 filas.
  El transporte entrega conteos prefijados: NO demuestra ejecucion ni correccion
  del SQL. El recibo dice sqlExecuted=false y typecheckExecuted=false.
- PASO comparacion de cuerpos AST: coerce, listInvoices, filterByTab, tabCounts,
  invoiceKpis y resumenesFacturacion identicos a base. Proyeccion explicita del
  SQL coincide en nombres con INVOICE_COLUMNS del lector real.
- PASO parseo sintactico de siete TS/TSX y node --check de runners, no typecheck.
- PASO UTF-8 de propuesta por codepoint (pestana con n tilde), sin reemplazos
  corruptos. Primer control ad hoc perdio el literal por la tuberia PowerShell;
  se verifico luego usando escape Unicode y en runner persistido, sin esa
  ambiguedad. Archivo corregido antes del cierre de preparacion.
- PASO git diff --check, SQL conservado LF.
- Inventario next-number --no-fetch: 1774 refs + worktrees, siguiente 0574
  despues de reserva propia; advisory sin garantia remota. Direccion reviso
  maximo visible 0572 antes de asignar 0573.
- NO EJECUTADO aun: suite Vitest preparada (query/estado/KPI + UI), SQL preparado,
  lint, typecheck, navegador y verify, por orden de carga F17. No declarar verde.
- Gobernanza read-only: TBL-01/BUS-01/LOD-01/A11Y-01 aplicables, runtime pendiente;
  TableFrame/Cell y clases existentes reutilizados, sin promocion CMP. Plugin
  validate-governance informa policy-registry derivado desactualizado; se
  conserva como hallazgo de derivado, no se modifica ni se presenta como paso.

## CONTROLES PREPARADOS, NO LANZADOS

- lib/studio/__tests__/invoice-list-page.test.ts: normalizacion/restauracion,
  una pagina/conteos, errores, semantica de fechas/estado/saldo y KPI completo.
- FacturacionClient.paginacion.test.tsx: filas acotadas, tab/count completo,
  URL cliente/orden/contexto, ida/vuelta de query, ultima pagina y aria-sort.
- supabase/tests/0573_facturacion_pagina_y_conteos.test.sql: PostgreSQL NUEVO,
  dos tenants, soft deleted, 201/1201, pagada fuera del prefijo, empate por id,
  search/client, pagina fuera de rango/vacia, borrador, sin saldo, hoy, NaN,
  centavo a escala grande, sin sesion/scope y grants. Rollback al terminar.
- scripts/qa/facturacion-paginacion-sql.mjs: runner focal, image existente,
  nombre propio no ocupado, network none, cero puertos, source mount read-only,
  sin credenciales reales, cleanup de contenedor propio en finally y recibo.
  No aplicar a ninguna base existente; no usar runner general para este focal.

## COMMITS / PR / BRANCH

Reserva 0573: 3c1c44bdd97d14ce4577cc196cb99b15e3837415.
Commit de preparacion se comunica por canal de coordinacion. Sin push/PR/main.
No modificar candidato congelado ni otra rama. Despliegue depende de aplicar
0573 con autorizacion separada y revisar el SHA; no se agrega excepcion al gate
para esconder la dependencia de schema del codigo nuevo.

## PENDIENTES DE ESTA TAREA

Recibir relevo efectivo F17 ctx_cbf71d6b9431 antes de SQL/suite/navegador.
Ejecutar controles, revisar fallos y tipos/lint focales, registrar resultados
por gate sin confundir transporte con SQL real; verificar carga con integrador.
Al cerrar la tanda F18, avisar directamente a QA ctx_fcc7660971a0 como indico
Direccion msg_6150aac36451. Verify general permanece con el integrador.
Review independiente de SQL/RLS, numeros/indices y UI antes de integracion;
revalidar 0573. Ninguna aplicacion ni publicacion dentro de esta autorizacion.

## FUERA DE ALCANCE DETECTADO

Exportador/estado de cuenta/busqueda global siguen usando listInvoices legado
con cap historico. No se amplian silenciosamente. Otros listados largos y
ranking heredado del buscador no se corrigen en este corte. Plugin derivado
pendiente de sincronizar fuera de scope. No se tocan reglas aprobadas.

## HANDOFF AL DIRECTOR

Trabajo preparado, NO aceptacion final: el SQL no se ejecuto ni hay prueba de
runtime de UI todavia. Recibos y scripts reproducibles listos. Sin servicios,
puertos, contenedores ni carga general propia iniciados durante la preparacion.

## Adenda de CSV y búsqueda pendiente (msg_5b3637a290db)

La afirmación anterior de exportador fuera de alcance se acota por el nuevo
encargo: sus consumidores históricos permanecen intactos, pero F18 añade el
modo explícito `vista=pagina` con el parser y lector paginado de su pantalla.
Se corrige el enlace a «Exportar página». La API anterior sigue usando el
lector de 200, incluidos page/sort/dir ignorados. SDD-0281 recibe una adenda
sin cambiar su resultado histórico. El builder real recibe un día opcional
conservando su default para otros consumidores; no cambia formato ni columnas.

`invoiceListHref` compara filtros normalizados antes/después: cambiar q, cliente,
pestaña u orden reinicia page aunque el evento pida página 2. Se preparan pruebas
del helper, del click real antes de 350 ms y del route con sesión/permisos y
builder reales. El export usa el query confirmado, no el input pendiente.

El banco `facturacion-paginacion-contraste.mjs` se incorpora al mismo runner SQL:
lectores TS y builder reales sobre las mismas 201 facturas ficticias, paid en
posición 201, fila ajena y eliminada, búsqueda por código, página 2 descendente y
filtro nuevo con 100 coincidencias (para que un clamp no oculte la regresión).
El fixture SQL mantiene rollback por defecto; solo el runner dedicado sobre
contenedor NUEVO solicita conservarlo para ese contraste y elimina el contenedor
en finally. Ninguna ejecución ni aplicación a base existente en esta preparación.
No se inicia otra ventana: se conserva la dependencia del relevo de F17.

Control ligero de esta adenda PASÓ (exit nativo 0): once TS/TSX parseados,
helpers y builder CSV reales ejecutados con transporte en memoria. El helper
del commit 62b01c266 reproduce q=Nuevo&page=2; el actual devuelve q=Nuevo sin
page (página 1). Legado AST/KPI/proyección explícita conservados. Recibo nuevo
contrato-transporte-csv-debounce.json y log control-ligero-csv-debounce.log en
LOCALAPPDATA/DTD-rebrand-evidencia/task_f63dd934dd99, sin sustituir el original.
Node v24.22.1, TypeScript 5.9.3, Vitest 4.1.12, ESLint 9.39.4 y tsx 4.23.15
ya disponibles mediante node_modules del checkout principal; sin instalación.
node --check de ambos runners y git diff --check PASÓ. No equivale a lint,
tipos, suite, SQL ni navegador: todos continúan NO EJECUTADOS en esta adenda.

## Recibo SQL real: ventana de CRM liberada

El 2026-11-25, tras el aviso directo de CRM msg_6d2a81e010f7 y la reserva de
Dirección msg_e3103959a1df, se ejecutó SOLO el banco SQL preparado. Preflight:
RAM libre 7,78 GiB, disco 28,34 GiB. Node v24.22.1; PostgreSQL 17.11, imagen
local postgres:17 sha256:67f41722b7a8cbdb868a44a4995c846eddfdc2973bccb291ce937dce88ad5675.
Un único arranque dtd_f18_23f243bc_78476 con network none y sin puertos; fixture
nuevo propio, sin DB existente, credenciales ni descarga. No se inspeccionó el
contenido ni se tocaron los dtd_rebuild y servicios preexistentes.

PASÓ exit nativo 0 sobre SHA 90f6b010963a95583917449d168447d89b540aa3:

- Contrato SQL con 201/1201 filas: conteos completos y página acotada, empate
  estable, búsqueda/cliente, vacío/última página, aislamiento RLS, eliminadas y
  proyección sin marcador privado; equivalencia de borrador/estado/fecha/saldo,
  centavo a gran escala y NaN. Rechazo de sort arbitrario, tamaño 51 y ausencia
  de sesión; sin población permitida devuelve cero; grants e invoker verificados.
- Lectores TS y builder CSV reales ejecutados mediante transporte SQL local
  sobre los mismos 201 documentos CSV-FICTICIO: legado carga 200, paidCount 0 y
  CSV de Pagadas 0 filas; buscar el código de la posición 201 devuelve 1. RPC
  cuenta 1 pagada y el CSV de esa página contiene esa fila. No se cambia el
  contrato histórico para disimular la diferencia.
- Página 2 en invoice_code descendente: total 201, 50 filas, primer código
  F-CSV-000151, secuencia CSV exactamente igual a listado. Búsqueda nueva de
  100 coincidencias con click Siguiente antes del debounce conserva page 1 y
  primer código F-CSV-000100 (no es un clamp por tener una sola página).

Recibos externos en LOCALAPPDATA/DTD-rebrand-evidencia/task_f63dd934dd99/sql-90f6b0109:
preflight.json, psql.log, recibo.json, contraste-csv.json, legacy-pagadas.csv,
pagina-pagadas.csv y pagina-2-desc.csv. Recibo conserva sourceHead y hashes de
migración, banco, lectores, helper, builder y route; no sobrescribe evidencia
previa. cleanupExit=0 y containerAbsent=true; docker ps posterior sin dtd_f18.
Liberación comunicada a Dirección msg_2530553f818c e integrador msg_ef9a58b30b5c.

Siguen NO EJECUTADOS suite/lint/tipos/navegador/verify. No se inició otra ventana;
el navegador y focales esperan relevo físico F17, luego QA → Pila → Club según
msg_e3103959a1df. Este resultado no acredita route HTTP, DOM ni aplicación de
la migración a un esquema real completo; revisión independiente y autorización
de release permanecen pendientes.

## Cierre focal y navegador después del verify del integrador

Cesión física msg_f756de9eb9a7 recibida con verify ajeno ya terminado. Preflight
propio RAM9,55GiB/disco35,65GiB. Se preservó la cabeza del producto: ningún
archivo de producto cambió después de 90f6b0109; 42f86f177 añade solo el recibo
SQL. Controles ejecutados en serie, sin repetir SQL ni iniciar Next o verify:

- PASÓ Vitest4.1.12: 30/30 en cuatro archivos (invoice-list-page,
  FacturacionClient.paginacion, route.paginacion y comercial-csv), maxWorkers1
  y no-file-parallelism. Incluye API histórica y opt-in, guards401/403, CSV,
  q antes de350ms, filtros/volver, KPI completo y errores del transporte.
- PASÓ ESLint9.39.4 focal sobre once TS/TSX y tres runners, exit0. Los dos
  runners de cierre añadidos también pasaron lint nativo, exit0.
- PASÓ TypeScript5.9.3 focal con opciones reales de tsconfig, 867 archivos
  transitivos y cero diagnósticos, sin emitir ni modificar cachés. Primer intento
  del runner encontró TS6053 por next-env.d.ts ausente (hijo sin build); se
  corrigió el arnés para usar los mismos tipos instalados de Next/index e
  image-types cuando ese archivo generado no existe. Log inicial conservado;
  no se copia un next-env de otro árbol ni se suprime un diagnóstico de código.

Recibos: LOCALAPPDATA/DTD-rebrand-evidencia/task_f63dd934dd99/focal-42f86f177/
vitest.log, lint.log, tipos-inicial.log y tipos.log. Vitest advierte del futuro
configLoader native de Vite en la config canónica; no impidió los30 casos y no
se modifica la config para ocultarlo.

Banco DOM servido por scripts/qa/facturacion-paginacion-browser.mjs, con
esbuild0.28.1 ya disponible como dependencia de tsx. Componente FacturacionClient,
KpiMonetario, tablas, helpers y CSS reales; shims solo de navegación Next/Link
y drawer no ejercitado. Transporte HTTP ficticio de una página, sin credenciales,
Supabase ni backend productivo. Guarda su recibo y cierre en la carpeta browser.
Orca Chromium150.0.7871.250/Electron43.8.10, UA completo en recibo.

PASÓ en DOM real: click de Siguiente muestra filas51..100 y su CSV tiene idéntica
secuencia; pestaña Pagadas muestra factura201 y CSV1fila, paginadores inactivos;
orden descendente y aria-sort, Volver restaura ascendente; input nuevo con
click real DOM a43,9ms abre q=F-FICTICIO-0001 en página1 de2 con100 coincidencias;
recarga restaura query y primera fila100; vacío con page99 muestra0/página1 y
ambos botones deshabilitados. A390px el documento/body miden390px; captura
movil390.png inspeccionada. KPI global conserva su población cuando el listado
está filtrado o vacío. Este banco no acredita el shell Next completo ni promueve
una aceptación visual de todo Studio; el artefacto permanece propuesto.

Diagnósticos del propio banco conservados: CLI rechazó un ref sin comillas y
una expresión con comillas que PowerShell dividió; se corrigió la invocación.
El primer timer con requestAnimationFrame tardó más de350ms por pestaña de
fondo y se rechazó como control inválido. Un intento posterior esperaba100
pero q=0001 también encuentra1/10..19; se conservó el timeout y se precisó el
fixture a prefijo F-FICTICIO-0001. El control final de43,9ms pasó, con URL
inmediata y resultado asentado; no se cambiaron helpers ni producto por ello.

Recibos browser/pagina2-csv.json, debounce-final.json (cinco casos),
reload-movil.json, vacio.json, console.json, servidor.json y cierre.json;
expresiones ejecutadas conservadas junto a ellos. Consola sin errores, solo
aviso informativo React DevTools. Servidor reporta15 RPC ficticias y máximo50
filas por respuesta. Cierre comprobado: pestaña4aff1e8d-d67e-4a19-bb63-c31dcb71a489
cerrada, PID74068 ausente,3348 sin listeners, serverClosed=true y proceso exit0.
Entrega física a Pila ctx_c5fc4159a344 en msg_41794d107e65; CN/Despacho recibió
estabilidad del bundle/RAM8,62GiB y luego cierre en msg_b552f976d397. No se
interrumpieron servicios o contenedores ajenos. No quedan procesos propios.

Reproducción local, con dependencias existentes y turno concedido:

    node scripts/qa/facturacion-paginacion-control.mjs <recibo.json>
    node scripts/qa/facturacion-paginacion-tipos.mjs
    node node_modules/vitest/vitest.mjs run --maxWorkers 1 --no-file-parallelism lib/studio/__tests__/invoice-list-page.test.ts "app/studio/(app)/facturacion/_components/FacturacionClient.paginacion.test.tsx" app/api/studio/comercial/export/route.paginacion.test.ts lib/studio/export/__tests__/comercial-csv.test.ts
    node scripts/qa/facturacion-paginacion-browser.mjs --turn <id-del-relevo>

Abrir URL de ready en Orca, ejecutar casos guardados, cerrar pestaña y enviar
POST http://127.0.0.1:3348/__f18_close; comprobar PID/puerto y recibo final.
El SQL usa su runner separado SOLO con turno y contenedor NUEVO; ya medido,
no debe repetirse como parte de este cierre ni aplicarse a una base existente.

## Integración posterior y alcance de aceptación

Dirección detectó conflicto de merge-tree con0198c2b8a en comercial-csv.ts y
apéndice0688 (msg_1b014c42e06c). El integrador debe conservar tasaOVacio y
numeroDecimalPlano del otro cambio, JUNTO al día opcional de buildFacturasCsv
que se propaga a isOverdue de F18. Conservar ambos apéndices/allowlists y sus
recibos sin reescribir resultados históricos. No se hizo merge ni se cambió
la cabeza para anticipar ese conflicto; revalidar el resultado integrado.

Trabajo local implementado y controles focales/SQL/DOM cumplidos dentro de la
ventana. NO EJECUTADO verify/build completo propio; corresponde al integrador
sobre composición revisada. Pendiente revisión independiente de migración/RLS,
precisión/índices y revalidación de colisión0573 antes de integración; release,
aplicación a base real y publicación requieren autorización separada. Sin
push/PR/main; no cambiar estado general de SDD-0688 a done por este corte.

Impacto documental: adendas SDD-0281/0688 y propuesta/recibo F18 actualizados.
Nota técnica nueva en dtd-cerebro/buzon/2026-11-25-codex-facturacion-limit-tab.md,
sin commit ni publicación por el límite explícito sin push del encargo y el
pull --ff-only inicial rechazado por divergencia. No se altera historia ajena;
la rutina del Director puede revisar/publicar esa nota por separado.
