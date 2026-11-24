# SDD-0686 fase 4 — menú Portal

Owner: 0b23abbb-4ed1-40a3-a097-9193205dcc0a. Task: task_21018f9bbd16.
Rama: SoftAgentes/rebrand-0686-menu-portal. Base: fc36b40c5.

## Estado vigente del turno integral

Instalación congelada PASÓ con pnpm 11.19.0 y Node 24.22.1; sin cambios de lockfile ni credenciales. Vitest focalizado PASÓ: PortalSidebar.test.tsx y PortalShell.test.tsx, 7/7 pruebas. Matriz hidratada PASÓ: 8 combinaciones escritorio (tema × colapso × perfil completo/incompleto) y 2 móvil (ambos temas con preferencia colapsada). Gate canónico pendiente de ejecutar sobre el commit local del parche.

El arnés integral usa PortalSidebar, PortalShell, BrandMark e iconos reales, renderToString + hydrateRoot, globals.css + portal/claridad.css, compilador/scanner Tailwind 4.3.5 y fuentes locales Nunito, Sora y JetBrains. Adaptadores explícitos: Next Link/navigation/image, topbar con botón de apertura y footer vacío. Las rutas son ficticias y no se consulta backend. No equivale a probar Next completo ni al gate de registro del servidor ni a lector de pantalla.

Hallazgo corregido en este turno: en producción el atributo data-portal-theme es descendiente de .portal-sys; los alias se resuelven también en ese nodo para evitar heredar tinta y foco del claro en oscuro. Se reprodujo antes del ajuste (foco #7faaf0 frente a #9bbdf4 esperado) y se midió después (foco #9bbdf4, tinta rgb(6,13,28)). Por este cambio el recibo estático anterior queda como histórico: el CSS actual SHA256 es 647add0a0d07be2f517189557486f20b52fbf71ec0e4376486655067a55dd43c; Sidebar conserva 552d7546553f483c1517f9a6b832b676721d943c1c73e06a6bb763aa9cc1009c.

Evidencia integral externa al repo: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_21018f9bbd16/hidratado/runtime.json`, capturas por combinación y móvil, crear-arnes.cjs y verificar-runtime.cjs. El arnés exige Tab real hasta Documentos con :focus-visible, contorno sólido 2px/offset 2px en los 8 casos escritorio; hover de activo/inactivo; navegación Documentos→Soporte, nombre y motivo, aria-current único; calculadora por evento; doble clic y restauración; aviso Soporte al estar completo; móvil ancho 232px con etiquetas pese a preferencia colapsada, Escape/enlace/velo cierran. Se esperó posición x=0 tras la transición antes de capturar móvil. Cero pageerrors. Servidor propio 8770 cerrado y puerto liberado antes de verify.

Revisión ligera /ui-check: OK para commit en este alcance, sin nuevo color, componente, fuente ni métrica; se conserva barra existente en colapsado, tipografía y reglas responsive. Gobernanza: A11Y-01 v1.1, VIS-01 v1.1 y BD-037/076, cumplimiento acotado con las pruebas anteriores; BTN-01 v1.3 sin cambio de decisión ni riesgo. No aplica DB, privacidad ni integraciones. El validador del plugin devolvió FALLÓ por policy-registry.json desactualizado (plugin derivado, sin editar); corresponde contrastar gates normativos del repo. No se afirma adopción global de A11Y.

## Alcance mínimo previo a editar

BD-037 prescribe selección blanca sobre navy; BD-076 retira el icono vino y conserva selección en tinta. No se usa el token de Studio fuera de su ámbito. Único consumidor de --portal-nav-active: SidebarLeaf en app/portal/_components/PortalSidebar.tsx; declaraciones claro/oscuro en app/globals.css. --portal-nav-on-active también pinta wordmark y Crear: se conserva blanco y se introduce tinta específica para la selección.

Allowlist: app/globals.css (solo bloque portal-nav), app/portal/_components/PortalSidebar.tsx (solo SidebarLeaf), app/portal/_components/PortalSidebar.test.tsx y este handoff. Sin cambios de rutas, aria-current, reglas móviles, acciones ni Próximo arribo. El candado activo conserva su significado con contraste corregido; el nombre del enlace colapsado conserva destino y motivo.
Aceptación: activo blanco/navy con barra aun sin texto; foco con aro separado; hover con velo. Ambos temas, abierto/colapsado, puntero y teclado con datos ficticios y CSS real.
Gobernanza: cumplimiento de BD-037/076 por diseño; validación runtime pendiente. No aplica Studio ni datos personales.

## Validación

Pendiente. Sin node_modules. Instalación/tipos/build/verify reservados a Tracking por el coordinador; no se ejecutan hasta turno autorizado. Sin push, PR ni despliegue.

## Evidencia para revisión ligera (antes de runtime)

- Norte: `_norte/HANDOFF.md` declara v4.6; `NORTE-CHANGELOG.md` aclara que la carga parcial v5 no sustituyó `_norte/`.
- Norma: `docs/design/studio/_norte/BRAND-DECISIONS.md:484-496`, selección blanca en lateral y enmienda que retira icono vino; BD-076:545 conserva tinta para selección.
- CSS: `app/globals.css:338-370`. Se conserva --portal-nav-on-active para wordmark y Crear. --portal-nav-focus apunta al token existente --color-accion-on-dark (:39 y :183), no a Studio.
- Consumidor único: `SidebarLeaf`, `app/portal/_components/PortalSidebar.tsx:611`. Barra activa independiente de showLabels; subrótulo, icono y texto en tinta sobre blanco. Foco con outline separado 2px/offset 2px; hover excluye aria-current.
- Activo + locked es alcanzable: SidebarLeaf calcula active y locked independientemente (:529-539); documentos/page.tsx:48 y soporte/page.tsx:68 muestran el gate en esa misma ruta sin redirigir. El candado abierto pasa a tinta opaca solo en activo; el colapsado mantiene insignia ámbar con glifo navy y borde navy.
- Contraste WCAG calculado con luminancia sRGB (no medición runtime): candado ámbar a .72 sobre blanco = 2,20:1 claro / 1,80:1 oscuro; tinta opaca corregida = 16,49:1 / 19,41:1. Insignia colapsada navy sobre ámbar = 5,24:1 / 8,35:1.
- Comentario con signo de interrogación por codificación corregido a UTF-8 con apply_patch.
- `git diff --check`: PASÓ. Pruebas runtime, navegación y CSS computado: NO EJECUTADO. Sin instalación, tipos, build ni verify durante turno ajeno.

## Regresión propuesta, datos ficticios

Matriz claro/oscuro × abierto/colapsado, además móvil abierto con collapsed=true. En /portal/documentos con perfil incompleto, verificar activo + candado; en /portal/soporte con perfil completo, aviso sin leer. En cada caso: hover inactivo/activo, Tab al activo e inactivo (aro visible separado de barra), Enter conserva destino y cierre móvil; calculadora sigue siendo botón; doble clic colapsa; Escape y velo cierran cajón. Comprobar aria-current, title sin texto, ausencia de token sin resolver y contraste de indicador. Capturas con CSS real pendientes del turno de navegador.

## Pendientes de esta tarea

Instalación congelada, pruebas runtime, comprobaciones canónicas, revisión final y commit local. No se marca fase 4 completa. Próximo arribo pertenece al otro hijo y no se edita.

## Regresión de nombre accesible solicitada por el Director

Reproducida antes del ajuste mediante renderToStaticMarkup de PortalSidebar y sus iconos reales (TypeScript transpileModule), jsdom y dom-accessibility-api/Testing Library del checkout principal, sin instalación ni mutación de dependencias. Solo Next Link se representa como ancla, usePathname como /portal/documentos y BrandMark se omite. Este arnés temporal no carga CSS ni prueba interacción ni sustituye navegador.

Antes: tanto /portal/documentos como /portal/soporte anunciaban únicamente «Se activa al completar tu registro (foto de cédula o RIF)». Después: «Documentos · Adjuntos · Se activa al completar tu registro (foto de cédula o RIF)» y «Soporte · Se activa al completar tu registro (foto de cédula o RIF)». El title conserva exactamente LOCK_TOOLTIP. Comprobación ligera PASÓ, diff --check PASÓ.

Regresión permanente: PortalSidebar.test.tsx busca ambos destinos por rol y nombre, preserva href/aria-current/title y exige que el motivo siga en el nombre; cubre collapsed=true tanto con cajón móvil cerrado como abierto (donde reaparecen etiquetas). Suite Vitest aún NO EJECUTADA por falta de dependencias locales y turno pesado reservado. Evidencia de nombres calculados no equivale a árbol de accesibilidad de navegador observado.

## Comprobación ligera en navegador de Orca

Por solicitud del Director se adelantó el fixture estático sin instalación: SidebarLeaf real expuesto solo en el módulo temporal, iconos reales y CSS completo de app/globals.css compilado con Tailwind 4.3.5 instalado en el checkout principal, generando las utilidades de las clases del HTML real. No se recrearon utilidades. El import de Tailwind se resolvió desde las dependencias existentes; el contenido CSS procede de este worktree (SHA256 8c4e56fac0c0fd1fab67e2c556b655adf10d8503e5566218e8a8ed2a99195d1c). No usa artefacto compilado de otra revisión. Primera generación del arnés tenía un error de separación de clases; se corrigió antes de tomar la evidencia válida, con 36 clases y 109168 caracteres CSS.

Página Orca b4f87752-d7ce-4b5c-bdd7-a23853b840f3, URL local http://127.0.0.1:8769/. Fixtures ficticios: Documentos activo/cerrado, Soporte inactivo/cerrado y envío inactivo, cada uno en claro/oscuro y abierto/colapsado. Estructura de contenedor del fixture solo distribuye las muestras; no verifica el shell responsive completo.

PASÓ en navegador: activo blanco (255,255,255), tinta (15,30,61) claro y (6,13,28) oscuro; barra absoluta 3 px, alto 26,5 px abierto / 22 px colapsado; candado activo abierto en tinta; aviso de candado colapsado conserva insignia. Hover real de puntero conserva blanco activo en las cuatro muestras y usa rgba(255,255,255,.07) en las cuatro inactivas. Árbol de accesibilidad del navegador confirma Documentos y Soporte diferenciables también colapsados, con motivo de bloqueo.

Límite de la comprobación propia: Tab sí cambia document.activeElement, pero la pestaña en segundo plano reporta document.hasFocus()=false y :focus-visible=false. Se verificaron los tokens computados de foco (#7faaf0 claro / #9bbdf4 oscuro), sin afirmar que el aro se haya observado en esa pestaña. El recibo independiente posterior valida el foco del fixture, como se detalla abajo. Hidratación, Enter/cierre móvil, doble clic, Escape, calculadora y avisos sin candado siguen para turno completo. No se simularon eventos de React ni pseudoclases para alegar navegación real.

Evidencia de la comprobación ligera conservada en .harness/evidence/0686-menu-portal/: fixture.html, render.cjs.txt y ambos-temas.png (sin commit). El script se conserva como texto para que el lint de producto no lo trate como código del repositorio. En ese corte aún no había instalación, build de Next, tipos ni verify. El servidor temporal era solo loopback, sin datos reales.

## Foco del fixture: validación independiente del Director

Recibo leído: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_21018f9bbd16/director-foco-menu.json`. El Director informa recorrido únicamente con Tab en Chromium headless aislado con foco de documento. El recibo confirma 12/12 enlaces con focus=true y :focus-visible=true, outline sólido 2 px y offset 2 px: tres enlaces por cada combinación claro/oscuro y abierto/colapsado, incluidos los cuatro activos. Aro claro rgb(127,170,240), oscuro rgb(155,189,244). Captura independiente: `menu-foco-colapsado-oscuro.png` en la misma carpeta.

Verificación propia de correspondencia: las tres huellas SHA256 del recibo coinciden exactamente con los archivos actuales leídos mediante Get-FileHash: fixture c63cab0c106588165eadeb4f4758ce5069034a91bb0f5fffd3d7abe67e2588de; globals.css 8c4e56fac0c0fd1fab67e2c556b655adf10d8503e5566218e8a8ed2a99195d1c; PortalSidebar.tsx 552d7546553f483c1517f9a6b832b676721d943c1c73e06a6bb763aa9cc1009c.

Estado: PASÓ foco de teclado en fixture estático según evidencia independiente del Director, cotejada con esta revisión. No prueba hidratación, lector de pantalla, móvil ni navegación integral. Permanecen las pruebas reales pendientes y el turno posterior acordado.

## OBJETIVO ORIGINAL

SDD-0686 fase 4, grupo menú del Portal: retirar el degradado vino de selección, comprobar Norte/tokens y preservar enlaces, aria-current, avisos y reglas responsive; entrega local sin push ni despliegue.

## COMPLETADO

Implementación y regresión en commit de producto `2248c6fb2edac9472cad58923af8cc87996ed13e`. Allowlist exacta de cinco archivos añadida a la sección «Fase 4 · grupo menú del Portal» de la spec. Prueba hidratada 10/10 y focalizada 7/7, con límites explícitos arriba. La revisión ligera se realizó sobre este alcance; no declara completada toda la fase 4.

Suelo de contraste calculado de los estados cambiados: texto, icono, barra y candado abierto activos sobre blanco = 16,49:1 claro / 19,41:1 oscuro. Candado colapsado navy sobre ámbar = 5,24:1 / 8,35:1. Aro separado del relleno por offset de 2 px, contra el extremo más claro del gradiente navy = 4,61:1 claro (#7faaf0 contra #243c6b) / 5,37:1 oscuro (#9bbdf4 contra #26406f). Son cálculos sRGB de esos pares, no certificación global de todos los textos heredados del menú.

## VALIDACIÓN

Registro externo: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_21018f9bbd16/verify-2248c6fb2.log`. Gate canónico ejecutado como `node scripts/verify.mjs`, equivalente al script pnpm verify, en el commit de producto indicado. Durante el gate solo se añadió documentación y se corrigió el formato del worktree para igualarlo al blob; no hubo cambios de lógica.

- PASÓ instalación congelada, focalizada 7/7 y matriz hidratada 10/10.
- PASÓ harness (392 pruebas, 5 omitidas), lint (0 errores, 42 warnings), frontera RSC, tipos, cuatro Edge Functions, docs:check, numbering, feature-constants, components:check, governance:check y pending-migration-symbols, según salida del runner hasta este corte.
- FALLÓ primera suite completa: 4 archivos fallidos, 1383 aprobados, 6 omitidos; 4 pruebas fallidas, 22490 aprobadas y 45 omitidas de 22539. **Sí llegó al resumen** (1516,85 s). Dos fallos de lectura literal de CSS se debían a CRLF introducido por la escritura inicial; se restauró LF en globals.css y PortalSidebar.tsx y se verificó igualdad byte por byte con sus blobs de `2248c6fb2`. Los controles ligeros exactos del parser PostCSS, su mutante y el selector LF de Vista simple pasaron después; no se atribuye a esto una segunda suite completa aprobada.
- El runner lanzó su reintento automático 1/1. Reportó fallos del lanzador Kommo (127 frente a 2), tres mutantes KPI y dos pruebas Bash con dobles que agotaron 600 s. Por instrucción del Director, se identificó y detuvo **solo** el árbol propio de Vitest PID 24096, hijo de verify PID 67468; el segundo intento quedó interrumpido, sin resumen completo, y el paso test quedó FALLÓ. No hubo tercera corrida general.
- OMITIDO migrations-applied por ausencia de URL/clave de servicio; no se consultó producción.
- En curso al corte documental: SQL efímero y los pasos posteriores (schema-rebuild, e2e, build). El recibo final externo `verify-final.json`, en la misma carpeta que el log, registrará su resultado y la liberación efectiva del turno sin mover la cabeza revisable. No asumir PASÓ por estar pendiente.
- FALLÓ el validador del plugin derivado por registro desactualizado; **PASÓ** governance:check normativo del repositorio. No se modificó el plugin.

La primera matriz hidratada usó archivos con CRLF; la normalización a LF no cambia el contenido versionado ni la lógica/CSS interpretada. Las huellas históricas del arnés se conservan; `manifest-2248c6fb2.json` identifica esa captura y el recibo final añadirá las huellas LF del producto exacto. No se repite la matriz por documentación o saltos de línea.

## COMMITS

Producto: `2248c6fb2`. El commit que contiene esta actualización añade solo documentación (spec y handoff); su SHA estable se comunica al Director. No modifica los tres blobs de producto/regresión de la entrega.

## PR / BRANCH

`SoftAgentes/rebrand-0686-menu-portal`, base `fc36b40c58c2094f47f3d22f6b11c84ee67c6c23`. Sin push, PR, merge ni despliegue.

## PENDIENTES DE ESTA TAREA

Revisión independiente de la cabeza documental estable, aceptación del cierre canónico rojo/parcial y lectura del recibo final de los pasos aún en curso. No hay validación de servicios reales ni lector de pantalla; no ampliar este slice para resolver pruebas de otras superficies.

## FUERA DE ALCANCE DETECTADO

`lib/studio/__tests__/crm-carga-kommo.migration.test.ts:293` (lanzador Bash, salida 127 frente a 2); `infra/ops/tests/migraciones.test.mjs:483` y `scripts/__tests__/entorno-prueba-scripts.test.mjs` (pruebas con dobles, timeout 600 s); tres mutantes de `app/studio/_components/__tests__/kpi-cifra-en-tinta-contract.test.tsx`. No se editaron esos archivos ni se atribuye sin más su causa a una regresión o a un verde histórico. Próximo arribo permanece fuera y pertenece al otro hijo.

## HANDOFF AL DIRECTOR

Cabeza estable lista para revisión mientras termina el runner restante. El turno está **OCUPADO al corte documental** por verify; su liberación efectiva se confirmará explícitamente en el recibo final y worker_done, después de terminar los procesos propios. Servidores de fixtures 8769 y 8770 cerrados, puertos verificados libres. El claim se conserva hasta el cierre de escritura y se libera como último paso. Evidencias y worktree se conservan.

Impacto documental: allowlist y límites en la spec, evidencia y cierre en este handoff; nota local nueva en buzon de dtd-cerebro sobre resolución de alias CSS en el nodo del tema, sin publicación por el alcance local del encargo. No se cambian reglas de marca ni de gobernanza.
