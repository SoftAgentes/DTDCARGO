# SDD-0687 fase 3 — candidata desde main

Owner: orca-1af72697-money; sesión 1af72697-ec08-43a1-9e54-5902b4bc6eb2.
Base: d26a2e7879d155a87ab3fb0ba9c2d90ea256d02c. Hijo Orca 0687-money-fase3-local, rama SoftAgentes/0687-money-fase3-local; guard y claim verificados antes de editar.

## OBJETIVO ORIGINAL
Cambiar únicamente la presentación predeterminada fmtUsd/fmtAmount conservando contratos de main; candidata local sin publicación ni servicios.

## Alcance previo
lib/money.ts, lib/shared/cifras.ts, lib/money.test.ts, lib/studio/__tests__/quote-whatsapp.test.ts, lib/studio/accounting/__tests__/ingreso-periodo.test.ts, lib/studio/direccion/__tests__/queries.test.ts, lib/studio/renditions/__tests__/renditions.test.ts, lib/money-consumidores.test.tsx, docs/specs/0687-rebrand-cifras-formato-ve/spec.md y este handoff.
Dependencias existentes de sdd-0713-embarques-recepcion-ve: lock instalado y local SHA256 9123d03cbccc1510dd78c6347b98c0c93f35a68be131d9d8dc84bd7bf44e4d9d; sin instalación. Solo unitarias ligeras en serie. Verify/navegador reservados a otra tarea.

## Contratos
Ampliación de pruebas antes de editar: lib/shared/__tests__/equivalente-bs.test.ts y app/studio/_components/EquivalenteBs.test.tsx. Ambos consumen textoEquivalenteBs, que llama fmtAmount; solo se actualizan literales de monto. Tasa con cuatro decimales conserva contrato para fase posterior.
Reutilizar exclusivamente fmtUsdPantalla de la composición; conservar Number, fallback cero y -0 de main. Compacto conserva función histórica; tarjetas completas pertenecen a la adecuación posterior de Reportes. Entrada y serialización canónica intactas.

## COMPLETADO / evidencia
Candidata local preparada, sin trasladar ramas completas. Único producto: default money y helper USD compartido equivalente al de e3b75e48c. Se conservó el resto de cifras.ts byte por byte, incluidos parsers. fmtAmount conserva Number/fallback y ausencia de símbolo; fmtUsd conserva signo antes del dólar y -0. Los callers conservan moneda y guardas propias.

Inventario de Dirección: LOCALAPPDATA/DTD-rebrand-evidencia/0687-money-fase3/inventario-d26a2e7879d155a87ab3fb0ba9c2d90ea256d02c.json: 42 archivos/40 sin pruebas; es importación directa, no censo transitivo. Lectura adicional por rg: alias fmtUsdBase en LedgerTab conserva cero como raya; selección local fmt USD/RMB conserva moneda. Reexport money → printable → rendition-csv y consumidores Rendiciones: CSV usa amount/amountUsd y totales numéricos directamente, nunca la cadena humana. printable genera texto y totales de presentación; prefijo USD delante sigue en su texto y UI. quote-types usa fmtAmount en buildQuoteBreakdown → WhatsApp y estimado PDF; cálculos previos siguen Number, sin parsear presentación. equivalente-bs usa fmtAmount para monto humano, conserva precisión propia de tasa (fase posterior). Contabilidad/format, receipt-template, dashboard-kpi-queries y ficha-empleado tienen contratos propios: no se confundieron con reexports de money. No se identificó parseo/persistencia de esta presentación en las rutas trazadas; no es garantía transitiva de todo el repo.

Contraste real: LOCALAPPDATA/DTD-rebrand-evidencia/0687-money-fase3/contraste-local.cjs y contraste-local.json. Transpilación TS y ejecución de fuentes main, 7993cd1f2, e3b75e48c y candidata; cuerpo compacto idéntico y paridad en 18 entradas (cero, -0, centavos, negativos, miles, umbrales, ausencias, coerción y MAX_SAFE_INTEGER). Conserva incluso 999.5 → $1,000 y 999999 → $1000K: son contrato histórico, no formato humano aprobado para filas finales. La composición añade fmtUsdCard y migra consumidores Reportes en otro corte; no se importó ese alcance. La enmienda final de Reportes en 3e6519a0 exige tarjetas/filas completas con separadores VE: queda explícitamente pendiente aquí.

## VALIDACIÓN
PASÓ: 409 casos únicos en nueve archivos, corridas seriales maxWorkers=1/no-file-parallelism: money 24; seis archivos (consumidores reales, WhatsApp inicial 11, Rendiciones, ingreso-periodo, direccion/queries, cifras) 347; equivalente-bs y componente Studio/portal 34; WhatsApp ampliado 15 reemplaza sus 11 anteriores. Incluye render estático real CommercialCard con 1234.5/-80.25/0, mensaje WhatsApp con esos tres y centavo, CSV real con esos tres y centavo; no son observación de navegador. CSV y objetos mantienen valores numéricos. WhatsApp conserva su orden histórico $-80,25 al prefijar $ a fmtAmount; fmtUsd produce -$80,25. Sin homogeneizar contratos distintos.
PASÓ ESLint focal money/cifras/pruebas nuevas y git diff --check. Advertencia Vite heredada de configuración CommonJS, sin fallo. Dos intentos iniciales fallaron por edición de pruebas/expectativa de signo del caller; corregidos preservando operandos originales y contrato real, sin debilitar pruebas.
NO EJECUTADO: verify completo, tipos/build general, navegador, CI y gates generales por turno reservado a task_82f031c3170c. No servicios, datos reales, installs ni remotos. NUM-01: cumplimiento de separadores y conservación canónica en el alcance probado; permisos y componentes nuevos no aplica. Sin aceptación global de SDD.

## COMMITS / PR / BRANCH
Commit local que contiene este documento; rama SoftAgentes/0687-money-fase3-local, sin push ni PR.

## PENDIENTES DE ESTA TAREA
Revisión independiente y controles integrales coordinados por Dirección antes de integrar. Docs actualizados: adenda SDD y este handoff; no cambia estado global.

## FUERA DE ALCANCE DETECTADO
Tarjetas y otras salidas Reportes, tasas, PDFs y salidas fases 4–6 mantienen sus contratos propios pendientes. No se editaron Tracking, SDD-0688, marketing ni integraciones.

## HANDOFF AL DIRECTOR
Revisar candidata sobre base exacta; mantener distinguido corte local de cierre integral. Sin publicación, PR, merge ni deploy. dtd-cerebro actualizado al inicio; no se publica nota remota por prohibición explícita de cambios remotos de este encargo.
