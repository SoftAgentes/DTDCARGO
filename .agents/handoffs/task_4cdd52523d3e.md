# SDD-0687 fase 3: adaptadores Costing y Agentes

OBJETIVO ORIGINAL: localizar lectura de fmtMoney (Costing) y formatCostUsd/formatTokens/formatLatency (Agentes) desde base exacta 9d4a48a8ccac58f2d0b023bb7adacbe224c808c7. Rama hija SoftAgentes/rebrand-0687-costing-agentes-lectura, worktree homónimo, owner c49749fb-48cf-4982-b238-3c69f70ce693. Sin Reportes, fuentes de métricas, servicios reales, push o producción.

COMPLETADO e inventario:

| Superficie/consumidor | Contrato previo conservado | Adopción de lectura |
|---|---|---|
| Costing fmtMoney, usado por money del CostingClient en resumen, ranking, desglose, ruta/cliente, plantillas y forecast | USD/VES, convertUsd previo; cero decimales, Intl redondea unidades; prefijo $ o Bs. antes del signo | fmtNumeroPantalla(value,{min:0,max:0}); $1.000, Bs.36.450; negativo $-1.000 conserva orden previo |
| CostingClient porcentaje promedio, ranking, participación, ruta/cliente, forecast | Siete toFixed: un decimal salvo ranking resumido cero; sinTasa oculta margen/porcentaje; cliente sin revenue dice Sin revenue | Localizar Number(toFixed) con el mismo min/max, sin cambiar empates binarios anteriores ni ecuaciones |
| CostEditorDrawer extra del resumen de margen | toFixed(1) | Misma presentación localizada; inputs, acción y costos canónicos intactos |
| Agentes formatCostUsd | null/undefined raya; cero $0.00; n<0.01 umbral; resto Intl con 2..4 decimales | $0,00 / <$0,01 / $1.234,5678 usando primitiva con 2..4 decimales |
| Agentes formatTokens | null raya; <1000 cifra literal; <1000000 división por mil, toFixed(1)K; resto /millón toFixed(2)M | Mismos umbrales/escala y sufijos existentes; 1,3K / 1,25M, cero sin sufijo |
| Agentes formatLatency | null raya; <1000 ms; <60000 /1000 toFixed(1)s; resto floor minutos + floor segundos remanentes | 999,5ms / 1,3s / 1.000m 0s; conserva 59999->60,0s (no promover a minutos antes del umbral) |
| AgentKpisRow | Activos/Runs/Aprobaciones enteros y gasto MTD a 2..4; errores texto | Conteos visibles agrupados con helper; gasto adopta adaptador; sin cambiar agregados |

Consumidores equivalentes inventariados por git grep: AgentKpisRow, RunsTable (fila, modal de run y latencia de tool call), SkillCard, detalle admin/agentes/[skillSlug]/page.tsx (estimación) y admin/agentes/page.tsx (gasto/presupuesto). Todos llaman los adaptadores: se alinean sin modificar carga ni sus DTO. Fechas siguen su formateo es-VE previo. No se agregó K/M a ninguna superficie nueva. No se alteró budgetUsagePct (clamp 100), enum, estado de run, status badges ni contexto de permisos.

Clasificación de datos y extremos:
- Costing: montos canónicos/costos/revenue y rate siguen number sin locale. convertUsd conserva su fallback num para NaN y su multiplicación display VES. La moneda se desactiva cuando no hay tasa; no se inventa FX. Margen negativo es válido por dominio y se prueba con cifras largas y porcentaje de seis cifras. Cero conocido sigue $0 y 0,0%; parcial conserva raya, subtotal y Sin tasa. No cambia sort ni sumas.
- Agentes: token/latencia operativa y costos suelen ser no negativos; no se añade validación a estos helpers. Dominio de entrada sigue nullable number, no se convierte ausencia a cero. Negativos de tokens/latencia preservan signo; costo negativo sigue el umbral legado <$0,01 (no se presenta como regla nueva). Nonfinite no se declara dato válido ni se sanea la fuente. BudgetUsagePct y raw DB int/numeric no cambian.
- Redondeos previos se preservan incluso cerca de frontera: 999999 tokens -> 1.000,0K; 1000000 -> 1,00M; 59999ms -> 60,0s; 60000 -> 1m 0s. La comparación metamórfica quita separadores y contrasta la salida con toFixed original.
- Costos USD a 4 decimales mantienen redondeo Intl: 0.01005-> $0,0101; importe largo 123456789.12345 -> $123.456.789,1235. No usar fmtUsd de dos decimales aquí porque perdería precisión.

VALIDACIÓN:
- PASÓ banco focal 69/69 en 5 archivos: adaptadores, Agentes consumidor, Costing consumidor, tipos Costing y Costing sin-tasa. Primera corrida 67 PASÓ/2 FALLÓ por expectativa vieja 0.0% y selector ambiguo de test nuevo; corregidos sin retirar controles sin tasa.
- PASÓ regresión adicional 35/35 en adaptadores + Agentes (incluye preservación de toFixed y comportamiento legado fuera de dominio). Las cantidades se solapan, no sumar.
- Consumidores reales: CostingClient resumen/ranking con monto largo, margen negativo y porcentaje; Agentes KPI y RunsTable fila/modal con tokens K/M, costo 4 decimales y segundos. Props antes/después iguales. Costing buildCostingCsv se compara antes/después y conserva su salida canónica. Editores ajenos a la lectura mockeados en prueba Costing, no se simulan sus KPI ni el motor.
- Evidencia local de lectura sintética: %TEMP%/dtd-task_4cdd52523d3e/costing-lectura.json y agentes-lectura.json (DOM completo, DTO original y CSV donde aplica). Pruebas DOM, no evidencia de layout/navegador.
- PASÓ cierre de consumidores con evidencia durable: 3/3 en Agentes fila/modal y Costing resumen/ranking, con props y CSV iguales antes/después.
- Tipos focales PASÓ (fuentes modificadas + tests nuevos + transitivas). Primer fixture de run tenía estado success/succeeded fuera del enum; corregido a ok, sin cast que lo oculte. ESLint focal PASÓ; diff --check PASÓ.
- Dependencias: junction al node_modules rebrand-0686-menu-portal con lock idéntico FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D. Sin instalación. Vitest usa un worker. La primera comprobación de tipos se inició antes de terminar el primer banco por error de secuenciación; corridas posteriores se separaron. No se hizo verify/build global.

API compartida: no necesita ampliación; usa fmtNumeroPantalla(n, opciones) ya integrado en 9d4a48a8c y conserva precisión por defecto ajena. lib/shared/cifras.ts y Reportes intactos.

Revisión React (skill vercel:react-best-practices): cambios de render puro, sin hooks/efectos nuevos, sin fetch ni waterfalls, estado/keys/eventos y boundaries client conservados. Componentes y tokens sin rediseño. NUM-01: cumplimiento de separadores y precisión declarada; permisos/PII no aplican. SDD/allowlist de slice no promueve reglas.

COMMITS: corte local propio, consultar git log -1.
PR / BRANCH: sin push/PR, rama hija arriba.
PENDIENTES DE ESTA TAREA: revisión independiente; navegador intensivo en cola tras build del conjunto según encargo, cifras largas no declaradas libres de clipping hasta medir. El editor y páginas server equivalentes se inventariaron, no se recorrieron autenticados.
FUERA DE ALCANCE DETECTADO: validación de fuente de métricas/valores inválidos; no se cambia contrato financiero. No se ejecutan servicios de agentes.
HANDOFF AL DIRECTOR: revisar SHA local y anexar este banco al conjunto, conservando browser post-build y estados de cobertura. La spec global no se declara completa.

Memoria compartida: pull --ff-only falló con Cannot fast-forward to multiple branches; no se reescribe su historia ni se publican notas por este encargo sin push. No hay regla nueva para incorporar al cerebro.
