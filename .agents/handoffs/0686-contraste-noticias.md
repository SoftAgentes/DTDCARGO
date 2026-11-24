# SDD-0686 ? contraste de Noticias, fase 3

## OBJETIVO ORIGINAL
Corregir Art?culo y SEO con el componente real, ambos temas y escritorio/m?vil; conservar criterios editoriales, copy y gates.

## COMPLETADO
Owner/sesi?n: 94391034-3d3b-46a6-956d-3a8ea93cdc27. Task task_9703ffc3b030 / dispatch ctx_2523f389ffa6.
Worktree: `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0686-contraste-noticias`.
Rama: `SoftAgentes/rebrand-0686-contraste-noticias`. Base: `fc36b40c58c2094f47f3d22f6b11c84ee67c6c23`.
Guard y claim comprobados antes de escribir. Dependencias existentes mediante junction al checkout principal; sin instalaci?n ni copia de secretos.

Se confirm? que `[data-theme="dark"]` hereda tokens a trav?s de un wrapper `data-theme="light"`: light no tiene regla de restablecimiento. Los tokens claros web ya existen. Art?culo ahora asigna alias dentro de su propio alcance. Los resets sin capa `button`/`a` de Studio prevalecen sobre utilidades Tailwind: CSS espec?fico restaura fondo/tinta/borde y sus estados. La transici?n excluye el contorno para hacer inmediato el foco. M?tricas, ?xito textual y marcadores usan tinta neutra; el marcador mantiene borde ?mbar. El enlace Publicado es acci?n azul con texto de contraste. Sin cambios de texto, l?gica editorial, score ni callbacks.

## VALIDACI?N
- PAS?: render SSR real + CSS Tailwind compilado + Studio, Chromium, siete fixtures ? dos anchos (390/1200) ? ambos temas. Incluye nodos de texto directo junto a iconos, controles hover y foco, publicaci?n habilitada con texto suficiente y bloqueada para corto/vac?o/carga/VERIFICAR. Sin servicios ni acciones reales.
- PAS?: textos activos ?4,5:1 con fondos alfa compuestos; m?nimo observado 4,68:1. Sin desbordamiento horizontal. Disabled se conserva y se excluye de AA seg?n su excepci?n; opacidad de disabled no representa texto activo.
- PAS?: Vitest focal `noticias-web-marcas-verificar.test.ts`, 10/10 (2,52 s). Protege rechazo editorial desde servidor con dobles, sin servicios.
- PAS?: 52 controles activos medidos: hover ?4,5:1 y foco ?3:1 contra papel; contorno de 2 px. Inspecci?n visual de capturas m?vil con marcador y escritorio con enlace Publicado.
- PAS?: `git diff --check` y sintaxis del arn?s con `node --check`.
- NO EJECUTADO: verify/build generales, por instrucci?n de turno fuerte. No hay instalaci?n, push, PR ni publicaci?n.

Evidencia externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0686-noticias/`. `antes-worker.json` reproduce la observaci?n original. `antes-v2/resultados.json` ampl?a el componente base por SHA (MarkdownLite ya llevaba tinta neutra en esa corrida; no usarla como antes del marcador). `despues-final/` contiene JSON versionado, hash y capturas de los 28 escenarios; ejecutar `node scripts/qa-noticias-articulo.cjs` desde un checkout con dependencias genera evidencia en `despues/` por defecto. El script conserva tokens usados inline para evitar poda de Tailwind y compone fondos transparentes. No requiere archivos temporales de producto. Direcci?n dej? validaci?n independiente en `verificacion-director/`.

L?mites: SSR sin hidrataci?n; no prueba portapapeles ni transici?n temporal Copiado ni callbacks reales. Los estilos de Copiado se revisaron en fuente. No se evalu? contraste de iconos decorativos como texto. Las capturas son del componente real aislado, no del flujo conectado completo.

## COMMITS
Commit local selectivo de esta entrega; consultar `git log -1`. Ning?n duplicado temporal de producto incluido.

## PR / BRANCH
Sin push ni PR, seg?n encargo. La rama queda para Direcci?n.

## PENDIENTES DE ESTA TAREA
Turno fuerte para verify/build y revisi?n independiente de cabeza exacta por Direcci?n. Confirmaci?n visual humana del flujo conectado si se exige para integrar.

## FUERA DE ALCANCE DETECTADO
Otros pasos del generador y errores generales ajenos no se auditaron. El orden m?vil previo (art?culo antes de SEO) se conserva.

## HANDOFF AL DIRECTOR
Allowlist y aceptaci?n focal en la SDD. Impacto documental: spec y este handoff; no cambia pol?tica ni estrategia editorial. Revisi?n ui-check: tokens existentes, sem?ntica neutra para m?tricas, acci?n azul, foco expl?cito, empty/loading/error/disabled cubiertos; sin hallazgos bloqueantes en el alcance. La SDD global permanece abierta. No se crean nuevas reglas de memoria compartida; esta evidencia queda en su handoff can?nico.
