# SDD-0686 · corrección de fichas · task_e62ce137021e

## OBJETIVO ORIGINAL
Corregir tinta de dos chips FCL sobre navy y sello que tapa párrafo móvil.
Base fc36b40c58c2094f47f3d22f6b11c84ee67c6c23; rama SoftAgentes/rebrand-0686-fichas-web.
Owner worker-73c4b687; sesión 73c4b687-c704-45e9-83d8-f2253bb06cdb.
Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0686-fichas-web.

## COMPLETADO
Revisada cascada base y descendientes capa-llegada/origen/tramites antes de editar.
Chip de acción: azul claro canónico sobre navy sólido; capas conservan su override claro.
Sello en flujo con margen de tokens; identidad y contenidos conservados sin cambiar JSX ni CTA.
Chip largo de Inspección ahora refluye para no recortarse a 320.
Leídos BRAND, índice diseño, Norte y ui-check; sin nuevas fuentes, colores ni superficies.
UI-CHECK: correcciones de prioridad alta resueltas; hero claro y logo primary preservados.
El sello aumenta la altura del héroe también en escritorio: costo deliberado de reservar espacio.

## VALIDACIÓN
- PASÓ guard y claim antes de editar; base exacta y estado inicial limpio.
- PASÓ sdd:check (colisiones históricas aplicadas reportadas por el gate), docs:check y governance:check.
- PASÓ Vitest directo: 1 archivo, 16 pruebas, fase3b2c-paginas-contract.
- PASÓ arnés SSR Chromium: FCL/LCL/Inspección a 320/375/1200; nueve casos.
- AA mínimo de todos los chips: 7,00:1 en FCL/LCL; 6,76:1 en Inspección.
  Calcula composición alfa contra extremos del gradiente o fondo claro computado.
  El primer intento solo con tinta clara falló 3,65:1 y motivó fondo navy sólido.
- Cero letras del párrafo detectadas bajo el sello con Range + elementFromPoint.
  Separación de cajas con rotación: mínimo 18,05 px; cero desborde de página.
- Inspección visual de capturas móvil y escritorio; sello, wordmark y jerarquía conservados.
- NO EJECUTADO build/verify generales por restricción de turno del encargo.
- pnpm exec abortó gestión de dependencias por NO_TTY; no se autorizó ni hizo instalación.
  Se usó Node con el Vitest preexistente y junction local al node_modules del checkout principal.

## EVIDENCIA REPRODUCIBLE
Desde este worktree: `node .agents/handoffs/0686-fichas/observar.mjs`.
Salida: LOCALAPPDATA/DTD-rebrand-evidencia/0686-web-paneles/corregido,
con capturas y resultados.json. El arnés del Director original permanece en la carpeta padre.
Carga páginas, CSS Tailwind y fuentes reales; sustituye Nav/Footer/Analytics y bloquea red.
No levanta servicios ni envía formularios; no prueba hidratación ni navegación Next completa.
No se afirma AA de toda la página: los ratios automáticos cubren chips, no un audit completo.

## COMMITS
Commit local de este ajuste; obtener SHA exacto con `git rev-parse HEAD`.

## PR / BRANCH
Sin push, PR, merge ni producción. Rama indicada arriba.

## PENDIENTES DE ESTA TAREA
Director: revisión independiente y turno para cierre general antes de integrar.

## FUERA DE ALCANCE DETECTADO
Sin cambios ajenos absorbidos. La página usa navegación externa omitida por el arnés.

## HANDOFF AL DIRECTOR
Impacto documental: spec y allowlist enfocada actualizadas aquí; sin política nueva.
Aceptar el cambio de altura del héroe al revisar las capturas locales.
