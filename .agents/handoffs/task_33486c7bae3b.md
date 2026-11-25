# Buscador: validación y recuperación · task_33486c7bae3b

## OBJETIVO ORIGINAL / contrato previo
Resolver P2 de prioridad de identidad con espacios y marcado inválido ante fallo de servicio en eb37bafb5. Hijo rebrand-0687-buscador-recuperacion sobre eb37bafb5c27b227b192ce1f997b36ade80dc8ba; rama SoftAgentes/rebrand-0687-buscador-recuperacion. Owner orca-148793cd-recuperacion; sesión orca_session_id:148793cd-7371-45f7-af4f-9bc095a5f584. Guard/claim y árbol limpio antes de editar; commits anteriores conservados, sin subagentes, servicios reales ni publicación.

Allowlist: classify.ts, types.ts, search-action.ts, global-search.test.ts y search-action.test.ts de lib/studio/global-search; GlobalSearchModal.tsx y GlobalSearchModal.entrada.test.tsx de app/studio/_components/wiring; SDD-0687 y este handoff. No se modifican parser humano, importadores, queries canónicas, permisos ni datos reales.

## Hipótesis comprobadas por lectura
classify quita espacios antes de contar dígitos y no exige cadena contigua para prioridad de identidad. GlobalSearchResult.error es string sin categoría; modal marca inválido ante cualquier error. runSearch no captura rechazo y limpia loading solo en resolución válida; token se invalida al empezar la petición, no al editar/cambiar faceta/vaciar el campo. Resultados anteriores permanecen durante debounce/loading.

## Ejecución / validación
Implementación y validación focal completas; evidencia abajo.

## FUERA DE ALCANCE
Cerebro compartido: pull ff-only rechazado por divergencia; se conserva ese repo sin resolverla. La base conserva cinco errores TS2769 conocidos de NewReceiptDrawer.cierre.test.tsx ajenos a este corte.

## COMPLETADO
- Solo /^\d+$/ toma prioridad de identidad sin prefijo: 12345678 sigue siendo cédula; 12 345 678 queda como candidato monetario inválido y usa ayuda de parseDinero. No se cambian los prefijos explícitos de código/identidad ni el parser compartido.
- GlobalSearchResult.error ahora es GlobalSearchError con kind validation|service y message. Productores y lectores reales de ese contrato se actualizaron juntos. Error de parser se etiqueta validation; fallo de query service, sanitizado. El catch de rechazo/transporte del modal crea un error service sin detalles privados y conserva la consulta.
- aria-invalid solo responde a validation. Ambos mensajes se enlazan al input por aria-describedby; el operativo usa status cortés y ofrece Reintentar búsqueda. La ayuda de campo de validación no es live region y no ofrece un reintento inútil sobre la misma entrada inválida.
- Se invalida el token en el evento de edición/cambio de faceta, antes del debounce, y al limpiar/desmontar. Se retiran inmediatamente resultados/errores previos. Reintento genera token nuevo. try/catch/finally solo actualizan resultado/loading si la petición sigue vigente; una respuesta/rechazo anterior no afecta a la nueva.
- Reintentar conserva término y faceta. Clic en Todo cuando ya es la faceta activa no borra los resultados ni lanza otra consulta. aria-busy permite observar loading; cero éxito/resultado obsoleto tras vaciar el campo.

## VALIDACIÓN
- PASÓ: 72/72 pruebas en tres archivos, serial maxWorkers=1, 16,83 s. Antes de añadir control de faceta, primera tanda 71/71.
- Spies de action con scopes undefined/invoices/payments: todos los inválidos, incluido 12 345 678, exigen cero getClientByCedula, listClients, listShipments, listQuotes, listInvoices y searchReceipts. Se conservan los registros sintéticos 12.5 vs1250 y negativos/cero. Los errores operativos con 12.50 válido se tipifican service en ambos scopes; no filtran la excepción privada.
- Identidad contigua 12345678 y prefijada V-12345678 conservan match exacto; código y fecha mantienen su cobertura. Nunca se llama DB real.
- jsdom: campo inválido/descriptivo ante validation; campo 12.50 válido y conservado ante servicio o transporte; aria-describedby del mensaje operativo, reintento mismo término/faceta, loading recuperable y resultado nuevo. Prueba rechazo antiguo durante debounce, fallo antiguo mientras hay petición nueva, vaciado durante vuelo y cambio de faceta para el mismo término antes del debounce. Se verifica que no hay status/error ni hits obsoletos.
- PASÓ: tipos focales con TypeScript real, --noEmit, incremental false, sobre los tres tests raíz, vitest.setup y sus dependencias de producto reales, usando tsconfig del repo mediante extends. Configuración externa en TEMP/tsconfig-buscador-recuperacion.json. El primer intento omitió las declaraciones globales de Next y produjo TS2882 de server-only; se incorporó node_modules/next/types/global.d.ts real, sin stubs ni desactivar checks, y la corrida final terminó exit 0 sin diagnósticos. No se repitió typecheck global ajeno a este corte ni se afirma que sus cinco errores previos estén resueltos.
- PASÓ: governance:check (29 políticas), components:check (9 fuentes), docs:check (697 specs), sdd:check con choques históricos exceptuados, diff --check. ESLint estricto de todos los TS/TSX del corte se registra al cierre.

## Gobernanza / impacto documental
NUM-01 conserva interpretación y precisión acordadas. ERR-01 distingue campo vs fallo de servicio, mantiene edición y recuperación, sin SQL ni detalle interno. A11Y focal: relaciones del campo y status operacional probados en DOM; no se certifica lector real ni A11Y completa. CMP/VIS: modal, botones/clases/tokens existentes, sin sistema visual nuevo. Cumplimiento propio focal, sujeto a revisión independiente. SDD-0687 actualiza allowlist y comportamiento; no es cierre global ni nueva autorización.

## COMMITS / PR / PENDIENTES / HANDOFF AL DIRECTOR
Commit local propio sobre eb37bafb5, SHA exacto en recibo al coordinador. Rama SoftAgentes/rebrand-0687-buscador-recuperacion; los commits previos quedan intactos. No cambios en worktrees ajenos, parser compartido/importadores, permisos ni queries canónicas. Sin instalación, build, verify general, servicios, datos reales, push, PR o publicación. Pendientes locales: ninguno; revisión independiente/CI/integración del Director y errores de tipos ajenos fuera del encargo.

Cierre: ESLint --max-warnings=0 pasó sobre los siete archivos TS/TSX modificados; git diff --check sin hallazgos. Cero delta respecto a eb37bafb5 en parser compartido, importadores, invoice-queries, payment-queries y matriz de facetas. Evidencia local: LOCALAPPDATA/DTD-rebrand-evidencia/0687-buscador-recuperacion (logs de pruebas y tipos focales, configuración usada). Claim se libera tras el commit; no se borra rama ni worktree.
