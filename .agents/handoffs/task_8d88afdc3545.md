# SDD-0688 · Migas: atribución individual en presupuestos útiles

## OBJETIVO ORIGINAL

Task `task_8d88afdc3545`, dispatch `ctx_5f2f604c440d`, sesión `06c4c7b3-7259-4a7b-bc45-27ccc93c783c`, Director `14b98827-b1e5-41f3-aee0-c72c837f96fc`. Base exacta `9d2c2a240e4528279935d892cd5dfc95e8a7eacd`, rama `SoftAgentes/f9-migas-causal-seis-0688`, worktree propio homónimo. Guard OK y claim `f9-migas-06c4c7b3` adquirido antes de escribir. El primer intento de claim con prefijo orca_session_id fue rechazado por formato, sin escritura previa.

## COMPLETADO

Dictamen conservador: **se conservan las seis declaraciones**. No hay baja, candidato de producto ni adenda de spec. Entrega parcial de evidencia causal, sin cierre global de aceptación. CSS, consumidores, Shell, Sidebar y marco Admin permanecen idénticos a la base. Por identidad del árbol de producto, operativo 82/0/2 y catálogo externo 56/26 conservan su estado; no se volvió a ejecutar scanner ni se activó autoridad o crédito.

Evidencia externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_8d88afdc3545/`. `audit.json` coteja blobs Git y SHA256 de app/lib y configuraciones con staging de `git archive`; incluye tres locks iguales (checkout, proveedor y lock instalado). `build.mjs`, `banco.tsx`, HTML, hojas compiladas, metadatos, `physical.json`, runner, resultado y resumen quedan preservados. Proveedor exclusivo existente `rebrand-qa-gate-reparado/node_modules`, en lectura. CSS global completo compilado por PostCSS/Tailwind real, módulo local sin capa; no reset manual. El módulo Migas y el CSS de presentación de factura son imports reales. Los wrappers son reproducción explícita de layouts, no páginas Next autenticadas. Link es doble de ancla que cancela navegación; no acredita router ni destino.

Los cuatro consumidores cotejados son ShipmentHeader de Tracking (`shipment.code`, margen inferior32), Facturación (`invoice.invoice_code`, detailPage/min-width0/anywhere y tope1100), Cotizador (`quote.quote_code`, tope1100) y Catálogo (`skill.name`, tope880, grid240 + gap16 + minmax(0,1fr)). Los rótulos UTF-8 y hrefs son literales: Tracking, Facturación, Cotizador, Catálogo de Agentes; este último conserva `?tab=catalog`. Datos actuales ficticios normales/largos, sin alterar etiquetas de producto. Studio-content conserva padding24 por lado; no se monta sidebar ni AdminNav ni guards, SSR, DB o servicios.

40 muestras: cuatro consumidores × cinco presupuestos útiles104/170/240/342/880 × actual normal/largo. Para Catálogo se solicita viewport útil+304; los demás útil+48. Así se evita medir otra vez la columna Admin16 del antecedente. No se usa una caja artificial de16 como justificación. El presupuesto104 es un contraste estrecho explícito del recorte, no una afirmación de que todos esos tamaños sean alcanzables con el shell actual. No se repite la matriz de zoom histórica. En esta ventana no se acredita zoom nativo/getZoom: **NO EJECUTADO**; se conserva íntegro el antecedente `task_96d0a15d46d2.md`, su getZoom2 y la causa conjunta del overflow Admin antiguo.

### Dictamen por sitio y elemento

Identidades confirmadas en `app/studio/_components/ui/Migas.module.css`, seis declaraciones y fragmentos conservados. Las firmas son las asignadas por Dirección; su asociación selector/propiedad se cotejó en fuente, no se recalculó un inventario nuevo.

| Firma / declaración | Elemento y cascada atribuida | Contraste nuevo / dictamen |
| --- | --- | --- |
| bc2384db55a7be981255616e · .ruta min-width:0, L2 | nav bloque dentro del wrapper. Gana módulo sin capa; al omitir, mínimo inicial auto. No es el item flex de ol. | 40 omisiones individuales sin delta geométrico. Conservar: ausencia de delta limitada al host reproducido. |
| 8520d7357d1fa084c1c212e7 · grupo min-width:0, L15 | li.item y li.actual son items flex de ol; span.texto es item flex de actual. El separador no pertenece al grupo y mantiene flex-shrink0. | 40 omisiones por miembro,120 total, sin delta. anywhere reduce contribución mínima del texto; no demuestra redundancia en toda composición. Conservar. |
| 15188390454176026bb935d3 · grupo max-width:100%, L16 | Mismos tres nodos. Módulo limita al ancho del contenedor; sin él computa none. Flex-wrap y anywhere siguen activos. | 120 omisiones individuales sin delta. Conservar: no hay candidato conjunto compilado ni cobertura integral que permita baja. |
| d22be22f5c95c9e2ef21c328 · .enlace min-height:44px, L28 | a inline-flex, centrado vertical, línea13×1.5=19.5px. Módulo establece piso44; el texto multilínea puede superar el piso. | **Necesidad geométrica focal 40/40**: Tracking útil104 pasa49.859375×44 a49.859375×19.5 y restaura exactamente; los otros consumidores también cambian. Conservar estándar44. No equivale a prueba funcional táctil. |
| 3857402292e4e4e4954be76e · .enlace min-width:44px, L29 | a, mínimo44 y máximo100%. Ante presupuesto inferior44 gana mínimo por algoritmo min/max. En los presupuestos nuevos la anchura de los rótulos ya supera44. | 40 omisiones sin delta. Sin testigo nuevo de necesidad funcional del mínimo horizontal con estos rótulos; conservar. El testigo Admin16 histórico no autoriza retirarlo. |
| 769573c77fccc858b25e043c · .enlace max-width:100%, L34 | a: máximo del ancho del li. Coexiste con min44 y anywhere; módulo sin capa gana sobre reset en capa. | 40 omisiones sin delta. Conservar por evidencia insuficiente de redundancia conjunta y alcance del host. |

400 omisiones CSSOM en total, cada una seguida de restauración y comparación exacta con la muestra inicial. El runner elimina solo la propiedad del selector original y la reintroduce en todos sus miembros salvo el elemento marcado, mediante regla temporal `:not([data-omit])`: permite separar item/actual/texto sin omitir el grupo completo. `rule.source` conserva fuente CSSOM y valor originales. Los valores computados cambian aunque la geometría no cambie; resumen compara geometría/scroll/foco/receptor y no cuenta ese mero cambio computado como necesidad.

## VALIDACIÓN

PASÓ:40 muestras,400 restauraciones exactas, cero pageerror, cero exceso horizontal de documento en estos recortes, semántica en ariaSnapshot y DOM (nav con nombre, ol/dos li, actual aria-current, separador aria-hidden, href correcto),40 llegadas Tab al enlace con foco visible y centro receptor enlace/descendiente. Rectángulo del anillo ordinario calculado con expansión4 queda dentro del viewport en40/40; no se acredita inspección visual/píxeles ni recorrido de todos los ancestros de clipping. Las cajas, cambio de línea y scroll de cada nodo están en resultado; no se oculta overflow para conseguir igualdad. Nunito Sans está loaded40/40; Sora está declarada pero unloaded porque no se usa en Migas. El booleano agregado `resumen.fonts=false` exige todas las fuentes declaradas y refleja esa Sora sin uso, no una carga fallida de la tipografía medida.

**NO EJECUTADO / aceptación parcial:** toque confiable y navegación funcional al padre, mapa de recepción de todo el objetivo, control discriminante de clipping, lector humano, shell autenticado, zoom nuevo, candidato conjunto compilado con bajas. No se interpreta el centro receptor como prueba de toda la función táctil ni se reduce estándar interno. El HTML candidate es idéntico al base, generado por el builder reutilizado: no se presenta como candidato de retirada ni como comparación funcional por pares. Por estos límites se conservan los seis sitios, aun cuando nueve intervenciones carezcan de delta en esta matriz. A11Y/LNK: cumplimiento focal de estructura y teclado, aceptación transversal pendiente; VIS sin cambio de producto.

PASÓ docs:check (697 specs), governance:check (29 políticas), diff --check. components:check **NO DISPONIBLE** en el worktree: ERR_MODULE_NOT_FOUND ajv; sin instalar ni añadir enlaces a este árbol para resolver un check no requerido por cambios de producto inexistentes. verify, CI, PR, push y publicación NO EJECUTADOS por alcance.

Incidencias preservadas en scripts/transcripción/logs: URL con %20 en primer prep; auditoría inicial por git show de cada archivo interrumpida por costo innecesario y reemplazada por cotejo SHA1 blob en lote; extracción tar de nombres documentales no ASCII no coincide en Windows, por lo que auditoría se limita expresamente a app/lib/configs del banco y no afirma staging documental íntegro; falta inicial de junction para resolver Tailwind y audit.json; resolución del paquete playwright corregida a ruta instalada. Ninguno abrió navegador antes del único lanzamiento efectivo. No hubo instalación. No hubo segundo lanzamiento tras su cierre.

## COMMITS

Commit local selectivo únicamente de este handoff; SHA exacto comunicado en worker_done tras verificar HEAD. Sin modificación de producto ni spec.

## PR / BRANCH

`SoftAgentes/f9-migas-causal-seis-0688`. Sin PR, push, integración o publicación.

## PENDIENTES DE ESTA TAREA

Dirección debe revisar el dictamen parcial y decidir si solicita una ventana nueva para función táctil/control de contorno y candidato conjunto, antes de cualquier baja. No hay permiso consumido que habilite otra ventana aquí. Faltan esos testigos para aceptación plena; no se marca SDD done.

## FUERA DE ALCANCE DETECTADO

Decisión de sidebar móvil y Admin histórico conservados fuera del alcance. Pull --ff-only de dtd-cerebro falló por divergencia; se leyó INDICE y pruebas sin resolver historia ajena. No se escribió ni publicó nota allí porque este encargo limita rutas y prohíbe push.

## HANDOFF AL DIRECTOR

Preflight inicial~7.9GiB libres, procesos filtrados sin QA DTD competidora; los servicios Next ajenos identificados (AKX/ITS) se conservaron. Una ventana headless efectiva serial offline con file URLs, CSP connect-src none, bloqueo de tráfico no file y resolución externa deshabilitada. Navegador y contexto cerrados en finally; cierre.json registra PIDs propios ausentes, cero servidores/puertos propios. Junction temporal de staging retirada y existencia falsa comprobada; banco, staging y evidencia permanecen fuera de Git. Sello hashes.json SHA256 `80d2c91c8b7fc51f9d61086a157b49e0185eb1037593c95fa913215d8c46fe66`. Claim se libera tras el commit; árbol limpio y liberación se confirman en recibo al Director. Impacto documental: solo este handoff; no nuevas reglas ni conocimiento publicado.
