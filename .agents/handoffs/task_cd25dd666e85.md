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
