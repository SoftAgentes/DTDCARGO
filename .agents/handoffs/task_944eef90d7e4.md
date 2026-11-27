# SDD-0688 F9 · cierre de brechas del mínimo nav

## OBJETIVO ORIGINAL

Task task_944eef90d7e4 / dispatch ctx_454f5287a6c5. Sesión d2e54bee-4faa-46c7-9de7-7cb9898f8026; Director14b98827-b1e5-41f3-aee0-c72c837f96fc. Worktree hijo f9-sidebar-nav-minimo-0688, rama SoftAgentes/f9-sidebar-nav-minimo-0688, base exacta3f5429d473ba24213a85e9bf3bf854c19b3f5e52. Guard y claim task_944eef90d7e4 adquiridos con árbol limpio; sin subagentes. Cerrar únicamente las tres brechas registradas en task_166bbf5f1dff; bancos e informes anteriores permanecen intactos.

Allowlist producto: app/studio/(app)/_components/StudioSidebar.module.css, retirar solo ` min-height: 0;` de `.mobilePanel nav`, firma50ccdc7952844850c7aac776. Documentación: adenda SDD-0688 y este handoff. Sin TSX, scanner, estilos globales, límites, objetivos táctiles ni foco inverso.

## COMPLETADO

**Se retira el mínimo autorizado.** Candidato físico verde en las tres brechas; `overscroll-behavior: contain` permanece literal. La comparación binaria del CSS final con la fuente probada se registra externamente. Es equivalencia focal observada, no redundancia absoluta ni conformidad global de accesibilidad.

Evidencia: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_944eef90d7e4/`. prepare/build/run/analyze/scanner-run reproducibles; pipeline.json, manifiestos e inputs por variante, HTML compilados, resultado.json, analysis.json, before/after-inventario.json, scanner-delta.json y recibos de checks. Reproducir prepare desde la base3f5429d, run una sola vez y analyze; scanner-run before/after corresponde al cambio de CSS. La matriz anterior24 pares NO se repitió. Una tanda Chromium serial con ocho muestras/cuatro pares y finally/close.

### Brecha1 · globals actuales

Git archive de la base exacta a staging externo (4054 entradas con hashes); receta de task_aebb80c3de7e: PostCSS8.5.23 + @tailwindcss/postcss4.3.5, base=stage y optimize=false, app/globals.css desde Git y postcss.config.mjs del repositorio con ese plugin. Proveedor hermano rebrand-qa-gate-reparado solo lectura, junction externo propio; tres locks iguales faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d. Sin instalación ni servidor. pipeline registra rutas físicas, versiones, hashes y dependencias reportadas por PostCSS/Tailwind. Fuentes locales embebidas; document.fonts.ready esperado, ZH conserva fallback del sistema.

Globals heredado061bbd53a36c251759570b06c24626823bef6ef434f50484becb57f4b5d51176 → actualdf056b536fe795fcf20383b6cced53e991afe5b0c41ad23fc3779a8c3d8ad120. Dos reglas añadidas exclusivamente: utilidades `data-loading-shape:visible` y la forma con interpolación literal routes[id].shape. No hay cambios en reglas anteriores según mapa de reglas/ancestros; ninguna pertenece al shell/nav/cierres. Los ocho hosts registran cero nodos data-loading-shape; no invalidan los escenarios focales históricos por su consumidor. No se equiparan hashes globales distintos a igualdad visual universal. Todos los escenarios nuevos incluyen globals actuales en su bundle. Esbuild informa warning sintáctico `Unexpected =` de esa segunda utilidad generada, conservado como hallazgo del pipeline; no se corrigió ni se presentó como fallo del candidato nav. No hay error de página ni solicitud HTTP externa.

Primer prepare compiló globals pero falló al pedir package.json por exports de Tailwind; se corrigió solamente la lectura de metadatos y se prepararon los bundles antes de iniciar navegador. Un intento de edición PowerShell del instrumento falló por quoting, sin modificarlo; se corrigió con patch antes de la tanda. No hubo segunda tanda ni reintento de navegador.

### Brechas2 y3 · escenarios y cierres

Mismo host/fixtures de menú anterior: Sidebar, Topbar y ficha reales; rol admin permitido por registro/RBAC real, next/navigation/link y fronteras de servicios dobladas, datos ficticios. No se ejecuta WiringProvider completo ni acciones remotas. No se alteran módulos ni DOM para reducir menú.

| Caso | Locale/densidad | Grupo real | clientHeight / scrollHeight | Extremo por rueda | Tab hasta último enlace |
|---|---|---|---|---|---|
|320×740|ES/compact|Operación activa|589/866|277|14, Inspecciones|
|390×844|ES/compact|Marketing abierto, otros cerrados|693/693|0|6, Documentos|
|390×300|ZH/ultra|Operación activa|157/866|709|14, Inspecciones (etiqueta heredada)|
|640×320|ES/compact|Operación activa|169/866|697|14, Inspecciones|

Todos esos valores coinciden en base/candidato. Marketing se alcanza pulsando su botón real: group MARKETING, role admin; scrollHeight<=clientHeight tanto antes como después de Tab/rueda. La propiedad group='closed' del script es nombre heredado del caso; **no significa todos los grupos cerrados**: resultado.json registra Marketing expanded=true y el resto false. Operación tiene overflow natural, rueda llega al máximo y recorrido real Tab desde cierre superior llega al último enlace visible. Ficha/main, panel/nav, doc, focos y scroll usados no difieren; computed minHeight0px→auto queda en bruto y es la única exclusión de propiedad CSS al comparar, además del nombre de variante. analysis muestra cero diferencias en cuatro pares.

Cierre superior inequívoco: `dialog[open] button[class*="mobileControl"]`; inferior: `dialog[open] button[class*="footerCollapse"]` (también collapseControl). Se exige un único match para cada uno y nombre accesible Cerrar/关闭. No se usa la heurística de todos los button sin aria-controls; Almacenes/Despacho no entran. Registra caja, intersección viewport/ancestros de overflow, elementFromPoint central y receptor. Cajas base: superior[0,0,319,44]; inferior[14,697,291,32] a320, [14,801,291,32] no-scroll, [14,257,291,32] cortoZH y[14,277,291,32] landscape. La altura32 inferior corresponde al pointer fine del banco; no es nueva certificación touch44.

Los dos controles están completamente visibles/reciben en inicio/final de los cuatro escenarios y ambas variantes:32 clics de ratón confiables,32 cierres efectivos con trigger restaurado y body liberado. Cero casos de límite no visible en esta tanda. Se registran también Escape y cruce abierto a641×400 en todos los escenarios: panel desmontado, scroll liberado y foco visible de escritorio, sin afirmar foco inverso. Reduced motion activo. No hay scroll de fondo por rueda dentro del nav.

Calibración separada del producto: en cortoZH de ambas variantes se aplica inline minHeight2000px al nav, se detecta cambio de caja y se registra recepción/clips de cierres bajo control; se retira y vuelve exactamente la caja inicial. Dos controles discriminantes/restaurados. No se interpreta esa obstrucción artificial como necesidad del override original.

### Scanner y normas

Scanner canónico actual sin editar, usado desde su ubicación real con dependencias del proveedor: CSS8→7, baja exclusiva50ccdc7952844850c7aac776, cero altas. Operativo **medido93/0/2→92/0/2**, raw residual91→90 firmas; suma de multiplicidades93→92. Créditos activos0 y dos obligaciones PENDIENTE se conservan. El saldo56/37 del catálogo externo es antecedente intacto, no actualizado ni consumido. Sin cuotas, sello/catálogo/autoridad operativos.

Gobernanza R2 por shell transversal, revisión de Dirección siguiente. A11Y-01v1.1: cumplimiento focal de teclado, foco/restauración, scroll y clipping en ramas probadas; no aprobación global. BTN-01v1.3: cumplimiento focal de semántica/nombre y cierres existentes; objetivos touch NO acreditados por ratón, sin cambio de sus reglas. MOT-01v1.0: cumplimiento focal de interrupción/cruce/reduced-motion; sin timing nuevo. Tokens/marca/componentes: no nuevos consumidores ni colores/tipografía. Plugin derivado desactualizado, si falla su validador se conserva el recibo, sin regenerar para aprobar. Normativa del registro del repositorio prevalece.

## VALIDACIÓN

PASÓ banco único, cuatro pares; noScroll;32 clics/retornos; dos calibraciones; cero pageerror/HTTP externos; inputs y CSS final cotejados. PASÓ docs/cápsula/diff y componentes (13 fuentes) con AJV del proveedor resuelto mediante hook externo, sin alterar el repositorio. La primera ejecución de componentes no encontró ajv por ausencia de node_modules local; dos intentos de configurar el hook fallaron por URL Windows y resolución recursiva; recibos preservados y corrida final components-resolved.txt pasó. FALLÓ plugin derivado: policy-registry.json está desactualizado, hallazgo previo conservado sin regenerar. Resultados exactos en checks.json. No se ejecutan verify integral, lint/tipos de TSX sin cambios, instalación, CI, auth/SSR, servicios/DB, PR/push/main/publicación. No acreditados zoom nativo, lector de pantalla, otros motores, dispositivo touch ni sesión auténtica. No cierre global SDD/F9.

## COMMITS

Commit local selectivo de las tres rutas permitidas; cabeza efectiva y huellas de producto/evidencia en cierre.json y evidencia.sha256.json externos posteriores al commit. SHA base/candidato físico en manifiestos distingue fuente probada de cabeza final.

## PR / BRANCH

Sin PR ni push. Rama propia indicada arriba, pendiente revisión de Dirección antes de integrar.

## PENDIENTES DE ESTA TAREA

Revisión de Dirección del SHA y expediente. Las tres brechas focales quedan cerradas por esta evidencia; los límites de cobertura global anteriores continúan explícitos.

## FUERA DE ALCANCE DETECTADO

Dos utilidades generadas desde texto de scripts, una con warning de esbuild; no se corrigen en esta tarea. dtd-cerebro pull --ff-only vuelve a fallar por divergencia, preservado sin nota/push por alcance. Siete reidentificaciones y otros16 sitios intactos; históricos conservados con sus huellas, sin activar paquetes ni repetir bancos.

## HANDOFF AL DIRECTOR

Impacto documental: adenda de SDD y este handoff; fuentes normativas/derivados intactos. Preflight RAM≈7.2GB libre, procesos registrados antes de browser; PID propios guardados, cierre efectivo y ausencia de procesos/puertos propios comprobados en recibo final. Junction staging retirado al cerrar, claim liberado y árbol limpio; worktree/rama se conservan. Evidencia sellada por hashes fuera de Git, sin servicios ni publicación.
