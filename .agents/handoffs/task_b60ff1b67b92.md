# task_b60ff1b67b92 · TBL-01 Clientes

## OBJETIVO ORIGINAL
Hijo separado desde dde7ed6a73407754da84f63d39f7cdb867f5fea6 para acceso a columnas/acciones del listado completo a 320/390/escritorio/zoom, Adjuntos presente/ausente, sin alterar alta/rastro, consultas ni permisos.
Owner/sesión: a2cc0d0e-16bf-48f1-b65b-cb90f3f7c2f7.
Rama SoftAgentes/rebrand-0688-tabla-clientes; ruta C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0688-tabla-clientes.
SDD-0688 y allowlist previa. Sin push, negocio ni producción.

## COMPLETADO
ClientsTable ahora es table/thead/tbody/tr/th/td nativos dentro de TableFrame existente, con región enfocable para desplazamiento horizontal por teclado. Se conservan todas las columnas, incluido Adjuntos cuando la lectura existe, con ancho mínimo de 1120 o 1012 sin Adjuntos. Los textos largos de RIF/nombre/contacto parten sin ocultar datos ni reducir tipografía. No hay controles de orden de página parcial: la columna Creado usa aria-sort=descending y flecha, caption visible describe el orden real del servidor y el desplazamiento. Fila informativa, sin convertirla en botón; Shipping Mark conserva Link nativo, URL, query y foco. Se retira solo la flecha decorativa heredada mediante CSS local porque la acción está en el enlace.
No se modifican ClientDrawer, hook de rastro, acciones, queries, permisos ni compartidos. Datos y criterio de lista vacía/sin coincidencias intactos. Sin nuevas lecturas ni datos personales adicionales.

Inventario previo:
- ClientesPage mantiene requireModuleView, proyección sin notes y conjunción de puedeAsignar: canSpecial(reassign_shipment_owner), acceso a Tracking y nombres visibles. Admin implícito, operations/commercial explícitos; support no.
- El listado previo era div role=table/grid con overflow hidden: tracks fijos 120/120/100/140 y flexibles minmax(0,...); Adjuntos añadía 96. Sin regla móvil específica. Nombre/Contacto colapsaban y el borde ocultaba columnas.
- listClientsPage ordena created_at descending en servidor con límite. Se conserva literalmente.
- TableFrame en DataTable.tsx ya ofrece overflow horizontal y overscroll contain; no requiere cambio compartido ni ActionableRow.

## VALIDACIÓN
Turno de navegador solicitado y concedido tras Recepción CN/build; una corrida a la vez. Liberado al Director por msg_26d5dc534a6b para Tracking.
Baseline mismo fixture/query: C:/Users/AKXGEN~1/AppData/Local/Temp/clientes-tabla-4gw3KS/report.json.
Resultado: C:/Users/AKXGEN~1/AppData/Local/Temp/clientes-tabla-ZHoWjG/report.json.
SSR+hydrateRoot de componentes reales y página completa de ClientsClient (cabecera, acciones, filtros, tabla, contador y panel real). Dos clientes sintéticos, RIF/nombre/mail/teléfono largos. Fuente DTO Client completo para ficha; proyección ClientListRow elimina notes. Ningún cast. Acciones bloqueadas/adaptadas exclusivamente en memoria; red externa bloqueada, errors=[] y blocked=[].
Query fija: q=ficticio&tier=vip&pending=1&limite=200&rol=commercial; variante sin-adjuntos=1. Los filtros del fixture afectan realmente las filas sintéticas, sin afirmar equivalencia del backend. Mismo dataset y parámetros antes/después.
8 escenarios: 1280, 390, 320 y CSS zoom=2 a 1280, con Adjuntos presente/ausente. Baseline: móvil Nombre y Contacto a 0 px y Creado no alcanzable; a zoom2 con Adjuntos tampoco se alcanzaba Creado. La candidata mantiene 7/6 celdas, ninguna con ancho cero o recorte interno, sin overflow horizontal del documento. Flechas de teclado con frame enfocado llegan a Creado en las 8 combinaciones; no se usa scrollLeft programático para atribuirlo al teclado.
Shipping Mark DTD-0000 abre ficha con Enter y Escape retorna foco en las 8 combinaciones. Repetido para admin/operations/commercial; support, commercial sin Tracking y commercial con nombres ocultos no muestran Asignar cliente. El enlace de identidad sigue disponible. El fixture usa canSpecial real más las dos condiciones de sesión adaptadas; el contrato de la página servidor se inspeccionó, no se autentican sesiones reales ni se prueba DB.
Se midió desde el listado entero, no una tabla aislada. Capturas por escenario en los directorios de los reportes. Inspeccionadas baseline 320 y candidata 320/1280. Desktop muestra datos completos con quiebres, header y orden legibles; a 320 la tabla conserva scroll propio y última columna visible tras teclado.
Estados vacíos: Catálogo vacío frente a Sin resultados con búsqueda sin coincidencias; PASÓ.
Regresiones aprobadas, sin editar su arnés: --warnings C:/Users/AKXGEN~1/AppData/Local/Temp/clientes-real-oBZ4O9/report.json y rastro/edición C:/Users/AKXGEN~1/AppData/Local/Temp/clientes-real-r4FZYi/report.json; PASÓ alta única con aviso, filtros/retorno, creación/otro, fila exacta/ausente, expiración, movimiento y foco con ficha/editor reales.
Dependencias: junction al node_modules principal existente; sin instalación ni env.

Límites explícitos:
- Zoom es CSS zoom=2 para reflow, no zoom nativo del navegador; este último pendiente de aceptación integrada.
- No se ejecutó shell Studio autenticado, sidebar/topbar ni servidor Next real; no acredita toda la entrada autenticada ni contraste/lector real. La entrada real fue inspeccionada en fuentes y la prueba usa su componente de listado completo con adaptadores.
- No se prueban loading/error de servidor, RLS, escrituras, selección masiva ni orden interactivo, que no cambian/existen en este slice.
- No verify/build general; pendientes del carril del Director.

## COMMITS
Commit local de este slice: consultar git log -1. Sin push.

## PR / BRANCH
Sin PR. Rama local indicada arriba; no main ni producción.

## PENDIENTES DE ESTA TAREA
Controles focales y revisión del Director. Zoom nativo, shell real, lector de pantalla y aceptación integrada conservan su estado NO VERIFICADO. No se cierra la fase general de SDD-0688.

## FUERA DE ALCANCE DETECTADO
Cerebro: pull --ff-only falló por divergencia; no se reconcilia. Plugin governance 0.1.2: validate-governance informa policy-registry.json desactualizado; el registro derivado se conserva sin editar. Las políticas normativas del repo y gates canónicos se consultan separadamente.

## HANDOFF AL DIRECTOR
TBL-01 v1 cumplimiento local: tabla de lectura, columnas no ocultas, scroll enfocable y orden servidor comunicado; A11Y-01 v1.1 cumplimiento local de navegación/foco en la matriz descrita, resto pendiente; CMP-01 v1.1 reutilización de TableFrame, sin promoción; privacidad/DB no aplica al diff. Riesgo R2 por presentación/acceso de tabla. Revisión React: sin nuevo estado duplicado, fetch, efectos ni waterfall; claves estables por id y DTO minimizado. No se modifica compartido.
Artefactos ejecutables scripts/clientes-tabla-fixture.mjs [--base] y scripts/fixtures/clientes-tabla.tsx. Mantener el baseline y resultado juntos, no sustituir los límites del arnés por aceptación real.


Cierre de controles:
- PAS? Vitest focal: 3 archivos, 12 pruebas, maxWorkers=1; incluye regresiones de contador/Adjuntos e identidad y contrato sem?ntico nuevo.
- PAS? TS focal: programa con next-env y fixture como ra?ces, opciones tsconfig reales sin incremental; diagn?sticos sint?cticos/sem?nticos del fixture y ClientsClient: 0, sin casts ni emisi?n.
- PAS? ESLint focal de ClientsClient, su prueba, fixture y runner nuevos.
- PAS? docs:check (697 specs), governance:check (29 pol?ticas), components:check y sdd:check, con colisiones hist?ricas informadas y respetadas.
- PAS? git diff --check. Plugin governance-check FALL? por registry derivado antiguo, no por el slice; no se cambi? el plugin.
- NO EJECUTADO verify/build general, shell autenticado, zoom nativo ni lector real.
