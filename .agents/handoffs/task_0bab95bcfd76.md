# Proveedores · SDD-0688 · task_0bab95bcfd76

## OBJETIVO ORIGINAL
Migrar siete DrawerShell reales de Proveedores desde c69217d38 a fase 3, con allowlist previa, evidencia local ficticia y commit local; sin publicar.

Owner/sesión: 22f730ad-663c-4c6a-8c7c-b92c1f672d39.
Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0688-paneles-proveedores.
Rama: SoftAgentes/rebrand-0688-paneles-proveedores. Aislamiento y claim comprobados.

## COMPLETADO
Allowlist exacta registrada antes de cambios en la SDD. No se tocaron piezas compartidas, acciones del servidor, rutas, permisos ni datos reales.

| Panel | Base | Candidato y pie |
|---|---|---|
| OrderSignalDrawer | 520 | sm; Cancelar + Guardar recepción; mantiene payload y feedback |
| SupplierDrawer | 560 | sm; conserva Cancelar + crear/guardar y selección del cliente |
| SupplierClaimDrawer | 560 | sm; conserva Cancelar + Abrir reclamo/Guardar cambios y stepper con ActionButton |
| ServiceRequestDrawer | 560 | sm; conserva Cancelar + Guardar, contexto y formulario |
| ProviderLinkDrawer | 520 | sm; Cerrar + Desactivar/Reactivar link en DrawerFooter, mismo formulario y campos ocultos, etiqueta estable y aria-busy; copiar/WhatsApp siguen junto al enlace |
| ScorecardDetailDrawer | 600 | md; Cerrar + Registrar recepción, que abre el OrderSignalDrawer real; no guarda el detalle |
| PackingListDrawer | 720 | lg; lectura sin pie de guardado artificial, cierre visible del shell |

No hubo excepción de tamaño. Las fechas de recepción se recortaban en la base a 320; ahora refluyen con auto-fit y mínimos limitados al contenedor. Formularios reciben mínimos de ancho locales y min-height:0. El contenedor exterior del servicio recibe también min-height:0.

Packing List: la grilla original mide más de 600 px y overflow hidden perdía las últimas columnas en móvil. Se conserva el formato de siete columnas con ancho mínimo local 640, dentro de región horizontal enfocable, nombre accesible, contención de desplazamiento y foco visible. Encabezado, filas y totales se desplazan juntos. No cambia números ni cálculos. El artículo principal permite salto de línea. No se duplican valores en otra vista.

## VALIDACIÓN
Banco reproducible: `node scripts/proveedores-paneles-fixture.mjs --base` y luego sin --base. Vite importa componentes reales y CSS del repo, fuentes locales Nunito Sans/Sora/JetBrains Mono; dobles exclusivamente de navegación, toast y acciones, que resuelven en memoria y no llaman DB. Una página y un viewport por vez, turno focal autorizado por coordinador. Junction privada al node_modules del checkout principal, sin copiar env.

Evidencia privada: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_0bab95bcfd76/`.
- baseline.json: 45 observaciones, 320/390/1280, claro/oscuro; siete paneles y estados sin filas, enlace sin token y revocado. Recorte de sig-received en 320; recorte de Packing List corroborado además por medición independiente del Director en c69217d38.
- candidato.json: 47 observaciones, cero errores de navegador, cero recortes detectados en controles medidos. Comprueba desplazamiento por flechas y rueda horizontal, última celda de cada fila y de totales dentro del área visible; foco en región; Escape de los siete paneles; detalle → captura con dos diálogos → primer Escape deja el detalle; Tab permanece dentro.
- Seis PNG candidato-Packing-{320,390,1280}-{light,dark}.png; inspección visual del 320 claro al extremo derecho confirma Kg y CBM en ambas filas y totales. No son capturas de producción.
- Recepción y enlace: envío real del formulario contra acción ficticia pendiente, submit deshabilitado, Escape bloqueado, error visible y posterior éxito simulado. Payloads del producto intactos.
- PASÓ: SupplierDrawer.parecidos.test, 1 archivo/1 test.
- PASÓ: ESLint focal de los siete componentes y fixtures; dos warnings iniciales de import sin uso corregidos y revalidados en sus archivos.
- PASÓ: docs:check, governance:check, components:check, sdd:check y git diff --check. Numeración conserva excepciones históricas.
- NO EJECUTADO: pnpm verify, tsc/build y suite global, por turno global reservado a Portal/conjunto.
- NO VERIFICADO: permisos runtime/DB, envíos externos, lectores de pantalla, teclado virtual móvil, confirmaciones reales de negocio ni mutaciones persistidas. Se conservaron sus componentes y callbacks por diff; no se simula autorización productiva.
- El primer arranque del banco falló por configuración de Vite (middleware/exports React/doble de navegación); se corrigió antes de generar los JSON válidos. Dos intentos de gates con nombres inexistentes se corrigieron leyendo package.json; no representan fallos del producto.

## COMMITS
Commit local de esta entrega; consultar git log -1. Sin push ni PR.

## PR / BRANCH
SoftAgentes/rebrand-0688-paneles-proveedores; PR no autorizada por este encargo.

## PENDIENTES DE ESTA TAREA
Validación global de conjunto por coordinador. La SDD acumulada no se marca done por este slice. Aceptación humana y publicación quedan separadas.

## FUERA DE ALCANCE DETECTADO
La tabla de lista Scorecard conserva su patrón anterior; este encargo cubre el detalle y captura. La actualización inicial de dtd-cerebro falló con “Not possible to fast-forward”; no se alteró su historia compartida.

## HANDOFF AL DIRECTOR
Revisar commit y evidencia; integrar solo mediante el carril aplicable y verificación del conjunto. Impacto documental: allowlist de la SDD y este handoff. Sin reglas nuevas de gobernanza. No hay autorización de producción. Liberar claim al completar commit.

## Revisión P2 · task_49043aaf80f5
Se corrige la fixture anterior: duplicaba filas pero reutilizaba un único total y created_at era null; los casts ocultaban contratos incompletos. Submission, fila/totales, Scorecard, Supplier y Service quedan completos con satisfies; el oráculo independiente exige $30,00, 2,50 kg y 0,642 m³ en dos filas y todos los totales cero al vacío. El layout local conserva columnas y etiquetas, con roles de tabla, fila, cabeceras y celdas.

Nueva evidencia separada en %LOCALAPPDATA%/DTD-rebrand-evidencia/task_49043aaf80f5; no se sobreescriben JSON ni capturas del corte anterior. Runner comprueba primera/última columna, valores por posición y etiquetas, teclado, rueda y eventos táctiles CDP touchStart/touchMove/touchEnd sin programar scroll durante el gesto. Se añaden SHA y hashes de fuentes/fuentes tipográficas/CSS; TS focal revisa sintaxis y semántica de archivos propios, sin suite global. El runner termina con un único salto EOF.

Resultado de revisión P2: PASÓ el banco candidato (47 observaciones, cero errores y cero recortes medidos), primera/última columna en los seis escenarios, cifras y vacío; PASÓ TS focal (0 diagnósticos). Medidos sobre 3a1e37551c466991ae6ff909dd32ab5327e71802; sha-cotejo.json compara 17 hashes del runtime con TS y con el árbol Git de ese SHA, sin diferencias (texto normalizado CRLF/LF, fuentes binarias exactas). Capturas primera/ultima a 320/390/1280 en claro/oscuro; inspección visual de ambos extremos a 320 claro. Touch mediante Input.dispatchTouchEvent en Chromium hasTouch, no dispositivo físico; se exige alcanzar CBM mediante gestos reales del motor del navegador. Teclado y rueda se comprueban por separado. Semántica ARIA table/row/columnheader/cell/rowheader disponible; lectura con software lector de pantalla sigue NO VERIFICADA.

TS detectó y permitió corregir addon_code inválido; se conservan typescript-inicial-fallo.json y typescript-sin-next-env.json. La carga focal final incorpora next/types/global.d.ts porque este worktree no tiene next-env.d.ts generado; no se añadieron declaraciones falsas ni se omitieron errores de los archivos propios. Tipos transitivos no se presentan como tsc global. Evidencia anterior task_0bab95bcfd76 intacta. dtd-cerebro conserva divergencia de ramas y no se modificó su historia. Sin verify global, cambios de cálculo de negocio, permisos ni producción.
PASÓ también ESLint focal sin warnings y docs:check; git diff --check limpio. El commit documental de cierre no cambia ninguno de los 17 archivos medidos.
