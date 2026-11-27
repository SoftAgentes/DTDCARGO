# SDD-0688 F9 — máximos de Embarques

## OBJETIVO ORIGINAL
Task task_a2b1b7d0c5fd, dispatch ctx_50098ae6e38b, owner/sesión
d93bef51-49bd-409c-9a57-60b7f8ec005e. Rama SoftAgentes/f9-embarques-topes-0688,
base exacta 34d2fdecd667608ae029eabaeaf94f07e538c3d3. Árbol inicial limpio;
guard y claim confirmados ambos exit 0 antes de escribir. Skills Worker,
orchestration y orca-cli consultadas. Alcance: sitios 20 y 22, spec y handoff.

## COMPLETADO
Dictamen 20 (df8f88ca72ad863848267e98): redundante en consumidores actuales;
se retira exclusivamente maxWidth 100% del exterior de GroupedTable.
Dictamen 22 (c476d89ff3ef9456c5189642): redundante en consumidores actuales;
se retira exclusivamente maxWidth 100% del TableFrame. Mínimos intactos.

Contrato estático, líneas de la base (el candidato desplaza una línea):
- EmbarquesClient.tsx:423: raíz bloque con maxWidth 1280 y width auto.
- :710-740: ambos consumidores locales; DDP anidado en ListaDeContenedores,
  fallback directo. No se exporta GroupedTable para consumidores externos.
- :1036-1062: lista flex column, secciones stretch, overflow hidden.
- :1204-1230: cuerpo DDP solo abierto, flex column con padding, alineación
  stretch predeterminada; ningún width no automático en el marco exterior.
- :1759-1786: exterior div bloque, sin clase, minWidth 0, borde, overflow hidden;
  hijos div bloque. Max-width no crea por sí solo un ancho.
- :1910-1914: TableFrame solo montado cuando isOpen; width auto, mínimo 0,
  border-box. Colapsar desmonta tabla/marco, no crea otra regla de ancho.
- app/studio/_components/ui/DataTable.tsx:95-111: div sin clase ni width,
  overflowX auto y overscrollBehaviorX contain; props/style del consumidor.
- embarques-grupos.css:1-5: width 100% y table-layout fixed aplican a TABLA,
  no a los dos div. Mínimo interno 1098/1206 según Adjuntos (:1759).
  Ese mínimo genera scroll local; no es el ancho exterior del marco.
- app/studio/tokens.css:543: border-box global. app/globals.css:485 también
  fija border-box; no se encontró selector global que imponga ancho a estos div.
- app/studio/(app)/layout.tsx:196-246: shell flex, main flex column minWidth 0,
  content width 100% y padding. studio.css:2874 limita content por token.
  PresentacionCarga.tsx:105-106 usa display contents. La sidebar no convierte
  GroupedTable ni TableFrame en ítems de grid/flex horizontal intrínseco.
Las grids del encabezado (:601-624 y :1793) son descendientes, no padres de
los marcos. No se halló estado real que asigne width distinto de auto a estos
dos elementos. El estiramiento transversal del cuerpo DDP y el bloque fallback
resuelven el ancho disponible sin necesitar el máximo.

## VALIDACIÓN
Banco externo: %LOCALAPPDATA%/DTD-rebrand-evidencia/task_a2b1b7d0c5fd.
run.cjs, audit.mjs, measurements.json y summary.json reproducen el contraste.
Preflight observado: 8998848 KiB libres de 32896324 y sin procesos Node/Chrome
con comando DTD/verify/playwright. Un Chromium offline serial, servidores A/B
secuenciales, routing a origen loopback, CSP y acciones de negocio bloqueadas.
Sin instalaciones ni servicios reales. Fuentes Git de base y candidato desde
staging auditado task_7e89847917f1, servidor de task_8a444fa95b9f y fixture ficticio.
Tres locks iguales; effective-inputs por variante cotejados por SHA-256 con
fuentes y paquetes reales del proveedor en lectura. Índices archivados de
148aaae1f5b8, 443f122cd256, 8a444fa95b9f y 7e89847917f1 cotejados sin cambios.
Los recibos de task_29c5bb9b243a y sus controles se conservan; su handoff
documenta igualdad ordinaria anterior y divergencia al imponer width 2000.

PASÓ 16 estados: A/B conjunto compilado × 640/1600 × DDP/fallback × Adjuntos
sí/no. Se añade host flex/sidebar simulado de 248 px, main flex column mínimo
0 y content con padding/tokens. NO es prueba del shell autenticado completo.
640 deja 392 px antes del padding de content y fixture: encaje estrecho real
en algoritmo flex; 1600 permite contenido ancho. No se asignó width a los
elementos medidos salvo en la calibración separada.
Igualdad exacta A/B de cajas exteriores, marcos, tablas, máximo local y scroll;
documento igual al viewport, cero cruces de cabecera, sin errores registrados.
En estrecho se enfocó cada marco y se emitieron 65 ArrowRight reales de
Playwright: todos llegaron al máximo local y dejaron th/primera td de Creado
visibles dentro de marco y viewport. Servicio/Estado mantienen sus dos
data-columna y 140px declarados, cajas iguales A/B. Datos completos en JSON.
Calibración separada: width 2000 en exterior limita a 270 con máximo y 2000
sin él; marco 268/2000. Restauración 270/268 observada. Prueba sensibilidad,
no necesidad en producto. Conserva el resultado anterior 262/260 a 320.

Inventario canónico: anchors.json contiene bajas y todas las anclas antes,
después y afectadas para revalidación por Dirección. Cero altas; operacional
85 residuales / 0 créditos / 2 obligaciones PENDIENTE, antes 87/0/2.
Catálogo externo 54/33 no sobrescrito ni promovido: requiere reanclaje.
Scanner, baseline, fixtures versionados y autoridad intactos.

PASÓ lint focal, tipos focales con configuración real, docs:check y diff --check.
Tipos intento inicial exit 2 por omisión de lib/runtime/app-env.ts en staging;
corregido copiando ese módulo existente, segunda corrida exit 0. Audit inicial
sin NODE_PATH no resolvió typescript; luego un BOM del índice histórico exigió
decodificación explícita. Ambos errores corregidos, audit final exit 0.
Verify integral/CI no ejecutados por alcance. Gobernanza: cumplimiento focal
de reflujo y acceso de tabla; no certificación global de A11Y/TBL/VIS.
closed.json y cierres de servidor exit 0: navegador cerrado, junctions retiradas;
sin listeners de los PIDs de ambos servidores. Sin DB ni altas de negocio.

## COMMITS
Commit local selectivo de producto, spec y este handoff. SHA en worker_done.

## PR / BRANCH
Rama local indicada; sin push, PR, merge ni publicación.

## PENDIENTES DE ESTA TAREA
Relectura independiente y reanclaje del catálogo externo por Dirección.
No se extrapola a futuros consumidores ni a anchos impuestos nuevos.

## FUERA DE ALCANCE DETECTADO
Pull ff-only de dtd-cerebro rechazado por divergencia; no se reconcilió su
historia. Consultados índice local y página de pruebas. Sin regla nueva que
promover: resultado específico documentado aquí, sin nota compartida duplicada.
Persisten las 20 discrepancias históricas; no se borran ni se usan como paridad.

## HANDOFF AL DIRECTOR
Impacto documental: adenda de SDD-0688 y este handoff. Dos bajas técnicas
locales con evidencia focal; integración/publicación y autoridad siguen aparte.
Claim liberado al finalizar la escritura; árbol limpio comprobado en cierre.
