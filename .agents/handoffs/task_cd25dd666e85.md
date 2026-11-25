# F12 · entrega final local (2026-11-25)

**Estado:** implementación y validación focal terminadas; sin push/PR/merge/deploy. Base 60d2a7a14925731f7df15b242b6d98fda4b8ceb1, rama SoftAgentes/rebrand-0688-f12-loading; el SHA de cierre queda en git log y en la entrega al Director. Esta sección sustituye los estados provisionales del registro conservado debajo.

**Alcance efectivo:** 27 páginas clasificadas (17 con contenido, 4 alias, 6 páginas de slots) y 2 defaults vacíos preservados. Dashboard está en /studio/dashboard (DashboardPage); /studio y /studio/resumen son redirecciones. Fuentes 0686:215 y :1366, 0688 §5:145. El contrato contrasta el inventario con el árbol real y detecta rutas omitidas.

**Código final:** 17 loading de estructura y 2 alias nulos; EsqueletoOperacion conserva la composición estática por forma. PresentacionCarga tiene un único host en children del layout Studio, con shell fuera. Los layouts de módulos vuelven literalmente a la base; se retiraron los tres layouts vacíos que añadió el intento anterior. Slots @ficha tienen loading nulo para no heredar el listado; páginas, paneles y Suspense internos permanecen intactos.

El host controla solo marcadores privados. Respeta hidden/display de React y usa visibilidad propia, nunca reactiva un árbol oculto de Activity. SSR queda invisible hasta hidratar el host. Si el marcador sigue activo en un rAF, empieza una retención de presentación; se conceden dos oportunidades de pintura y luego --dur (180ms). Suspense conserva la instancia del contenido y un contenedor primario evita que el streaming lo pinte simultáneamente con el esqueleto retenido. Se limpia el estado al terminar; un ámbito desmontado cancela sus frames. No modifica ni retrasa consultas, acciones, permisos o datos, ni genera progreso ficticio. No contiene .focus, autofocus o un manejador alternativo de teclado.

**Gates finales:**
- PASÓ 5 unitarias: SSR oculto, contenido inmediato, marcador oculto por React no reactivado, mínimo con foco/montaje único y limpieza de frames.
- PASÓ ESLint real de todos los archivos focales y tipos con tsconfig real: tsc --noEmit --incremental false -p tsconfig.json, exit 0 en la versión final.
- PASÓ 9 contratos con pisos y mutantes, incluidos ámbito retirado, slot con skeleton heredado y destello pintado de 20ms rechazado.
- PASÓ 32 comprobaciones React de las 8 formas × 2 anchos × 2 preferencias de movimiento; estilo calculado sin animación ni transición. Este banco no acredita Next.
- PASÓ matriz Next de pintura: 20 casos, 0/80/240/900ms SSR más navegación hidratada de 900ms, 390/1280 y reduce/no-preference. 14 casos entregaron contenido sin skeleton pintado; 6 tuvieron pintura. Mínimo observado 183.326ms y máximo 899.964ms. Las 4 navegaciones hidratadas por ancho/movimiento tuvieron aparición positiva y retiro. Cadencia rAF mediana 16.7ms, máximo observado 16.8ms en el recibo; PNG/timestamps CDP verifican pintura, no mero montaje DOM.
- PASÓ refresh nativo de 150ms y 900ms en lista, detalle y tablero, ambos anchos: contenido anterior conservado, status cero, shell conservado; en la repetición breve se verificó cada mutación y foco del botón. No se insertó un skeleton sobre datos anteriores.
- PASÓ Link Next entre módulos (shell por identidad de nodo), interceptación de Clientes/Embarques y recarga directa que sale del panel al detalle, ambos anchos. La prueba de slots usa panel ficticio: no certifica todo ClientDetailPanel real.
- PASÓ error ficticio que sustituye espera y permite volver por Link al inicio; mensajes del error intencional/cambio a client rendering quedan registrados, sin error de hidratación inesperado. Errores de producto y not-found/catch-all siguen a cargo de F15.
- PASÓ procedencia: 30 fuentes copiadas al banco coinciden byte a byte y restaurar solo import/envoltura del layout Studio produce exactamente la base. Auth/queries de ese archivo están intactos. diff --check pasó.

**Evidencia vigente:** %LOCALAPPDATA%/DTD-rebrand-evidencia/0688-f12-next-reparacion-v5: paint-matrix.json/log, PNG paint-*, refresh-long.json, refresh-brief.json/log, slots.json/log, navigation.json/log, recovery.json/log, source-hashes.json y procedencia.json. React actual: .../0688-f12-reparacion-react/motion.json. Los directorios anteriores conservan fallos diagnósticos y no se presentan como cierre. El banco Next usa router real, pero shell, lecturas, gates y panel son ficticios; telemetría deshabilitada y cero solicitudes externas de navegador. No hay autenticación ni servicios reales ni env copiados.

**Correcciones demostradas durante el turno:** el efecto dentro del fallback no bastaba para SSR; el control pasó al host externo. No se modifica hidden de React. Se retiraron marcas DOM de identidad del shell que el propio banco añadía antes de hidratar. El selector del error se acotó al panel, sin suprimir el anunciador de rutas de Next. El primer rAF precedía a la pintura y produjo un caso de 166.7ms: la versión final añade dos oportunidades de pintura, sin debilitar el gate. Los 21.7ms iniciales eran un recibo DOM, no un frame físico.

**Límites técnicos explícitos:** antes de hidratar el controlador, la estructura SSR es invisible; si datos llegan primero, se entrega contenido directamente, incluso en algún control SSR de 900ms. La retención no bloquea el fetch ni agrega espera a toda carga: solo retiene la presentación de un marcador que se activa. La captura CDP toma frames disponibles del compositor y mide el primero capturado visible frente al primero sin marker; no garantiza registrar cada vsync de cualquier dispositivo. Pruebas en primer plano y Chromium headless, sin lector humano, offline/reconexión ni servicios de negocio. La pintura temporal CDP usa listados Tracking/Clientes; las otras formas tienen contrato y DOM/estilos React, no todas una medición CDP propia. No se modifica la política de abandono de ruta ni se promete retener un skeleton sobre una salida del ámbito Studio.

**No ejecutado:** verify/build general o producción; no se declara cierre global de SDD-0688 ni aceptación humana/integración. Revisión e integración siguen al Director. No se tocaron candidato congelado ni entregas anteriores.

**Relevo físico:** Chromium/Next propios cerrados en finally; último typecheck terminó exit 0. Puerto 8793 sin listener y sin runners Node focales propios; cesión directa a CBM confirmada por msg_8f407015eae3. No se iniciarán más navegador, servidor ni pruebas después de la cesión. Solo cierre documental y Git local.

---

## Registro de preparación y hallazgos anteriores (conservado)

# SDD-0688 F12 · cargas de operación diaria

Owner/sesión: b56d38bb-b014-407d-9e63-d3922830fd68. Task task_cd25dd666e85, dispatch ctx_9c2756024169.
Base 60d2a7a14925731f7df15b242b6d98fda4b8ceb1; rama SoftAgentes/rebrand-0688-f12-loading.
Worktree propio C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0688-f12-loading, creado mediante Orca. Guard y claim PASÓ. Entregas anteriores y candidato congelado intactos.

## Fuentes y alcance

SDD-0686-rebrand-color-accion-azul/spec.md:215 enumera siete carpetas (Embarques, Tracking, Clientes, CN, Cobranzas, Facturación y CRM). SDD-0688 §5:145 incluye además dashboard en operación diaria. Se adoptan ocho módulos. Inventario congelado y cobertura exacta en scripts/fixtures/f12-rutas.json, contrastado contra páginas del árbol con piso de 27.

| Clase | Cantidad | Cobertura |
|---|---:|---|
| Índices | 8 | loading local en dashboard, embarques, tracking, clientes, cn, cobranzas, facturacion, crm |
| Detalles/documentos | 5 | tracking/[id], clientes/[markbox], clientes/[markbox]/estado-de-cuenta, cobranzas/recibo/[code], facturacion/[code] |
| Alta/utilidades | 4 | tracking/nuevo, clientes/duplicados, clientes/migrar-legado, clientes/registros-link |
| Alias | 4 | clientes/ficha/[markbox] y embarques/ficha-cliente/[markbox]: loading nulo; /studio y /studio/resumen redirigen síncronamente, sin loading global |
| Páginas de slots | 6 | Por módulo clientes/embarques: @ficha/page y [...rest] vacíos, (.) interceptado con Suspense dentro del panel; intactos |
| Defaults de slots | 2 | @ficha/default.tsx de clientes/embarques: vacíos, no son rutas independientes |

El recibo de Cobranzas es página documental real, aunque tenga redirect de denegación de acceso: no se clasificó como alias por una mera coincidencia de texto. Subrutas de detalle tienen su loading propio para evitar heredar un listado incorrecto.

## Diseño y edición

17 fallbacks locales con variantes de composición privada OperacionCargando: encabezado, KPI y tabla en listados, tablero en CRM, pares en fichas/formularios, tabla documental en recibo/factura/estado de cuenta, widgets en dashboard. Sin valores, nombres o cantidades de negocio inventados; bloques vacíos aria-hidden. Apariencia por tokens --border/--bg-elevated/--s-*/--r-*. Estructura estática sin pulse/shimmer, reduced motion explícito. Sin controles, tabIndex, autoFocus o foco programático. Un solo status por fallback; aria-busy acotado al contenido.

CRM ya tiene CrmEmbudosCargando en Suspense dentro de su página; Clientes/Embarques mantienen los paneles y sus fallbacks internos. Se reutiliza el patrón estructural estático, pero no se importa el slot server porque mezcla consultas reales. El fallback de ruta desaparece antes de que se muestre el interno, sin añadir otro live region al shell.

Layouts, páginas de negocio, permisos, consultas, acciones y errores intactos; no se añade template ni key que fuerce remount. Next maneja el límite loading del segmento. La conservación del contenido previo en recarga/transición se debe verificar con router real; el banco preparado solo acredita Suspense/startTransition React. No se introduce espera artificial del contenido listo para cumplir una duración mínima.

## Verificación por etapas

PASÓ ahora: node scripts/f12-loading-contract.mjs, 5 pruebas con piso de 27 páginas/17 cargas y mutantes de ruta omitida, forma de detalle cambiada, control enfocable, anuncio duplicado y reduced motion retirado. PASÓ node --check de ambos scripts ESM del banco y git diff --check.

PREPARADO, NO EJECUTADO por reserva de ventanas: scripts/f12-loading-fixture.mjs y scripts/f12-loading-regression.mjs. Compilan el componente productivo y CSS local con dependencias existentes, sin servicios; simulan demora de 900ms, sustitución por contenido ficticio y transición de recarga breve de 150ms, 17 rutas por 2 anchos por 2 preferencias de movimiento. El shell y la navegación son fixtures React, no router Next real ni sesión autenticada. Reproducción: F12_DEPS_ROOT al principal, F12_FIXTURE_DIR a evidencia externa; node scripts/f12-loading-fixture.mjs; node scripts/f12-loading-regression.mjs.

PENDIENTES de esta tarea: coordinar ventana intensiva; lint real, tipos, banco hidratado y revisión visual; verificar el comportamiento de carga inmediata/demora/sustitución, reduced motion y foco. Duración mínima de un fallback visible, navegación Next, prefetch, refresh y caché de segmentos NO VERIFICADOS: no confundir la transición React adaptada con evidencia de Next. Verificar timeout/offline/error/reintento sin modificar el manejo de negocio existente.

Verify/build general NO EJECUTADOS; no hay instalación, servicios reales, push, PR, merge ni deploy. No se declara F12 completa ni la spec global terminada antes de esos gates. CMP-01: composición privada local, sin promoción compartida. LOD-01/MOT-01: implementación focal preparada, aceptación runtime pendiente. Datos/privacidad: no aplica al esqueleto estático.

Memoria compartida: pull --ff-only rechazado por divergencia; no se resolvió historia ni se pidió mayor acceso. Se leyó índice local; cualquier nota nueva queda sin push por alcance.

FUERA DE ALCANCE DETECTADO: ninguno modificado.

Adenda de alcance Dashboard: segunda fuente SDD-0686:1366 confirma los ocho módulos. app/studio/(app)/page.tsx exporta StudioIndex y redirige /studio a /studio/resumen; resumen/page.tsx exporta ResumenRedirect y redirige /studio/dashboard; dashboard/page.tsx:93 exporta DashboardPage real. Configuración por usuario y variantes de rol/widgets pasan por DashboardClient en el mismo segmento: no son páginas nuevas. Inventario extendido a esos dos alias (27 páginas, 17 contenido, 4 alias, 6 slots). No se agrega loading al raíz porque afectaría módulos ajenos ni se toca la cadena de redirects. La allowlist de producto no crece.

## Lectura durante la ventana reservada (sin ejecutar carga)

Candidata de producto conservada en a7b7d565c. No se ejecutaron lint, tipos, navegador ni servicios durante verify/Nómina/entrar.

Lectura de la dependencia instalada del principal, next/dist/client/components/layout-router.js:280-289 y 325-342: loading.tsx aporta datos del fallback y Next monta Suspense para los slots hijos del layout. En 364 y siguientes, la identidad por segmento y su caché difieren de searchParams; conserva árboles por Activity. app-router-instance.js:67 despacha ACTION_REFRESH; la caché/RSC del router no existe en el banco.

El banco f12 usa un solo Suspense, promesas de memoria y setState; la recarga breve se simula con startTransition, y la navegación inicial con setState normal. Puede medir DOM del esqueleto productivo, sustitución y conservación React del contenido/foco. NO acredita router.refresh, prefetch, navegación Link, redirects, claves de segmento, slots paralelos, streaming RSC ni arbitraje de errores de Next. Las demoras de 900/150ms son datos del fixture, no mediciones de red ni garantía de duración mínima en producción.

RIESGO IDENTIFICADO POR LECTURA (inferencia, pendiente de runtime): el loading de un módulo con layout y @ficha podría actuar como fallback de más de un slot antes de que se resuelva el fallback interno existente; el banco React de un solo límite no lo detecta. La afirmación anterior de que no se duplican anuncios NO está demostrada. Verificar específicamente Clientes y Embarques con slots reales; si se reproduce, considerar loading nulo en @ficha para el slot vacío y conservar el Suspense dentro del panel, con ampliación exacta de allowlist coordinada. No se modifica producto durante la reserva. El mínimo de visibilidad de LOD-01 también sigue abierto; los bloques estáticos por sí solos no lo garantizan.
Coordinación con F15 (msg_4e866809fefc): F12 conserva loading y comprobación de slots; F15 ctx_a04a4acceadf es dueño de not-found y de evaluar catch-all de URL desconocida. El recibo runtime de F12 distinguirá navegación normal, recarga y apertura de ficha interceptada en Clientes/Embarques, para contraste posterior de F15. No se añaden not-found, catch-all ni cambios de rutas en F12. Las pruebas siguen reservadas hasta relevo; estos caminos permanecen NO EJECUTADOS por ahora.

## Cierre runtime tras relevo de /entrar (2026-11-25)

Relevo efectivo recibido de structworker_33ce7410-3f5d-4e05-a9c1-fa854dac58c1, msg_e9808e979348; se ejecutó en serie, sin build/verify ni servicios de negocio. Producto sigue con las mismas 17 composiciones de contenido y dos alias de loading nulo; no se modificaron slots, consultas, gates, acciones, layouts productivos ni páginas de negocio después del inventario.

- PASÓ ESLint real de 19 loading.tsx, OperacionCargando.tsx y scripts ESM; los dos scripts nativos adicionales pasaron tras renombrar la variable local module (regla Next no-assign-module-variable), sin alterar config.
- PASÓ tsc --noEmit --incremental false -p tsconfig.json, exit 0 con el tsconfig real del hijo.
- PASÓ contrato: 7 pruebas, incluyendo pisos 27/17, mutantes de cobertura/forma/foco/anuncio/reduced motion y mutante de duración de 20ms rechazado contra el recibo nativo.
- PASÓ banco React: 68 casos (17 rutas × 2 anchos × 2 preferencias). Demora de 900ms, sustitución por contenido y recarga de 150ms mediante startTransition conservan contenido y foco; no son navegación Next.
- PASÓ sondeo adicional React: 32 casos de las 8 formas × 2 anchos × 2 preferencias; nombres de animación calculados none y duraciones de transición cero en toda la estructura. No implica lectura humana de lector de pantalla.

### Banco Next real aislado

scripts/f12-next-fixture.mjs genera una app externa con el Next instalado y copia exacta de los 19 loading y la composición/CSS productivos (source-hashes.json). Páginas de datos, gates, panel, shell y layouts del banco son ficticios. No se consulta ni autentica contra servicios. Usa Link, router.refresh, redirects y slots/interceptación del router Next real; no es un adaptador de usePathname ni history.

Evidencia: %LOCALAPPDATA%/DTD-rebrand-evidencia/0688-f12-next.
- native-main.json: 34 registros, con 12 rutas (8 índices + alta Tracking y detalles Tracking/Cliente/Factura) en 2 anchos, recarga nativa de cada una conservando contenido anterior y shell, 2 módulos de slots × 2 anchos (interceptación y recarga), y cargas inmediatas. Los otros 5 fallbacks están cubiertos por el banco React y el contrato, no por navegación Next de esta corrida.
- native-slots.json: 10 registros de repetición focal, reiniciando el observador justo antes del clic para separar carga inicial del listado de la interceptación. En Clientes y Embarques, ambos anchos, interimShapes vacío y maxStatus 0 antes del panel ficticio: se conserva el listado previo. Al recargar esa URL se sigue el alias al detalle directo y no se mantiene panel. Esto no prueba el Suspense interno de ClientDetailPanel productivo, que no se copió ni cambió. La sospecha de anuncios duplicados no se reprodujo en esta composición nativa; no justificó editar @ficha.
- La cadena /studio → /studio/resumen → /studio/dashboard fue recorrida en ambos anchos, sin cambiarla en producto.
- fast-duration.json usa primer registro de status visible y primer registro posterior de ausencia. Duración visible medida 314.9ms a 390 y 330.8ms a 1280, mayor que --dur=180ms. El informe intermedio de 19–33ms era incorrecto: medía hasta la última mutación mientras seguía visible, no hasta el retiro. Se corrigió públicamente y quedó prueba con mutante de 20ms. No se añadió demora artificial a los datos ni temporizador de producto.
- Capturas loading-dashboard-390.png, loading-clientes-390.png, loading-crm-390.png, loading-tracking-DEMO-390.png y loading-facturacion-DEMO-390.png. Inspección de Dashboard móvil: bloques en reflujo, sin datos ficticios que parezcan reales ni controls de skeleton; shell de prueba distinguido por texto.
- Intento 1 conservado en native-attempt1.json/next-attempt1.log: timeout porque el shell ficticio estrecho interceptaba el click en Recargar. Se corrigió solo el shell del banco y las corridas siguientes pasaron. No fue fallo del producto ni se ocultó con force click.

Reproducir: F12_DEPS_ROOT al principal y F12_NEXT_DIR al directorio externo; node scripts/f12-next-fixture.mjs; node scripts/f12-next-regression.mjs. F12_NATIVE_SCOPE=slots o navigation permite repetir solo esos recorridos. Cada runner abre su único Next local en 127.0.0.1:8793 tras comprobar puerto libre y en finally cierra Chromium y el árbol del proceso propio. No deja servicio al relevo.

Límites finales: no build/verify general, producción, autenticación, permisos reales, red de negocio, datos personales ni env copiados. No se ha probado timeout/offline/reintento/error de consultas productivas; se conservan sus handlers intactos y F15 es dueño de not-found/catch-all. La conservación y el mínimo de duración se comprobaron en el router Next del banco con esta dependencia y estos casos; no se extrapolan a todos los estados de caché/prefetch o a todos los dispositivos. F12 no declara cierre global de la spec ni aprobación de integración.
## Gate reabierto: mínimo de visibilidad NO CUMPLE de forma estable

La adenda de cierre anterior solo describe corridas concretas; NO constituye aceptación final de LOD-01. Al agregar la aserción temporal al runner nativo, una repetición de navegación encontró retiro antes de 180ms. Se ejecutó una reproducción focal con captura antes de la aserción: native-fast-failure.json conserva 21.7ms de visibilidad a 390px y exit 1. Las mediciones anteriores de 314.9/330.8ms siguen siendo válidas para aquellas corridas, pero no una garantía del framework. El contraste demuestra que loading.tsx estático depende del instante de llegada/streaming y no impone un mínimo.

El primer intento de navegación por Link Next pasó clientes → tracking y conservación de shell en 390, pero el runner se detuvo después en el gate temporal; se conserva en native-navigation-attempt.json/next-navigation-attempt.log y NO se declara completa esa corrida ni ambos anchos. El runner focal posterior falló honestamente, no se relajó la aserción. Lint final de cinco scripts PASÓ. Puerto 8793 comprobado sin listener; Chromium y proceso Next propios detenidos en finally. No hay carga pendiente al pedir decisión.

Estado del corte: implementación/inventario y otros gates listados PASÓ; aceptación F12 ABIERTA por LOD-01. Los slots de producto siguen intactos porque el riesgo de duplicación no se reprodujo en la composición ficticia, cuyo panel interno tampoco acredita todo ClientDetailPanel. No se modifica el candidato de producto para perseguir un verde del banco. Se necesita definir y diseñar el control de presentación temporal (posponer aparición para cargas rápidas o retener una carga visible al menos --dur), incluyendo SSR/streaming, para que no introduzca remounts, anuncios repetidos ni foco oculto. Un loading.tsx que se desmonta al llegar datos no puede retenerse por sí solo. Cualquier ampliación hacia envolturas de layout requiere allowlist y pruebas propias; no se tocarán consultas para fabricar demora ni se promete duración con un simple CSS estático.
## Reparación preparada en ligero · msg_95e59ac8b18e

El Director confirmó que la aparición diferida sola no cierra LOD-01 y autorizó envoltura mínima de presentación. Navegador entregado explícitamente a F13 ctx_242500747313 (msg_03e7b2cbf640); después de ese relevo no se ejecutaron navegador, servidor, compilación, tipos ni suites intensivas. Solo edición, node --check, contrato estático (7 PASÓ) y diff --check.

La allowlist se amplió antes de editar en la spec. PresentacionCarga se integra en los ocho layouts de módulo; los cinco gates existentes conservan sus llamadas y orden. Se añaden tres layouts sin lecturas para dashboard/cn/crm. En Clientes/Embarques solo children queda envuelto; ficha sigue fuera y @ficha/loading retorna null para evitar heredar un esqueleto de listado. Sus paneles y Suspense internos no cambian. OperacionCargando conserva la API; extrae EsqueletoOperacion puro y delega la presentación a CargaVisible.

Diseño a verificar: SSR y montaje inicial son hidden y no cuentan como exposición pintada. En un rAF de árbol/pestaña visibles, flushSync activa un límite Suspense de presentación y registra una promesa que se resuelve en un frame posterior al mínimo leído del token --dur. Solo comienza si realmente está montado el fallback; una respuesta ya lista no crea espera ni cambia consultas. El componente de contenido permanece bajo Suspense, sin keys de remount ni cambios de shell. No hay escritura/lectura de negocio, bloqueo de eventos de usuario, progreso ficticio, movimiento, autofocus ni manejo paralelo de foco. La representación pura del fallback se comparte entre límites: el árbol previo que React oculta no añade un segundo anuncio visible. Un ámbito que se desmonta cancela su rAF y resuelve su promesa; no se prolonga una espera en una ruta abandonada.

Pendientes específicos de la implementación: no se declara aún que React/Next evite remounts o que la medición de duración pase. Se prepararon PresentacionCarga.test.tsx (SSR oculto, contenido inmediato, mínimo y foco/montajes, limpieza). Deben ejecutarse con tipos/lint y runtime en nuevo turno. El comportamiento de interrupción/navegación que desmonta el ámbito debe distinguirse de una carga ininterrumpida: no se promete retener un skeleton del destino abandonado sobre otra ruta.

El recibo previo de 21.7ms correspondía a cambios DOM visibles según getClientRects, no a frames pintados; no basta como medición física del primer frame. El runner nuevo usa Page.startScreencast (PNG cada frame disponible, ACK inmediato) y una marca magenta de 4px exclusiva del CSS del banco, sin flujo/foco, que desaparece con el skeleton. Decodifica el pixel en OffscreenCanvas y conserva cada PNG y timestamp CDP. Así separa DOM hidden/SSR, primer frame capturado con skeleton y primer frame sin él; no confunde última mutación con retiro. La captura puede omitir frames bajo carga del navegador: se documentará el alcance de la primera pintura capturada, sin elevarla a garantía de todo dispositivo.

La siguiente evidencia se genera en directorio nuevo para no sobrescribir recibos anteriores: F12_NEXT_DIR=.../0688-f12-next-reparacion. El banco copia ahora layouts y envolturas productivos y solo sustituye requireModuleView mediante un gate ficticio local, sin servicios. Se prepara repetición focal de 0/80/240ms × 2 anchos × 2 preferencias, Link, refresh, slots y recuperación con error ficticio (sin cambiar errores de producto/F15). Se adaptaron los selectores a visibilidad: un nodo hidden montado no se acepta como esqueleto expuesto.

Estado: reparación PROPUESTA IMPLEMENTADA LOCALMENTE, NO VERIFICADA en runtime/lint/tipos de esta cabeza; los verdes anteriores corresponden a la cabeza previa y no se trasladan. Nuevo turno solicitado después de F13. Sin push ni cambios al candidato congelado ni a las entregas anteriores.