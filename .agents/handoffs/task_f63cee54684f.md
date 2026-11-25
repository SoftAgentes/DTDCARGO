# Buscador: entrada humana de dinero · task_f63cee54684f

## Contrato previo a edición
Base 96fa1d067; hijo rebrand-0687-buscador-entrada, rama SoftAgentes/rebrand-0687-buscador-entrada. Owner orca-148793cd-buscador; sesión orca_session_id:148793cd-7371-45f7-af4f-9bc095a5f584. Guard y claim pasaron antes de editar. Sin DB, servicios, importadores bancarios, cambios de permisos, push ni publicación; dependencias existentes enlazadas sin instalación.

Allowlist: lib/studio/global-search/classify.ts, search-action.ts, global-search.test.ts, search-action.test.ts; app/studio/_components/wiring/GlobalSearchModal.tsx y prueba focal nueva GlobalSearchModal.entrada.test.tsx; SDD-0687 y este handoff. No se modifica parser humano compartido, queries canónicas ni importadores de estados de cuenta.

## Evidencia inicial
classify reconoce números con separadores pero no negativos; parseAmount elimina todos los puntos y acepta agrupaciones/múltiples puntos. search-action lista facturas antes de comprobar amount; el camino de pagos entrega amount undefined ante lectura inválida. Modal no muestra result.error, por lo que debe exponer la ayuda del parser junto al campo. El formato/parser de estados de cuenta es otro módulo y se conserva.

## Ejecución / validación
Implementación y validación focal completas; resultado de tipos y pendientes ajenos abajo.

## COMPLETADO
- classify conserva el orden código → fecha → identidad; números con signo, decimal inicial y candidatos numéricos mal formados siguen ruta amount para recibir ayuda, no fan-out libre. Una secuencia larga de dígitos sin signo/separador/$ sigue siendo identidad.
- leerMontoBusqueda reutiliza parseDinero sin opciones de precisión nuevas (dinero: dos decimales). Solo se retira un $ de prefijo, también tras el signo; no se eliminan puntos ni espacios internos. parseAmount conserva API number|null como adaptador del resultado compartido.
- search-action valida el resultado después de calcular gates/candados y antes del fan-out; devuelve el mensaje del parser y ningún grupo ante inválidos. Ambos runners además rechazan null antes de llamar sus queries; pagos nunca sustituye una lectura inválida por amount undefined. El camino válido de facturas conserva listInvoices y su filtro local/tolerancia previa (<0.5); no se cambia API ni canoniza filas. Pagos conserva filtro/tolerancia de searchReceipts.
- El modal pinta error cerca del campo, ligado por aria-describedby y aria-invalid; sin región viva mientras se escribe, sin borrar el texto. Oculta el error anterior al cambiar el término y no lo confunde con No hay resultados.

## Expectativas históricas y controles negativos
| Entrada | Antes | Ahora |
|---|---|---|
| 1.5 / 1,5 | 15 / 1.5 | ambos 1.5 |
| 12.50 / 12,50 | 1250 / 12.5 | ambos 12.5 |
| 1..5 | 15 | inválida y ayuda, cero listados |
| $1.500,50 | 1500.5 | inválida; control positivo $1500,50 = 1500.5 |
| 1.000 | 1000 | inválida por tres decimales; control positivo 1000 = 1000 |
| -12.50 | parseAmount devolvía -1250 y classify texto | amount válido -12.5 |

Las pruebas de gate que usaban $1.500 ahora usan $1500 para seguir probando permisos sobre entrada válida; el rechazo de la forma anterior se prueba aparte. No se cambian fixtures canónicos ni importadores para conseguir verde.

## VALIDACIÓN
- PASÓ: primera tanda, 63 pruebas del clasificador y action, un worker.
- PASÓ: tanda final, 255/255 en cinco archivos, 15,01 s, maxWorkers=1: global-search.test, search-action.test, GlobalSearchModal.entrada.test, cifras.test y statement-parser.test (este último contrato externo permanece intacto).
- Consulta sintética con facturas/recibos USD de 12.5, 1250, -12.5 y 0: literales independientes y resultado por id exacto para ambos separadores; el doble de recibos devolvería todos los registros si faltase amount, para detectar una consulta amplia accidental. Se verifica el filtro canónico entregado y JSON de fixtures idéntico antes/después.
- Inválidos probados sin scope y con invoices/payments explícitos: 1..5, agrupación mixta, 1.000, exceso de precisión, espacios internos y doble signo. Se exige cero llamadas a todas las list* y searchReceipts; candados de commercial conservados. Código F-/S-, fecha dd/mm/aaaa y match por documento mantienen sus pruebas/expectativas reales, sin consulta externa.
- DOM/jsdom del modal: texto inválido conservado, mensaje literal del parser, relación accesible por id, sin live region y corrección a 12.50 sin error viejo. No es inspección visual de navegador ni certificación A11Y integral.
- PASÓ: ESLint de seis archivos TS/TSX con max-warnings=0; governance:check (29 políticas), components:check (9 fuentes), docs:check (697 specs), sdd:check con choques históricos exceptuados.
- Tipos completos tsc --noEmit --incremental false --pretty false: FALLÓ, exit 2, solo cinco TS2769 ajenos en app/studio/(app)/cn/_components/NewReceiptDrawer.cierre.test.tsx:42,56,57,66,77 por exact en getByRole. El archivo no tiene delta respecto a la base; cero diagnósticos en archivos del buscador. No se reparan tests de otro slice ni se declara verde global.
- Git verifica cero delta contra 96fa1d067 en partner-finance, parser humano compartido, invoice-queries y payment-queries. No cambio de RBAC, importadores, DTO ni importes guardados; nada de DB real, servicios, build, verify general, push, PR o publicación.

## Gobernanza / documentación
Cambio de comportamiento documentado y allowlist exacta en SDD-0687. NUM-01: reutiliza interpretación/precisión acordadas y no reinterpreta salidas localizadas; ERR-01: ayuda visible próxima al campo, recuperable y ligada; CMP/VIS: se reutiliza modal, tokens y tipografía existentes. Clasificación propia: cumplimiento focal; permisos y datos personales no aplican al delta. Revisión independiente pendiente, sin convertir esta nota en aprobación ni cierre global de SDD.

## COMMITS / PR / PENDIENTES / HANDOFF AL DIRECTOR
Commit local de esta entrega, SHA exacto en recibo al coordinador; rama SoftAgentes/rebrand-0687-buscador-entrada. Revisión independiente/CI/integración fuera del encargo. Handoff documenta evidencia y límites, no concede publicación ni requiere datos reales.

## Evidencia durable y cierre
Recibo original del Director leído en LOCALAPPDATA/DTD-rebrand-evidencia/0687-buscador-entrada/antes-96fa1d067.json (base 96fa1d067cb601773f50a1c593c83940f864fa70). Nueve casos reevaluados con clasificador/parser real en despues-worker.json y generador despues-worker.cjs; log focal tests-worker.log y tipos-worker.log. Se conserva el recibo original. El JSON posterior se regenera después del commit para anclar HEAD exacto.

FUERA DE ALCANCE DETECTADO: los cinco errores de tipos del fixture NewReceiptDrawer descritos arriba, sin delta propio; integración de ese arreglo es del slice correspondiente. La implementación del buscador no depende de corregirlos para pasar su suite focal. Pendientes locales: ninguno; revisión independiente/CI e integración por el Director.
