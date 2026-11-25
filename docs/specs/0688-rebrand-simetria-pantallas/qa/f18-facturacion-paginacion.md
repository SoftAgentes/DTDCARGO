# F18: Facturacion, paginacion y conteos completos

Encargo task_f63dd934dd99. Base 60d2a7a14925731f7df15b242b6d98fda4b8ceb1.
Propuesta previa a cambiar esquema; no autoriza migraciones ni datos reales.

## Diagnostico y clasificacion

El recibo externo 0688-f18-paginacion-60d2/resultado.json usa listInvoices y
tabCounts reales con transporte en memoria: 201 filas, una pagada en posicion
201 -> pestaña muestra 0; la misma fila en primera pagina -> 1. listInvoices
limita 200 antes del filtro de tab; FacturacionClient vuelve a filtrar esa
muestra. No son conteos totales. No se propone subir el limite.

Inventario focal de patrones existentes (no auditoria exhaustiva de modulos):
- Facturacion: cap fijo 200 y tab cliente; debe cambiar a pagina y conteos
  globales del filtro en servidor, objeto de este corte.
- Clientes: listClientsPage/construirQuery, prefijo creciente 200 a 1000 con
  total y aviso de tope. No es paginacion por pagina; conservar fuera del corte.
- Auditoria: audit-queries/audit-types, RPC con nextCursor y hasMore; patron de
  lectura acotada ya existente, no copiar su contrato de permisos a Facturacion.
- Agentes, historial de runs: listAgentRuns usa offset/range y filtros en DB;
  orden actual created_at no prueba desempate estable; fuera del corte.
- Cobros, listPayments: cap 500, distinta poblacion y consumidores; candidato
  futuro, no se modifica por consecuencia de Facturacion.
- Agregados: invoiceKpis usa fetchAllPaged en servidor con proyeccion financiera
  y falla si no completa. No es un listado visual ni un subtotal de pagina.
  Su poblacion, FX, validez y representacion monetaria permanecen intactos.
- Lectores auxiliares: opciones/detalles con limit(1/5), no son por si mismos
  listados largos; el valor numerico de un limite no acredita incumplimiento.

## Contratos que no se pueden aproximar

Todas: todas las facturas vivas del filtro q/client. Pagadas: status pagada.
Vencidas: due_date anterior al dia de Caracas y status distinto de pagada y
anulada; no exige saldo positivo y puede incluir borrador. Pendientes: saldo
computeBalance redondeado > 0, ni pagada ni anulada y no isOverdue. Incluye un
borrador con saldo si su fecha no lo vence; no sustituir por status emitida.
Capturar un unico dia de Caracas por carga, tanto consulta como controles.

Conteos de pestañas: sobre todo q/client, antes de tab y pagina. Total activo:
conteo del tab seleccionado. Buscar y cambiar tab/sort reinicia pagina a 1;
volver/recargar restaura q, client, tab, sort, direccion y pagina desde URL.
Sort permitido por columna real, seguido de id en la misma direccion; NULLS
LAST explicito. Pagina fija de 50 filas completas; nunca todas al navegador.

KPI financieros: invoiceKpis(supabase,true) conserva poblacion completa del
tenant y año/estado, sin depender de filtros de la tabla ni de pagina.
listInvoices, filterByTab y tabCounts mantienen su contrato para exportador,
estado de cuenta, busqueda global y otras pruebas/llamadores. La nueva pagina
usa API separada, sin convertir un array legado en pagina o cambiar su retorno.
Exportador legado limitado es deuda separada: no ampliarlo silenciosamente ni
presentar su contrato historico como un nuevo export total de la tabla paginada.

## Necesidad de consulta y alternativas

No existe en las rutas revisadas una columna consultable de saldo derivado.
La expresion SQL compara total_amount y paid_amount, incluyendo el redondeo.
PostgREST usa operandos literales en filtros; no mandar paid_amount como si
fuera un valor numerico. Documentacion canonica de filtros complejos:
https://docs.postgrest.org/en/stable/references/api/tables_views.html#horizontal-filtering
recomienda vista o funcion para predicados que no se expresan por esos filtros.

A. Sin esquema: recorrer proyeccion minima en Next, computar membresia/conteos
y seleccionar IDs de pagina. Corrige el navegador, pero escala linealmente
por carga y no entrega la lectura acotada exigida a la DB. No se propone como
cumplimiento TBL-01 ni se implementa ocultamente como sustituto.

B. Recomendada: funcion de lectura SQL con SECURITY INVOKER, RLS intacta,
parametros q/client/tab/sort/direccion/pagina/tamano/diaCaracas, validacion de
sort por allowlist y valores enlazados, una sola instantanea para counts+rows.
CTE del filtro q/client, conteos de los cuatro tabs completos, orden estable y
LIMIT/OFFSET del tab; devolver filas de una pagina y metadatos. Sin JSON de
filas fuera de pagina ni cambios de permisos/politicas actuales de invoices.
El diseño de EXECUTE/tenant/RBAC requiere revision independiente del SQL; no
se asigna numero ni se crea archivo de migracion antes de decision del Director.

C. Vista security_invoker con saldo derivado, consultas count head y range.
Evita RPC especifica y permite reutilizar builder, pero hace consultas separadas
para conteos/pagina y no garantiza misma instantanea si hay cambios concurrentes.
Tambien necesita migracion y revisar grants de solo lectura sin ampliar RLS.

No se toca esquema ni produccion. Solicitar decision B/C o aceptar alcance
preparatorio, antes de cablear una consulta inexistente a la pagina real.

## Allowlist propuesta antes de implementar

- lib/studio/invoice-list-page.ts (contrato/normalizacion y URL puro nuevo).
- lib/studio/invoice-queries.ts (API paginada nueva; legado y KPI conservados).
- app/studio/(app)/facturacion/page.tsx (consumir pagina, counts y KPI separado).
- app/studio/(app)/facturacion/_components/FacturacionClient.tsx (datos de pagina,
  URL restaurable y controles de sort/pagina; tabla/componentes actuales).
- lib/studio/__tests__/invoice-list-page.test.ts (contratos puros y transporte).
- app/studio/(app)/facturacion/_components/FacturacionClient.paginacion.test.tsx.
- scripts/qa/facturacion-paginacion-control.mjs (transporte local, sin servicios).
- Esta propuesta, spec 0688 y .agents/handoffs/task_f63dd934dd99.md.
- SQL: no incluido aun; depende de decision, ID del Director y autorizacion concreta.

## Gobernanza y gates

TBL-01 v1.0: lectura semantica/pagina/sort/filtros restaurables, pendiente runtime.
BUS-01 v1.1: conservar alcance factura/cliente/markbox/embarque; filtros seguros,
no se cambia ranking desde este corte. LOD-01 v1.0: contenido previo y aria-busy
con transicion, sin afirmar exito antes de recibir servidor. A11Y-01 v1.1:
controles con nombre, estado de orden/pagina y total legibles. Sin componente
compartido nuevo ni promocion CMP. Riesgo R3 por conteos y KPI financieros.
Validador del plugin informa policy-registry derivado desactualizado; no se
corrige dentro del corte ni se lo usa como aprobacion de producto.

Controles a preparar: 201 y mas de 1000 filas, pagada fuera de primera pagina,
misma poblacion con otro orden, empate created_at resuelto por id, tabs y saldo
con borrador/fecha nula/hoy/pasado/anulada/pagada, q/client sin perder estado,
recarga y volver, vacio/error, pagina fuera de rango, KPI completo identico,
validez/FX y moneda conservados. Negativos: contar pagina y filtrar despues de
range deben fallar. Todo sintetico con transporte local, sin DB real.
No suite, navegador ni verify hasta relevo posterior a F17.


## Decision y reserva confirmadas

Direccion autorizo B y asigno 0573_facturacion_pagina_y_conteos.sql, reservada
por commit local 3c1c44bdd97d14ce4577cc196cb99b15e3837415. Su aplicacion sigue
prohibida en cualquier base existente y requiere autorizacion separada de
release. Se revalidaran colisiones antes de integracion. Se amplia allowlist
con esa migracion y supabase/tests/0573_facturacion_pagina_y_conteos.test.sql,
lib/studio/fixtures/invoice-page-synthetic.ts y
scripts/qa/facturacion-paginacion-control.mjs. No se añade excepcion al gate
de migraciones pendientes para presentar esta dependencia como desplegada.

Se prepara tambien scripts/qa/facturacion-paginacion-sql.mjs como runner focal
para UN Postgres nuevo con red deshabilitada y sin puertos, cerrado en finally;
NO se ejecuta hasta el relevo F17. Se incluye en la allowlist antes de crearlo.


## Contraste CSV y debounce solicitado por Direccion

SDD-0281 exige exportar la vista, no una muestra distinta. Se elige modo
explicito vista=pagina solo para el enlace de Facturacion F18, con texto
Exportar pagina. El route conserva la API historica cuando no se opta por ese
modo; para el nuevo modo reutiliza parseInvoiceListState/listInvoicePage y
buildFacturasCsv reales, con mismo orden/pagina/filtro. El builder admite dia
opcional sin cambiar el default de sus llamados anteriores. No se presenta
el cap de 200 como exportacion de la nueva pantalla.

Ampliacion de allowlist antes de editar: app/api/studio/comercial/export/route.ts,
app/api/studio/comercial/export/route.paginacion.test.ts,
lib/studio/export/comercial-csv.ts, su prueba existente en export/__tests__,
scripts/qa/facturacion-paginacion-contraste.mjs y adenda en SDD-0281.
El runner SQL focal reutilizara UN contenedor nuevo, persistiendo solo el
fixture ficticio dentro de el para contrastar lector legado, RPC, pagina y
builder reales. Se cerrara al finalizar. No se ejecuta hasta relevo F17.

Debounce: invoiceListHref reinicia page si cambia q/client/tab/sort/dir, incluso
si el click propone page=2 antes de los 350 ms. El CSV toma el query confirmado
de las filas visibles, no el texto aun pendiente del input.

## Resultado de la única tanda SQL local

Tras relevo CRM msg_6d2a81e010f7, el runner de SHA
90f6b010963a95583917449d168447d89b540aa3 pasó exit nativo 0 en PostgreSQL17.11
nuevo sin red ni puertos. Contrato 201/1201, RLS/eliminadas/proyección, orden,
semántica/precisión y negativos verificados. En los mismos 201 ficticios, el
legado entrega 0 pagadas y CSV vacío, aunque buscar el código de la factura201
devuelve 1; RPC y CSV de página entregan la única pagada. Página2 descendente
conserva sus 50 filas y orden en CSV. La búsqueda nueva de 100 coincidencias
abre página1. Recibo sql-90f6b0109/recibo.json en evidencia de esta tarea,
cleanupExit0/containerAbsenttrue. Se liberó SQL al integrador y Dirección.
Suite/lint/tipos/navegador/verify continúan pendientes; ninguna base existente
ni servicios ajenos tocados. Este banco no sustituye revisión de integración.

## Arnés de cierre focal y navegador

Tras cesión física msg_f756de9eb9a7 se amplía la allowlist antes de crear
scripts/qa/facturacion-paginacion-tipos.mjs y
scripts/qa/facturacion-paginacion-browser.mjs. El primero compila raíces focales
con las opciones reales del proyecto, sin emitir archivos ni limpiar tipos Next.
El segundo sirve FacturacionClient y helpers reales con esbuild en loopback y
transporte HTTP ficticio; no inicia Next, Supabase ni SQL. Shims limitados a
navegación Next, Link y drawer de escritura no ejercitado. La RPC SQL ya medida
no se repite; el banco DOM no se presenta como backend productivo completo.
