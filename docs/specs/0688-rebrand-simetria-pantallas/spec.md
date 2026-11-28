---
sdd: "0688"
title: "Simetría de pantallas: un encabezado, tres anchos de panel, una escala de texto y botones con las mismas reglas"
status: proposed
author: "Claude Worker (Sam)"
created: 2026-11-20
updated: 2026-11-22
supersedes: null
superseded_by: null
related: ["0603", "0628", "0678", "0686", "0687"]
confidencialidad: interno
---

# SDD-0688 — Simetría de pantallas

## Adenda focal task_7d7d5189ba8b · primer puntero en Copiar contenedor

Base exacta `7b633fbe86fb13fca4eabbc9a1c12e345f1de4c4`. Allowlist de producto: solo presentación de cabecera en `app/studio/(app)/embarques/_components/EmbarquesClient.tsx`; esta adenda y handoff propio. A ≤640 px la cabecera se apila desde el inicio, y su franja de monto envuelve con padding del sistema. No espera al input manual para separar las acciones. Contratos, JS, permisos, cálculos, ShipmentHeader y CopiarCodigo intactos.

Montaje offline de Layout + Page de Embarques con pathname correcto, guardas RBAC reales y sesión/lecturas ficticias: admin con monto frente a operations sin monto. Código normalizado COSU1234567 del ejemplo del dominio. En la base, el centro interceptado por monto en dos muestras a 320 (ratón/touch); candidato: primer puntero y rechazo/manual/reintento exacto en 20 muestras a 320/390/640/641/1280. Controles separados de monto, dirección y barra pegajosa: el desplazamiento artificial debajo de la barra intercepta aun con el candidato; queda fuera de esta reparación. No se afirma hidratación Next, producción ni portapapeles del sistema. Recibos, restricciones y pruebas en el handoff. F9 oficial conserva 92/90, cero créditos, dos pendientes; catálogo de ensayo intacto,70/22 en nueve archivos, con digest da55e4259a1a2925326363e16a07713962aff62a3452bd155f7eb8eebc2390d1; la fuente de Embarques cambió y el catálogo devuelve FUENTE_CADUCADA. La cobertura 70/22 corresponde al corte anterior. No cierra SDD ni F9 global.

## Adenda focal task_bf0d575da187 · código y campo manual conservados

Base exacta `65d31ed8941bcc2bb8787556d550a992028387c1`. Allowlist: únicamente el `minWidth:0` del span de shipment.code en ShipmentHeader.tsx, firma `fabef99cdd2b7d27181de407`, y el del input readOnly manual de CopiarCodigo.tsx, firma `5369e23dbeebd06f8559edad`, esta adenda y `.agents/handoffs/task_bf0d575da187.md`. Ambos se conservan: no cambia producto, JS, wrapper ni botón. La igualdad de cajas en 64 muestras de Tracking y 48 de los consumidores compartidos no alcanza para demostrar lectura y ausencia de recorte de todo el contrato. Quedan pendientes rangos de texto/recortes, calibración sensible del span y formato de contenedor validado contra dominio. A 320 px falló el clic en «Copiar» en cuatro muestras de Embarques, dos por variante. Los reintentos registraron el elemento del monto ficticio y la barra superior con el rótulo Tracking. El componente se montó directamente dentro del layout. El origen de la intercepción en la página de Embarques sigue pendiente de comprobación. Enter permitió continuar la medición del campo manual.

Banco offline serial con Page/Layout y hermanos reales de Tracking, Page de Factura y consumidores reales de Cliente/Embarques; servicios y adaptadores Next doblados, sin datos reales. Se corrigieron y preservaron recibos iniciales de formato ordinario incorrecto y ocultamiento CN con admin. Prueba focal14/14 y gates documentales; sin verify global, instalaciones, push, PR ni publicación. Delta F9 cero:92 ocurrencias/90 firmas, cero créditos y dos obligaciones pendientes; catálogo de ensayo sin modificar, digest `da55e4259a1a2925326363e16a07713962aff62a3452bd155f7eb8eebc2390d1`. Evidencia, límites y hashes en el handoff propio; esta adenda no cierra F9 ni la SDD global.

## Adenda focal task_79bbc08b840b · cuenta legible a ancho útil

Base `4d02c4e107a997ff13343eac6a56a2d00f6cfb59`. Allowlist exacta: `app/studio/(app)/clientes/_components/ClientAccountHeader.tsx`, `app/studio/(app)/clientes/_components/ClientAccountHeader.module.css`, esta spec y `.agents/handoffs/task_79bbc08b840b.md`. La grilla limita su mínimo al ancho disponible; cada tarjeta conserva la fuente de su densidad hasta que el espacio útil requiere adaptarla, con piso legible y continuación de cadenas extraordinarias. Mantiene los montos completos del formateador real, moneda, precisión, etiquetas, permisos y estados de SDD-0558. El CSS se limita a esta cuenta; KpiCard y los avisos conservan su contrato. Sin cambios de cálculo, backend, catálogo F9 ni producción.

Aceptación focal: comparación física base/candidato de la ruta importada con servicios ficticios en memoria, fuentes locales, tres densidades y CSS320/641/1280; saldo multimoneda ancho, al día, sin permiso y error, recuento de embarques, navegación y editor existente. Registrar DOM, rangos de texto, ancestros de recorte y scroll efectivo. El exceso normal de otra superficie se acredita por contraste reversible y queda separado; no cierra F9 ni esta SDD global. Evidencia, checks y saldo F9 por firma/ocurrencia en el handoff propio. Gobernanza VIS-01/VIS-02/A11Y-01/ERR-01: alcance local y cifras íntegras; CMP-01 no aplica a componente compartido nuevo; permisos y avisos sin cambios.

## Adenda focal task_3229702085b9 · marca completa en Clientes

Base `8f2c6f7afc18339cf7b7365ebd6f9c85c5043e05`. Allowlist exacta: `app/studio/(app)/clientes/_components/ShippingMarkChip.tsx`, esta spec y `.agents/handoffs/task_3229702085b9.md`. Se permite contraer el chip, partir cadenas completas y envolver sus indicadores; el historial queda limitado al ancho disponible. Se conserva identidad, autorización, semántica, contenido e independencia de CopiarCodigo. Sin truncamiento, title como sustituto de lectura ni ocultación del desborde del documento.

Comparación externa compilada con consumidor real y servicios sintéticos: 36 casos base/candidato, marcas válidas de 8/40 caracteres, 320/641/1280, normal/historial/deshabilitado. Candidato coincide con control sin chip: documento 328/641/1280; base larga normal 561/765/1280. Los 8 px a320 persisten sin chip y quedan fuera de alcance. Teclado Enter/Escape, clic de apertura/cierre y Copiar error/manual/reintento/éxito exacto comprobados. Evidencia, límites, cinco altas F9 sin créditos y catálogo externo caducado por fuente ajena en el handoff propio. No cierra SDD/F9 global ni autoriza publicación.

## Adenda focal task_d3ab3da8dae1 · mínimos de Carga

Base exacta `808c8c584b087e6d4e66f95922b0096e63981b10`. Allowlist: solo `.root min-width:0` y `.block min-width:0` en `app/studio/(app)/_components/OperacionCargando.module.css`, esta adenda y el handoff propio. Se retiran ambos mínimos tras contraste reversible individual y conjunto, con EsqueletoOperacion real, PostCSS/Tailwind real y fuentes locales cargadas. Las ocho formas, tres densidades y CSS320/390/640/641/1280 conservan cajas y composición en 120/120 casos. El host equivalente se declara en el handoff; no acredita una ruta autenticada completa.

Se conserva `.column min-height:18rem`: retirarlo cambia las cuatro columnas y la composición de board en compacta y ultra (10 casos). F9 canónico: 90/0/2 → 88/0/2; bajas exclusivas `f9db93f03e661afac72090e3` y `e2cd42096244416a49b86d64`, cero altas o créditos. Las seis propuestas y el grupo srOnly permanecen; borrador externo 41/49 cotejado antes del cambio, sin regenerarlo ni activar autoridad. Offsets, huellas, límites DOM/AX y evidencia en [.agents/handoffs/task_d3ab3da8dae1.md](../../../.agents/handoffs/task_d3ab3da8dae1.md). Sin cierre global F9/SDD ni publicación.

## Adenda focal task_70e22b02f176 · lista de Migas

Base d58abe1b04cd8a7c245ceed8ff8295010d960a4a. Allowlist propia: únicamente `.lista margin:0` y `.lista padding:0` en `app/studio/_components/ui/Migas.module.css`, esta adenda y `.agents/handoffs/task_70e22b02f176.md`. Sin otros cambios de producto ni autoridad F9. Retiro respaldado por salida PostCSS/Tailwind real, componente real y banco A/B offline de cuatro consumidores a 320/390/1280, texto normal/largo, geometría, semántica y foco de teclado. F9 92/0/2 → 90/0/2; cero créditos y cero altas. Evidencia, hashes, seis sitios conservados y límites en el handoff propio. Zoom real 200 % no acreditado; no se declara aceptación global de accesibilidad ni cierre de SDD.

## Fase 8 · Pila propuesta (2026-11-25)

Slice sobre `60d2a7a14925731f7df15b242b6d98fda4b8ceb1`. Allowlist exacta y recibo en `.agents/handoffs/task_700ca595cee6.md`, fijados antes de implementar. Inventario reproducible local: 700 fuentes, 769 coincidencias en 310 archivos, `LOCALAPPDATA/DTD-rebrand-evidencia/0688-f8-pila-60d2/inventario.json`; no autoriza reemplazo masivo.

`Pila` permanece **proposed** (CMP-01). Props: `children`, `separacion` obligatoria limitada a `1|2|3|4|5|6|8|10|12|16`, correspondientes exclusivamente a `--s-*` existentes. Un único div neutro, sin `as`, estilos libres, roles ni controles; no sustituye form/lista/botón. Valores externos inválidos producen error. Conserva orden, flex column y gap inline.

Solo dos consumidores: raíz de CatalogTab (`4`) y raíz de DiplomaStage sobre su barra (`3`). Normal/Compacta/Súper compacta heredan los tokens sin fijar píxeles; separaciones esperadas: Catálogo 16/12/10 px y Diplomas 12/8/6 px. Sin cambios en paneles, datos ni reglas de impresión. Pruebas sintéticas y negativo de separación rígida; medición frontend tras relevo efectivo y revisión independiente pendientes. No se declara terminada la fase 8 completa.

> Cada módulo arma a mano su encabezado, su panel lateral, su tabla y sus espacios. Por eso el ERP no se ve igual de una sección a otra.
> Sin migraciones, sin datos de producción y sin PII. Etiquetas: **C** código leído · **M** medido · **I** inferencia · **NV** sin verificar.

### Tracking · correspondencia de reasignación (task_ae5f742f59b9)

Hijo aislado desde `50cb322f7`: asegurar que selección, vista previa, motivo y confirmación pertenecen al mismo destino/sesión, descartando respuestas y errores anteriores tras solapamiento, edición manual o cierre. Allowlist: `ReassignClientPanel.tsx`, `tracking/[id]/__tests__/reasignar-orden.test.tsx`, esta subsección y `.agents/handoffs/task_ae5f742f59b9.md`; sin cambios de copy, permisos, acciones servidor ni writes reales. Banco React con promesas controladas y dobles locales; diagnóstico de los rojos previos separado de esta carrera. No cierra F13 global ni cambia otras ramas.

Autorización posterior del Director `msg_57f778a5ca4c`: commit QA separado para `tracking/[id]/__tests__/tracking-razones-resto.test.tsx` y `tracking/[id]/__tests__/carga-razones.test.tsx`, observando transición pendiente y estado definitivo con promesas controladas, nombre y ayuda del botón; sin sleeps ni cambios de producto para acomodar pruebas. Los rojos de ambos casos de motivo y noDisponible ocurren al consultar antes de terminar useTransition; se cotejan los dos intentos del verify y se conservan sus recibos.

## Objetivos de Sam (2026-11-20)

Adopción producto `task_1154a8901407`, base `341d77a9`: Sam respondió «una acción Editar datos por sección y mantener opciones de categoría visibles en filas en móvil»; acepta esos dos patrones de bea7805b6, sin sustituir revisión técnica. Director confirma Editar datos/Editar plan. Allowlist: ShipmentDataPanel.tsx, ShipmentPlanPanel.tsx, ShipmentEditing.module.css; prueba nueva shipment-edicion-explicita.test.tsx y ajustes de apertura explícita en shipment-form-states, shipment-data-panel-cifras, tracking-labels, ficha-consumidores y tracking-razones-resto; scripts/fixtures/tracking-edicion-producto.tsx y tracking-edicion-producto-build.mjs, esta nota y handoff task_1154a8901407. Preservar acciones/payload, guardas, privacidad, NumericInput, fechas y versión de Plan; error conserva borrador, Cancelar restaura props actuales y foco, éxito anunciado, categorías canónicas completas. Probar props cambiantes y permiso revocado. Sin push/PR/publicación ni cierre global F13.

Allowlist de regresión adicional del mismo corte: tracking-permiso-efectivo, datos-reservados-actions y tracking/__tests__/ocultar-nombres-cn para abrir edición antes de comprobar sus contratos vigentes; claridad-t5c-contract solo actualiza cuenta exacta de Plan (un Aviso error enfocable, un status de éxito en lectura), sin ampliar inventario ni retirar mutantes. No se alteran acciones ni permisos para acomodar pruebas.

Corte correctivo `task_74a3cc48ac8f` desde `1075ac6e1`, por revisión `ctx_74e9016e444e`. Reconciliar campos intactos al guardar Datos y entregar el destino vigente al modal. Conservar la confirmación de Datos y la versión de Plan ante props intercaladas, y retirar el error de categoría al corregir el radio. Allowlist exacta bajo `app/studio/(app)/tracking/[id]/`: `_components/ShipmentDataPanel.tsx`, `_components/ShipmentPlanPanel.tsx`, `__tests__/shipment-edicion-explicita.test.tsx`. Incluye este documento y `.agents/handoffs/task_74a3cc48ac8f.md`. Se mantienen acciones, permisos y contratos de servidor. Validación focal con dobles y navegador aislado.

Corte `task_abcce04f96b4` desde `16bcfa3fe`, por revisión `ctx_329062da4137`. La fila observada del servidor gobierna la lectura y el próximo envío de Datos. El `ok` se anuncia por separado y una lectura pendiente conserva el borrador mientras se habilita un nuevo guardado sobre una fila más reciente. Repetir el focal A → B → C → ok B en los dos órdenes de llegada y conservar la reconciliación de campos intactos. Allowlist bajo `app/studio/(app)/tracking/[id]/`: `_components/ShipmentDataPanel.tsx`, `__tests__/shipment-edicion-explicita.test.tsx`. Incluye este documento y `.agents/handoffs/task_abcce04f96b4.md`. El contrato transaccional queda en evaluación separada.

Corte `task_466008229af1` desde `5ebea90e3` tras `ctx_6e908e8890a0`. La fecha, identidad y contenido de props carecen de valor para habilitar el siguiente guardado. Actualizar datos permanece disponible durante espera y error. Una lectura explícita después del ok aporta una base de campos editables y metadatos del panel. Cambios relevantes durante la lectura invalidan el intento. El lector aplica vista, edición efectiva, tenant, membresía activa regional y reserva de contenedor con selección y respuesta mínimas. Allowlist bajo `app/studio/(app)/tracking/[id]/`: `datos-lectura-actions.ts`, `_components/ShipmentDataPanel.tsx`, `__tests__/datos-lectura-actions.test.ts`, `__tests__/shipment-edicion-explicita.test.tsx`. Incluye esta entrada y `.agents/handoffs/task_466008229af1.md`. Diseño aprobado por Dirección en `msg_b71781f8fa63` y criterio acordado en `msg_9b00bc5a5f61`. La guardia transaccional de escritura queda en evaluación separada.

Corte `task_e843ff700456` desde `570c76adf` tras `ctx_4685b71776b8`. Durante la fase inicial de Datos, una prop estrictamente anterior a la fila aceptada conserva esa base para modal y payload, con el borrador activo. Después del ok, únicamente la respuesta de Actualizar datos puede habilitar el siguiente guardado. Allowlist bajo `app/studio/(app)/tracking/[id]/`: `_components/ShipmentDataPanel.tsx` y `__tests__/shipment-edicion-explicita.test.tsx`. Incluye esta entrada y `.agents/handoffs/task_e843ff700456.md`. Se agrega el focal independiente exacto a la matriz versionada.

Corte correctivo `task_2e96687f8010` desde `e14fdc7fb`: contener rechazos de preview alrededor del await y recuperar la revisión vigente; respetar el éxito efectivo de confirmación global con toast/refresh únicos e invalidar cualquier preview posterior tomada antes de conocerlo, preservando borrador. Allowlist: `ReassignClientPanel.tsx`, `tracking/[id]/__tests__/reasignar-orden.test.tsx`, esta nota y `.agents/handoffs/task_2e96687f8010.md`. Nuevos textos solo para error recuperable de transporte y repetir revisión sin perder el motivo; acciones/DB, permisos y QA de otras suites intactos. Banco React con límite, rechazos controlados y dobles locales, sin navegador/verify/publicación; no cierra F13 global.

### Tracking · retorno de foco del pie (task_981fab9ae340)

Hijo aislado desde af4a650c2, sin mover la cabeza F13 medida. Allowlist previa: `app/studio/(app)/tracking/[id]/_components/FooterActions.tsx` (solo foco inicial y referencia del hook canónico), `app/studio/(app)/tracking/[id]/__tests__/footer-retorno-foco.test.tsx`, esta spec y `.agents/handoffs/task_981fab9ae340.md`. Reproducir Volver, Escape y fondo, preservando pending, permisos, ayudas, botones y callbacks; verificar selección/Tab y asistente real con confirmación anidada. Previews y respuestas de acciones solo simulados; no mutaciones ni navegación externa real. Antes/después sintético maxWorkers=1 tras integrador/Compras; browser solo si fuera necesario al final de la cola CBM.

### Tracking · etiquetas y controles hermanos (task_9699034a1fbe-labels)

Encargo separado msg_9e88ce44f183 sobre 60d2a7a14, en la misma sesión escritora que F13. Allowlist: `app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx` (solo dos wrappers para separar label Destino/GPS de botón/enlace), `app/studio/(app)/tracking/[id]/__tests__/tracking-labels.test.tsx`, esta spec y `.agents/handoffs/task_9699034a1fbe-labels.md`; extensión del banco `scripts/carga-razones-fixture.mjs` y su fixture `scripts/fixtures/tracking-razones.tsx` para QA reutilizada, sin segundo navegador. Preservar textos, htmlFor/id, acciones, href, permisos, lectura y patrón pending. Commit separado del resto de F13 mediante staging selectivo, sin promover Ficha.

### F13 · razones de acciones en Carga Tracking (task_9699034a1fbe)

Ampliación previa por msg_1c75c978806a: adoptar también los cuatro sitios corregibles restantes que no tienen ayuda asociada al botón. Se añaden a la allowlist `app/studio/(app)/tracking/[id]/_components/FooterActions.tsx` (razón/checkbox y motivo/código), `app/studio/(app)/tracking/[id]/_components/ReassignClientPanel.tsx` (cliente/preview/motivo), `app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx` (sin cambios/guardando) y `app/studio/(app)/tracking/[id]/__tests__/tracking-razones-resto.test.tsx`. Mantener guardas y callbacks; no cambiar ningún otro estado de los 14 sitios solo espera. Tanda de validación después de Nómina, /entrar y F12, al relevo efectivo de F12.

Fixture de la ampliación: `scripts/fixtures/tracking-razones.tsx`, con componentes reales y respuestas ficticias en memoria; reutiliza el preflight ya declarado, sin alterar la declaración ni los bancos anteriores.

Base aislada 60d2a7a14. Allowlist previa: `app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque.tsx`, `app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque.module.css`, `app/studio/(app)/tracking/[id]/__tests__/carga-razones.test.tsx`, `app/studio/_components/ui/ActionButton.tsx` (prop opcional aria-describedby pasada al button real), `app/studio/_components/ui/ActionButton.test.tsx`, `scripts/carga-razones-fixture.mjs`, esta spec y `.agents/handoffs/task_9699034a1fbe.md`. Inventario externo de 22 pistas en Tracking: clasificar condiciones/ayudas/permisos/navegación, sin convertir ausencia de atributo en incumplimiento. Este corte adopta las cuatro acciones de Corregir/Partir, no cierra F13 ni los otros módulos. Razones visibles vinculadas al botón real, sin foco/hover de disabled ni live region adicional. Guardas, callbacks, ayuda de campos, privacidad y ocultación por capacidades intactas. Prueba antes/después, mutante y teclado/reflujo con fixtures; cargas solo tras cesión de ventanas reservadas, sin writes reales ni push.

Estos tres objetivos dicen qué se considera terminado. Cada decisión de esta spec se mide contra ellos. Sam los pidió en el chat de la sesión «Rebrand Design» y cerró con «Ok, avanzamos»:

1. **Homogéneo.** «Que el sistema se vea homogéneo, que todo lo que cargamos y lo que estamos construyendo salga igual.» Lo que ya existe y lo que se construya después usan el mismo encabezado, los mismos paneles, las mismas tablas y los mismos espacios.
2. **Botones con lógica y con feedback.** «Que los botones tengan lógica, que tengan feedback… que si un guardado me tiene que indicar que está guardando, no me deje oprimirlo cinco veces.» Cada botón muestra que está trabajando y no acepta un segundo clic mientras tanto (SDD-0678, BTN-01 v1.3).
3. **Simétrico y fácil de usar.** «Que sea simétrico… fácil para el usuario final (UI/UX).» Las secciones se ven iguales y la persona que lo usa no tiene que aprender cada pantalla por separado.

## Estado (2026-11-20)

Spec propuesta. **Nada implementado.** Número asignado por el Director General (reserva `codex/sdd-reserve-0688`, `0bf583338`). Va **al final**, después de SDD-0686 (color) y SDD-0687 (cifras), sobre tokens ya estabilizados.

## 1. Problema

**Pedido de Sam, 2026-11-20, literal, en el chat de la sesión «Rebrand Design»:**

- «hay cosas que en nuestro ERP (en nuestro ERP Studio) no se ven tan bien; no está como simétrico en todas las secciones.»
- «Me interesa mucho el tipo de botones, qué hacen los botones y el tema de las reglas. La separación entre títulos, cómo se diferencian los títulos de los mensajes, lo guardado y la experiencia del usuario.»
- Sobre qué pantallas: «Tú tienes que revisar con calma, tómate el tiempo necesario; todas las vamos a cambiar.»

**Lo medido** en `app/studio/(app)/` (55 módulos, 96 páginas, 606 archivos TSX; **M**):

| Qué | Lo medido |
|---|---|
| Título de página | 91 `<h1>` a mano en 87 archivos: 7 tamaños (30 px en 60), 20 combinaciones de margen, 10 clases. Solo una página tiene un componente de encabezado, y es local (`calendario/page.tsx:83`) |
| Panel lateral | 117 `DrawerShell` con 13 anchos (de 480 a 760 px). Uno usa el ancho por defecto y 116 reciben un número libre (`drawer/DrawerShell.tsx:39`) |
| Pie del panel | 45 archivos usan `DrawerShell` sin `DrawerFooter` |
| Tablas | 73 `<table>` crudas en 50 archivos; `TableFrame` se usa 10 veces en 8 archivos |
| Tamaños de letra | 22 tamaños escritos en línea, de 9 a 34 px |
| Espacios | 1.506 rellenos y 1.762 separaciones con número suelto, frente a 354 y 712 con token |
| Esquinas | 245 radios con número suelto en 15 valores |
| Rastro al guardar | `useToast` en 132 archivos; `useRowHighlight` en 14 |
| Botones | 244 de 1.044 fuera del sistema; 20 con alto fijo menor a 32 px; 23 de Noticias Web con el estilo de la web pública; 11 sin `type` |

El detalle por módulo y la lista de archivos están en `docs/design/rebrand-erp/` (evaluación, mejoras adaptables y borrador).

## 2. Qué ya está decidido y esta spec solo adopta

No se inventan reglas donde ya hay política aprobada. Esta spec **las lleva al código**:

| Política aprobada | Qué exige | Estado hoy |
|---|---|---|
| **VIS-02 §3** | Once roles de texto (display, título de pantalla, de sección, de tarjeta, cuerpo, cuerpo compacto, label, eyebrow, caption, dato, feedback); un título principal por pantalla; encabezados en orden lógico | Los roles no existen como estilos con nombre: 22 tamaños sueltos |
| **TBL-01** («adopción pendiente») | Tabla semántica, orden que comunica dirección, vacío que distingue «sin datos» de «sin coincidencias», selección con cantidad, acciones por fila en posición fija | `TableFrame` en 8 archivos; `aria-sort` en 1 |
| **BTN-01 §2, §4, §5 y §7** | Una primaria por contexto, orden por contexto, estados obligatorios, 32 px mínimo, `type` declarado | 244 botones fuera del sistema |
| **BD-037 / SDD-0603** | Qué se oprime, qué avisa y qué solo se lee | Adoptado; quedan los pendientes listados en la SDD-0603 |
| **LOD-01** | Carga, espera y feedback | SDD-0678 trabaja «Guardando…»; no hay esqueletos ni `loading.tsx` |
| **ERR-01** | El error aparece cerca de su causa; no se depende de un toast que expira | Sin lugar fijo para el aviso del formulario |
| **FRM-01** | Obligatorio y opcional se comunican igual; cambios sin guardar se conservan o se advierten | Ayudantes de campo solo en un módulo (`tms/_components/TruckDrawer.tsx:187-311`); no hay aviso de cambios sin guardar |
| **AVS-01** | Avisos y confirmaciones (registro: «verificada») | Su texto canónico es la spec SDD-0165 (no hay `policies/avs-01.md`); la enmienda v1.1 va en su §17 (fase 1) |
| **CMP-01** | Toda pieza nueva entra como `proposed` y se promueve con evidencia | Aplica a cada pieza de §4 |

## 3. Reglas nuevas (cambian políticas; aprobadas por Sam el 2026-11-20, §11)

> **Salvedad · regla 4.** Sam aprobó las seis reglas de botones, pero no se le mostró que la 4 contradice `BRAND.md:360`. La regla 4 estuvo **pendiente de BRAND-CHECK**. **Cerrado el 2026-11-22:** Sam eligió la opción A dibujada («regla a») y la excepción consta en BD-077 (`BRAND-DECISIONS.md`). Las seis reglas están vigentes.

Tomadas de la guía de botones y de notificaciones de Carbon, verificadas en su código y en su documentación pública (ver `docs/design/rebrand-erp/evaluacion-carbon.md` §4). **No se instala ninguna librería.**

**Para BTN-01 (pasaría a v1.3; la v1.2 la tomó SDD-0686 para el color de `primary`):**

1. Etiqueta de **verbo + sustantivo** («Guardar cambios», «Crear embarque»), salvo los comunes («Guardar», «Cancelar», «Cerrar», «Eliminar»). El verbo sale siempre del vocabulario de BTN-01 §3. La regla no lo cambia: le agrega el objeto cuando sin él la acción queda ambigua. «Guardar» a secas sigue siendo válido en el pie de un formulario de un solo objeto (**I**: así se concilia con `btn-01.md:60`). Lo que Sam vio como «así no» fueron «OK» y «Aceptar».
2. **Máximo tres acciones visibles por grupo de botones** (encabezado, pie de panel, barra de herramientas); la cuarta va al menú de acciones. **No relaja la fila de tabla:** ahí sigue el máximo de dos acciones de bajo énfasis de BTN-01 §4 (`btn-01.md:92`).
3. **Un solo tamaño dentro de un grupo** de botones.
4. **Destructivo en tres énfasis** (relleno, contorno, texto) según el riesgo; nunca icono solo. **Vigente** desde el 2026-11-22: el BRAND-CHECK (abajo) se cerró con BD-077.
5. **Posición fija del icono** respecto del texto. Hoy va a la izquierda (`ActionButton.tsx:213-214`); se fija así.
6. **La etiqueta no se corta**: si no cabe, baja de línea.

> 🛑 **BRAND-CHECK · regla 4**
>
> - **Lo que se pide:** un botón destructivo en tres énfasis (relleno, contorno, texto).
> - **Regla que toca:** `BRAND.md:360` («6 variantes oficiales… No inventes») y la regla de `BRAND.md:11` de avisar antes de una variante nueva. Hoy existe un solo `danger`, con relleno.
> - **Estado: cerrado el 2026-11-22 (BD-077, «regla a»). Texto original:** Sam aprobó la regla viéndola dibujada («Reglas de botones: aprobadas las seis»), pero no se le mostró como excepción de marca.
> - **Cómo se cierra:** Sam confirma la excepción con sus palabras. Se lo pregunta el Director General. Si la confirma, se registra en `BRAND-DECISIONS.md`. Si no, la regla 4 se retira o se reduce a variantes que ya existen.
> - **Resultado:** cerrado con BD-077; la pieza de §4 y la parte de la fase 4 ya pueden implementarse. (Texto previo: en BTN-01 v1.3 se escribe como «pendiente de BRAND-CHECK», no como vigente. La pieza de §4 y su parte de la fase 4 no se implementan.)

**Para los mensajes (enmienda de AVS-01; no contradice ERR-01, que ya pide el error cerca de su causa):**

7. **Cuatro tipos con nombre:** en línea, toast, accionable y llamada.
8. **Persistencia escrita:** en línea, hasta cerrarla o resolver · toast, breve y con la información disponible en otro lado · accionable, se queda · llamada, no se cierra y no es para éxito ni error.
9. **Lugar fijo del aviso de formulario:** encima de la fila de botones del pie.

**Medidas (aprobadas por Sam, §11.2):**

10. **Tres anchos de panel lateral** en vez de 13: `sm` 520, `md` 640 y `lg` 760 px. Es la opción A que eligió Sam (§11.2). Hoy hay 520 en 19 paneles, 560 en 37, 640 en 12 y 720/760 en 8 (**M**, sobre `main` `2daee8546`). Se leyó la etiqueta `<DrawerShell …>` completa de los TSX de producción: 117 paneles, de los cuales 116 tienen `width` numérico. La primera versión de esta spec decía 560 en 36 y 720/760 en 7, porque contaba con una búsqueda por líneas que perdía las etiquetas largas. Corregido aquí.
11. **Un solo tamaño y un solo margen para el título de página.**

## 4. Piezas compartidas

Cada una entra por CMP-01 como `proposed`, con su ficha en `docs/governance/components/` y sus pruebas, y se promueve a `canonical` con al menos un consumidor verificado.

| Pieza | Qué resuelve | Base que ya existe |
|---|---|---|
| `EncabezadoPagina` | Eyebrow, título, subtítulo y acciones, con una medida | `.studio-display`, `.studio-eyebrow` |
| `DrawerShell` con `tamano` | De un número libre a `sm \| md \| lg` | `drawer/DrawerShell.tsx` |
| `DrawerFooter` obligatorio con orden | Secundario a la izquierda, principal a la derecha, destructivo aparte (BTN-01 §4) | `DrawerFooter` |
| Estilos de texto con nombre | Los once roles de VIS-02 §3 como clases de `studio.css` | `tokens.css` |
| `Titulo` y `Seccion` | Nivel de encabezado calculado por anidación | — |
| `Pila` | Separación solo con tokens `--s-*` | — |
| `Ficha` | Pares etiqueta y valor para lo que solo se lee | — |
| `Campo` | Etiqueta, ayuda, error y marca de obligatorio iguales (FRM-01) | Ayudantes en `tms/_components/TruckDrawer.tsx` (deuda anotada en `app/studio/CLAUDE.md`, «Deuda técnica conocida») |
| `TableFrame` extendido | Densidad, cifras a la derecha, encabezado fijo, orden anunciado | `ui/DataTable.tsx` |
| Variante destructiva en tres énfasis (BRAND-CHECK de la regla 4 cerrado el 2026-11-22: BD-077) | Regla 4 | `.studio-btn-danger` |

## 5. Fases

Una fase, una rama, una PR. **Las 55 pantallas no entran juntas.** Cada fase fija su allowlist archivo por archivo al abrirse y la añade aquí.

| Fase | Qué | Tamaño |
|---|---|---|
| **1** | **Reglas:** BTN-01 v1.3, política de mensajes, medidas (§3), con Sam. La regla 4 entró pendiente de BRAND-CHECK y quedó vigente el 2026-11-22 (BD-077) | S |
| **2** | **Estilos de texto con nombre** y `EncabezadoPagina`; se adopta en lo que se ve siempre y en tres módulos de muestra. Incluye las **tres vistas** (§11.5): Normal, Compacta y Súper compacta, montadas sobre esos estilos | M |
| **3** | **Paneles:** `tamano` y `DrawerFooter` obligatorio; migración de los 117 paneles por grupos | M-L |
| **4** | **Botones fuera del sistema:** Noticias Web (23), los 20 bajo 32 px y los 11 sin `type`. La variante destructiva en tres énfasis entra: el BRAND-CHECK de la regla 4 se cerró el 2026-11-22 (BD-077) | M |
| **5** | **Encabezados:** los 91 títulos, por grupos de módulos | L, varias PR |
| **6** | **Rastro de fila** (`useRowHighlight`) en todos los listados con acciones | M |
| **7** | **Tablas:** `TableFrame` extendido y adopción de TBL-01 por módulo | L, varias PR |
| **8** | **`Ficha`, `Campo` y `Pila`**, por módulo | L, varias PR |
| **9** | **Higiene con contrato:** radios, espacios y tamaños sueltos | M, continuo |
| **10** | **Portal · reglas 1 a 9 en el código** (§11.3, opción 2): botones y mensajes del Portal con las mismas reglas que el Studio. Las medidas (anchos, encabezado, escala de texto) **no** entran aquí: esperan al rediseño del Portal. Allowlist al abrirla | M |
| **11 a 18** | **Extras aprobados (§9, §11.4):** una fase por extra, en este orden (**I**): aviso de cambios sin guardar, esqueleto de carga, explicación del botón deshabilitado, barra de acciones por lote, páginas de error y «no encontrado», migas de pan, botón único de «Copiar» y paginación en servidor (TBL-01). Propuesta, fase aparte: cada una fija su allowlist al abrirse y va después de las piezas compartidas de §4 | S-M cada una |

**Portal en la fase 1 (I):** las reglas 1 a 9 se escriben en las políticas con alcance Studio y Portal. En la fase 1 es solo política, sin código; el código del Portal llega en la fase 10.

**Orden de los grupos de módulos** (el mismo en las fases 3, 5, 7 y 8):

1. Lo que se ve siempre: menú lateral, barra superior, inicio de sesión.
2. Operación diaria (**I**): `dashboard`, `embarques`, `tracking`, `clientes`, `cn`, `cobranzas`, `facturacion`, `crm`.
3. Los más inconsistentes por medición: `admin`, `marketing`, `academia`, `mailing`, `inspecciones`, `usuarios`, `bitacora`.
4. Dinero: `contabilidad`, `financiero-china`, `seniat`, `fiscal`, `cotizador`, `nomina`, `proveedores`, `tesoreria`, `gastos`.
5. El resto, en grupos de 5 a 8.

### Fase 1 · allowlist

- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`, `docs/specs/README.md`
- `docs/governance/policies/btn-01.md`, el documento de AVS-01 (localizado: `docs/specs/0165-sistema-gobernanza-experiencia-erp-studio/spec.md`, §17), `docs/governance/README.md`, `docs/governance/generated/` y las fichas de `docs/governance/components/` que citan la versión de BTN-01 (`action-menu`, `confirm-dialog`, `segmented-control`)
- `app/studio/CLAUDE.md` (secciones «Estándar de botones» y «Drawers»), `docs/design/studio/_norte/BRAND-DECISIONS.md` (BD-077), `BRAND.md` (solo el puntero a BD-077 en la línea de botones)
- `.agents/handoffs/0688-rebrand-simetria-pantallas.md`

### Fase 2 · allowlist

Aprobada por el Director el 2026-11-23. Sin paneles, tablas, botones, Portal ni migraciones.

- **Base:** `app/studio/studio.css`, `app/studio/tokens.css`, `app/studio/layout.tsx` (script anti-FOUC), `app/studio/_components/appearance-prefs.ts`
- **Piezas nuevas:** `app/studio/_components/ui/EncabezadoPagina.tsx` (+ prueba), `docs/governance/components/encabezado-pagina.json` (CMP-01, `proposed`), `app/studio/_components/__tests__/estilos-texto-contract.test.ts`
- **Tres vistas:** `app/studio/(app)/_components/DensityToggle.tsx` (selector «Vista», con su prueba), `admin/_components/AppearanceSection.tsx` y `apariencia-predeterminada.test.ts`
- **Lo que se ve siempre:** el título del inicio de sesión (`app/studio/(auth)/login/LoginForm.tsx`). El menú lateral y la barra superior quedan sin migrar a los estilos nombrados: sus tamaños en píxeles (10 a 14) pasarían a seguir la vista y cambiarían la vista por defecto; eso lo decide Sam con los valores a la vista.
- **Muestras:** `calendario/page.tsx`, `tracking/page.tsx` y `dashboard/page.tsx`
- **Pruebas ajustadas por consecuencia, fuera de la allowlist aprobada** (la clase `.studio-densidad` ya no existe): `StudioSidebar-tooltip.test.tsx` y `claridad-controles-contract.test.ts`
- **Fuera de la allowlist aprobada, por consecuencia:** `docs/governance/generated/component-registry.json` (regenerado por `pnpm components:index`), `scripts/__tests__/component-registry.test.ts` y `.agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs` (las cuentas pasan de 7 a 8 componentes), y una línea de `app/studio/CLAUDE.md` (vista en lugar de densidad `compact|spacious`)
- **Documentos:** esta spec y `.agents/handoffs/0688-rebrand-simetria-pantallas.md`

**Cómo quedó la vista (§11.5):** `data-density` vale `normal` (sin atributo; los valores de `:root`), `compact` (por defecto) o `ultra`. «Amplia» (`spacious`) se retira y lo guardado como `spacious` se lee como Normal. Los once tamaños de texto son variables `--t-*` en `tokens.css`, con los valores que Sam aprobó el 2026-11-23.

**Decisiones cerradas por Sam el 2026-11-23** (cita textual, que relayó el Director): «0688: la vista Compacta queda por defecto y apruebo los tamaños propuestos». Cubre cuatro puntos:
- **A · tamaños** de los once roles: los de `tokens.css` (Normal, Compacta y Súper compacta).
- **B · piso de 12 px**: eyebrow y caption a 12 px en las tres vistas.
- **C · «Normal» nueva**: 14 px y filas de 44 px, distinta de la «normal» anterior.
- **D · Súper compacta** comprime espacios y títulos, no el cuerpo; con **Compacta por defecto**.

## 6. Aceptación

Cada regla se vigila con un contrato que mide comportamiento o estructura, con piso y con mutante (`docs/engineering/project-rules.md`, «Contratos que miden el comportamiento»).

- **Encabezado:** toda `page.tsx` de módulo usa `EncabezadoPagina`; lista congelada de pendientes que solo baja. Un solo `<h1>` por pantalla.
  Contrato QA progresivo desde `13f460916`: [alcance, comandos y límites de render](encabezados-contrato.md), [matriz por ruta](encabezados-matriz.md) y [pendientes por identidad y escenario](encabezados-pendientes.json). Este contrato no declara terminada la adopción visual.
- **Paneles:** ningún `DrawerShell` recibe `width` numérico; todo panel con formulario usa `DrawerFooter`. En el pie, el principal es el último en el orden del documento y el destructivo no es adyacente al principal.
- **Texto:** lista congelada de archivos con `fontSize` numérico en línea, que solo baja.
- **Botones:** ningún `<button>` declara alto menor a 32 px; todo `<button>` declara `type`; ningún archivo del Studio usa clases de la web pública para pintar un botón.
- **Rastro:** todo listado con acciones que mutan usa `useRowHighlight`.
- **Tablas:** las tablas adoptadas anuncian el orden (`aria-sort`) y distinguen «sin datos» de «sin coincidencias».
- **Sin regresión:** siguen pasando los contratos de SDD-0603, SDD-0628 y SDD-0678.
- Ningún texto visible cambia salvo las etiquetas de botón que la regla 1 obligue a completar; esas se listan en la PR, una por una, para aprobación.
- **Portal (fase 10):** los contratos de botones (alto mínimo, `type`, etiqueta con verbo del vocabulario, un tamaño por grupo, a lo sumo tres a la vista) y de mensajes (tipo con nombre, persistencia, aviso del formulario encima del pie) corren también sobre `app/portal/`, con su propia lista congelada que solo baja. Las medidas del Portal no se miden en esta fase.
- **Extras (fases 11 a 18):** cada uno trae su contrato con piso y mutante antes de cerrar su fase. Por ejemplo:
  - cerrar un panel con cambios pregunta antes de perderlos;
  - toda ruta del grupo 2 tiene `loading.tsx`;
  - un botón deshabilitado expone su motivo con `aria-describedby`;
  - la barra por lote solo aparece con selección y dice cuántas filas;
  - las páginas de error y «no encontrado» ofrecen cómo volver;
  - las migas de pan reflejan la ruta;
  - hay un solo componente de «Copiar»;
  - la lista paginada no carga más de una página (TBL-01).

  El criterio exacto se fija al abrir cada fase (**I**).

## 7. Gate VIS-01

| Punto | Clasificación |
|---|---|
| Presupuesto de énfasis | Cumple: se retiran primarios repetidos (Noticias Web) |
| Acción dominante | Cumple: una por contexto; se vigila en el pie de los paneles |
| Semántica de color | No cambia aquí: la fija SDD-0686 |
| Contraste | Hereda de los contratos existentes |
| Tokens | Sin colores nuevos. Tokens de medida para los tres anchos de panel y, si hace falta, de tiempo para la confirmación |
| Estados sin color | Cumple |
| Light/dark | Recorrido en pantalla pendiente por fase |
| Móvil | **No conformidad previa sin resolver** (SDD-0603: a 375 px el menú lateral ocupa casi toda la pantalla). Esta spec no la empeora; un panel `lg` se limita a `96vw` como hoy |
| Movimiento reducido | No aplica |

## 8. Verificación y publicación

- `/ui-check` por PR; `/ui-pro` en las pantallas del grupo 2 al cierre.
- Recorrido en la imagen de prueba por fase, en claro, oscuro y compacto, con datos tapados.
- `pnpm verify` con turno del Director; CI verde; revisión independiente que lanza el Director General.
- Fusionar y publicar piden cada uno su autorización.

## 9. Extras (los ocho aprobados por Sam el 2026-11-20, §11 punto 4)

Faltan hoy y mejoran la experiencia. Cada uno es una fase propia (fases 11 a 18 de §5): aviso de cambios sin guardar, esqueleto de carga y `loading.tsx`, explicación accesible del botón deshabilitado, páginas de error y de «no encontrado», migas de pan, botón único de «Copiar», barra de acciones por lote, paginación en servidor (TBL-01). Detalle en `docs/design/rebrand-erp/checklist-y-color.md` §3.

## 10. Lo que esta spec no cubre

Color (SDD-0686), formato de cifras (SDD-0687), las **medidas** en el Portal (anchos, encabezado y escala de texto esperan a su rediseño; las reglas 1 a 9 sí entran, en la fase 10, por la decisión de Sam en §11.3), la web pública, los siete archivos detenidos por la PR #318 (SDD-0603) y cualquier cambio de datos.

## 11. Pendientes de decisión (Sam)

1. ~~Reglas de botones 1 a 6 de §3.~~ **Aprobadas el 2026-11-20.** Sam vio las seis dibujadas, cada una con su «así no» y su «así sí», y respondió: «Reglas de botones: aprobadas las seis». Entran en BTN-01 v1.3.
   Las reglas 7 a 9 (mensajes) quedaron **aprobadas el 2026-11-20**. Sam vio dibujados los cuatro tipos (en línea, toast, accionable y llamada), cada uno con su persistencia, y el lugar fijo del aviso del formulario encima de la fila de botones del pie. Respondió: «Reglas de mensajes: aprobadas las tres». Se escriben como enmienda de AVS-01.
2. ~~Los tres anchos de panel (regla 10).~~ **Decidido el 2026-11-20: opción A, `sm` 520, `md` 640 y `lg` 760 px.** Sam comparó dos opciones dibujadas sobre una pantalla de 1.400 px:
   - **A** (520 · 640 · 760): no cambian 32 de los 116 paneles con ancho numérico y se achican unos 49, sobre todo los 37 que hoy miden 560 y pasan a 520.
   - **B** (560 · 640 · 720, la recomendada): no cambian 56 y se achica 1.

   Respondió: «Anchos de panel: opción A, 520, 640 y 760». **Cómo se aplica (M, conteo de `width={N}` en `<DrawerShell>`):**
   - Cada panel va al ancho más cercano (**I**).
   - Todo panel que se achica se revisa en pantalla. Si un campo, una tabla o el pie no caben en el ancho nuevo, sube al siguiente (520 → 640), nunca a un cuarto ancho (**I**: Sam solo eligió «opción A»; esto es cómo se aplica sin cortar contenido).
   - Esa revisión es parte de la aceptación de la fase que toque cada módulo (**I**).
3. ~~Si la simetría se extiende al Portal.~~ **Decidido el 2026-11-20, opción 2 de tres** (Sam: «la 2»):
   - **Entran ahora al Portal:** las reglas de botones (1 a 6) y las de mensajes (7 a 9). Son reglas de comportamiento, así que el cliente las ve igual que la oficina (**I**: el motivo es el de la propuesta que Sam eligió, no palabras suyas). Se hacen en la fase 10.
   - **Esperan al rediseño del Portal:** las medidas (anchos de panel, encabezado y escala de texto), para no rehacerlas cuando llegue el portal nuevo.
4. ~~Cuáles extras de §9 entran.~~ **Decidido el 2026-11-20: entran los ocho.** Sam marcó en una lista con casillas: «Aviso de cambios sin guardar, Esqueleto de carga, Explicación del botón deshabilitado, Barra de acciones por lote, Páginas de error y no encontrado, Migas de pan, Botón único de Copiar, Paginación en servidor». Cada uno va en su propia fase (fases 11 a 18 de §5). Que vayan después de las piezas compartidas (§4) y que la paginación siga TBL-01 es **I**, no palabras de Sam.
5. **Tres vistas para compactar el Studio (pedido de Sam del 2026-11-21).**
   - **El pedido:** «una opción de tres vistas de zoom, o más bien de compactar»: la original, «Compactar» y «Súper compactar». Sirve para que nadie oprima Control Menos en Chrome, «que lo hace ver mal». Sam quiere que la opción venga incorporada.
   - **La propuesta que vio dibujada:**
     - un selector «Vista» de tres opciones en la barra superior, que reemplaza el botón «Compacto»; también en Administración › Apariencia, donde «Amplio» sale;
     - por defecto, «Compacta», como hoy.
     - Las tres vistas:
       - **Normal:** texto de 14 px y filas de 44 px;
       - **Compacta:** la densidad actual, filas de 36 px;
       - **Súper compacta:** texto un 10 % más chico y filas de 32 px.
     - Piso en todas: texto de 12 px y nada que se oprima bajo 32 px (SDD-0603). El zoom del navegador no se bloquea. El color y el contraste no cambian.
   - **Opciones de construcción:**
     - bien hecha: medidas propias del Studio, montada sobre los estilos de texto con nombre de la fase 2;
     - rápida: `zoom` de CSS. Rompe el piso de 32 px y obliga a revisar arrastres y posiciones calculadas.
   - **Decisión de Sam del 2026-11-21: «Bien hecha, con la 0688».** Entra en la fase 2.
   - **Dónde se guarda la preferencia: decidido el 2026-11-21, «Por navegador».** Sam eligió esa opción sabiendo que la otra guardaba la última elección en el perfil de cada usuario. Se guarda en el navegador, como hoy el tema y la densidad, y no lleva migración. En el chat de la sesión «Rebrand Design», el mismo día, Sam respondió además «Navegador, luego perfil». La fase 2 la guarda en el navegador. Pasarla después al perfil de cada usuario es un paso aparte, con su migración y su OK nominal, que no entra en esta spec.

Con esto, todos los pendientes de decisión de esta spec quedan cerrados.

### Reparación focal de ocho enlaces · task_2f41c05ec62b

Allowlist previa: `app/marca/_components/BrandGate.tsx`, `app/marca/page.tsx`, `app/studio/(app)/despacho/_components/CreateOdDrawer.tsx`, `app/studio/(app)/despacho/page.tsx`, `app/studio/(app)/error.tsx`, `app/studio/(app)/legal/evidencia/[code]/page.tsx`, `app/studio/(app)/ordenes-compra/_components/OrdenesCompraClient.tsx`, `app/studio/(app)/reportes/_components/ReportesClient.tsx`, `scripts/qa/ocho-enlaces-casos.json`, `scripts/qa/ocho-enlaces-lint.mjs`, `app/studio/_components/__tests__/ocho-enlaces-navegacion.test.tsx`, esta adenda y `.agents/handoffs/task_2f41c05ec62b.md`.

Conservar href literal, query de login, nombres, clases/estilos, permisos y descarga JSON separada. Navegación ordinaria con Next Link sin prefetch; sin interceptar foco o clic modificado. La salida de error al dashboard conserva anchor nativo y reset, incluso al mismo pathname fallido: excepción documentada solo de esa línea, nunca desactivar regla por archivo o global. SSR debe conservar un enlace operable sin JavaScript. Positivos/negativos y contraste de lint contra dc2bacf5; foco ligero espera cesión efectiva Despacho, sin verify/browser/servicios propios.

### F11 · piloto de cambios sin guardar en Feriado y Puesto

Task `task_4432c875d054`, base `d31753859`. Allowlist antes de producto:
- `app/studio/(app)/nomina/_components/FeriadoDrawer.tsx`
- `app/studio/(app)/nomina/_components/PuestoDrawer.tsx`
- `app/studio/(app)/nomina/_components/useNominaDraftGuard.tsx`
- `app/studio/(app)/nomina/_components/borradores-piloto.test.tsx`
- Esta spec y `.agents/handoffs/task_4432c875d054.md`.

Guarda local del piloto FRM-01: comparar valores efectivos con los iniciales,
incluido el texto visible incompleto de DateField; confirmar solo si difieren.
Reutilizar ConfirmDialog como UserDetailDrawer, con foco inicial seguro,
Seguir editando y Descartar cambios. Pendiente no se cierra; éxito sale sin aviso.
Sin persistencia de borradores. La navegación fuera de los drawers queda fuera.
Coordinar tamaños/pies de `ctx_f97693bd322f` y validar composición por SHA.

### F17 · primer grupo de copia · task_69e69da0bd49

Preparación conjunta posterior `task_7ea5e3f7d772`: allowlist propia limitada a esta adenda, su handoff y `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.copia-contenedor.test.tsx`. Caso preparado con EmbarquesClient/ListaDeContenedores reales, datos ficticios y clipboard de memoria: número visible literal, expansión/selección invariantes, ausencia de acción sin número, foco, pending/reintento y selección manual ante error/API ausente. Sin ejecutarlo hasta el único foco que asigne Dirección sobre la cabeza compuesta después de la reparación de tipos de las pruebas existentes.

Ampliación documental previa a generar el catálogo: `scripts/__tests__/component-registry.test.ts`, `.agents/plugins/plugins/erp-studio-governance/references/policy-registry.json` y `.agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs`. Solo se añade la pieza F17 al agregado y a las listas exactas de registro; no cambia políticas ni controles de F16.

Allowlist previa: `app/studio/_components/ui/CopiarCodigo.tsx`, su prueba
`CopiarCodigo.test.tsx`, `docs/governance/components/copiar-codigo.json`,
`docs/governance/generated/component-registry.json` (solo índice derivado),
`app/studio/(app)/facturacion/[code]/page.tsx`,
`app/studio/(app)/tracking/[id]/_components/ShipmentHeader.tsx`,
`app/studio/(app)/clientes/_components/ClientDetailContent.tsx`,
`app/studio/(app)/embarques/_components/EmbarquesClient.tsx`,
`scripts/fixtures/copiar-codigo.tsx`, `scripts/copiar-codigo-fixture.mjs`,
esta spec y `.agents/handoffs/task_69e69da0bd49.md`.

Primitiva Studio proposed, inspirada en CopyCodeButton del Portal sin importarlo.
Recibe solo código ya visible/autorizado y tipo; nunca entidad completa o nombre.
Copia literal sin normalizar. Ausente/vacío no ofrece acción; DTD-0000 no se
interpreta globalmente: cada consumidor respeta su rama visible y significado.
Copiado solo al resolver; rechazo/API ausente ofrece selección manual del literal.
Control hermano del chip de historial y del botón de contenedor, sin anidación.
Sin editar Migas ni ampliar permisos. Superficies restantes y promoción pendientes.

## 12. Límites

Las cifras son conteos de código; no se abrió ninguna pantalla. Un número suelto puede coincidir con el token y verse bien. El orden por «operación diaria» es inferencia: no se midió el uso real de cada módulo.


### Fase 3 · primer grupo: Academia (task_76c151fca773)

Allowlist exacta fijada antes de editar producto:
- `app/studio/_components/ui/drawer/DrawerShell.tsx`
- `app/studio/tokens.css`
- `app/studio/studio.css`
- `app/studio/(app)/academia/_components/CohortDrawer.tsx`
- `app/studio/(app)/academia/_components/CourseDrawer.tsx`
- `app/studio/(app)/academia/_components/CourseEditorDrawer.tsx`
- `app/studio/(app)/academia/_components/EnrollmentDrawer.tsx`
- `app/studio/(app)/academia/_components/LessonDrawer.tsx`
- `app/studio/(app)/academia/_components/ModuleDrawer.tsx`
- `app/studio/_components/ui/drawer/__tests__/tamano-academia.test.tsx`
- `scripts/fixtures/academia-paneles.tsx`
- `scripts/academia-paneles-fixture.mjs`
- Esta spec y `.agents/handoffs/task_76c151fca773.md`.

Contrato: `tamano` expl?cito prevalece sobre `width`; sin `tamano` se conserva
`width` y default 620, sin modificar consumidores restantes. Tokens 520/640/760.
Academia: Cohort/Course/Lesson md (620?640), Module sm (520),
CourseEditor lg (720?760), Enrollment sm (560?520), sujeto a medici?n real.
Los cinco formularios conservan su pie y asociaci?n HTML; CourseEditor no tiene
formulario propio: conserva acciones distribuidas y subpaneles, sin pie artificial.
Clientes y la ficha de 1100 quedan fuera. Inventario del Director: 119 sitios,
118 widths expl?citos; es referencia recibida, no recuento ejecutado por este Worker.


Fase 3 · corrección del arnés (task_90f3e32e355e): misma allowlist de producto,
sin cambios de tamaños. Se autoriza editar el ejecutable, fixture y contrato ya
listados y `.agents/handoffs/task_90f3e32e355e.md`. El ejecutable genera y sirve
HTML SSR propio e hidrata el componente desde fuentes actuales; no consume HTML temporal.


Fase 3, task_16813437fd43: misma allowlist de cinco formularios y arnes de
fase 3; se retira autoFocus redundante si la prueba confirma la causa.
Se agrega .agents/handoffs/task_16813437fd43.md a la allowlist documental.
CourseEditor y useDialogA11y quedan sin cambios.


Fase 3, task_bc6fbb367cd5: allowlist focal CourseEditorDrawer.tsx, el arnes
y fixture de Academia existentes, esta spec y .agents/handoffs/task_bc6fbb367cd5.md.
Reproducir cierre anidado y conservar activador durante recarga; sin hook global.


Fase 3, task_b2c4a46824ec: allowlist CourseEditorDrawer.tsx, scripts/fixtures/academia-paneles.tsx,
scripts/academia-paneles-fixture.mjs, esta spec, .agents/handoffs/task_b2c4a46824ec.md.
Coordinado con Director: app/studio/_components/ui/drawer/useDialogA11y.ts solo
exportar isTopmostDialog existente; no alterar selector, algoritmo ni Escape de Clientes.
### Fase 8 · primer corte de ejemplos en Tracking (2026-11-24)
Sam eligió «Dentro»: breve y discreto, sin fila de ayuda solo para el ejemplo. Este corte aplica únicamente ejemplos/formatos; no implementa ni decide el tratamiento A/B de datos de lectura ni completa Ficha/Campo/Pila. Modelo opcional conserva etiqueta y usa «Ej. Ford 350»; vacío muestra pista, escrito/guardado muestra dato normal, al vaciar vuelve la pista. Motivo usa «Ej. cambio de itinerario». GPS conserva las dos formas admitidas con «Coordenadas o enlace de Maps». Origen, Destino y Notas no necesitan ejemplos redundantes. Máscaras, unidades, instrucciones esenciales y vía «Corregir medidas» se conservan.

Allowlist exacta de este corte:
- `docs/design/rebrand-erp/piloto-formularios/index.html`
- `app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx`
- `app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel.tsx`
- `app/studio/(app)/tracking/[id]/_components/ShipmentExamples.module.css`
- `app/studio/(app)/tracking/[id]/__tests__/shipment-form-states.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_d020de3b52ea.md`

Aceptación: ::placeholder local con ink-soft, opacity 1 y cursiva; texto introducido conserva estilo normal y tinta. Medir 4,5:1 contra fondo real en ambos temas, distinguir también por prefijo Ej. o instrucción de formato. No alterar initial/defaultValue, name, FormData, dirty, acciones, permisos ni cálculos. Prueba focal con fixtures de vacío, edición, vaciado y guardado simulado/reapertura; probar contenedor/permisos. Piloto abre Dentro y mantiene comparación, ambos temas y móvil. No ampliar estilos globales ni promover componente CMP. Revisión visual/teclado/lectura se documenta con sus límites en handoff; verify/build pesados esperan turno de PC.


### Fase 8 · corte local Tracking: peso y volumen (2026-11-24)

Base hija `67636496e`. Aplicación de SDD-0603 §La regla, punto 3, y §4 de esta spec: texto sin cajón, pares etiqueta/valor semánticos seleccionables. No requiere regla nueva ni aprobación nominal nueva. No cambia la política numérica canónica ni el contrato separado de propuestas de ejemplos de Sam.

Allowlist exacta del encargo y ampliación del coordinador para compartir el permiso existente:

- `app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx`
- `app/studio/(app)/tracking/[id]/page.tsx`
- `app/studio/(app)/tracking/[id]/__tests__/shipment-data-panel-cifras.test.tsx`
- `app/studio/(app)/tracking/[id]/__tests__/shipment-form-states.test.tsx` (consumidor que esperaba peso disabled; se sustituye por lectura semántica, sin controles ni payload, conservando edición fuera)
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_93118be49002.md`

Aceptación: en contenedor, `dl/dt/dd` con Peso y Volumen; peso es-VE mínimo 2 y máximo 4 decimales como la vista previa vigente, CBM con `formatCbm` y unidad m³; cero no es ausencia y null indica «Sin dato» sin unidad inventada. Sin inputs visibles ni ocultos de medidas, sin sus nombres en FormData, manteniendo el guard de dirty que excluye medidas en contenedor. Fuera se conserva NumericInput, parser, nombres, validación, edición y payload. La lectura deriva de props actuales al cambiar embarque/estado, sin estado duplicado. La indicación existente aparece solo con enContenedor y el mismo puedeCorregir usado por CargaDelEmbarque. Privacidad y campos de cliente intactos.

CMP-01: no existe Ficha en el catálogo de esta base; se usa construcción HTML semántica local, sin crear/promover una primitiva compartida ni alterar catálogo. Cumplimiento de BD-037/SDD-0603 y formato vigente; nuevas acciones, capacidades, dominio, migraciones y marca no aplican. Verificación runtime y visual pendiente: no hay node_modules y el encargo prohíbe instalar y correr verificaciones pesadas durante el turno de Tracking/menú. El estado global de la spec no cambia.

### Fase 8 · corte local Tracking: Cliente y Shipping Mark (2026-11-24)

Base hija 29b7bdc41. Pares etiqueta/valor seleccionables, sin campos visibles ni ocultos ni nombres en FormData. Conserva valores y comparte el criterio esSinCliente de la cabecera (null, vacío/espacios, DTD-0000): «Sin cliente asignado»; marca válida sin nombre: «Nombre no registrado». Sin marca: «Sin Shipping Mark». Con nombres ocultos el nombre nunca participa del render ni se agrega a atributos o contenido accesible. Sin nuevos datos desde servidor, consultas, acciones, permisos o asignación duplicada.

Allowlist exacta:
- `app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx`
- `app/studio/(app)/tracking/[id]/_components/ShipmentExamples.module.css`
- `app/studio/(app)/tracking/[id]/_components/ClienteDelEmbarque.tsx`
- `app/studio/(app)/tracking/[id]/_components/cliente-identidad.ts`
- `app/studio/(app)/tracking/[id]/__tests__/shipment-data-panel-cifras.test.tsx`
- `app/studio/(app)/tracking/[id]/__tests__/shipment-form-states.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_05b583be52c5.md`

Ficha evaluada bajo CMP-01: dos grupos justifican reutilización local del estilo semántico, pero no acreditan promoción compartida. No existe Ficha registrada en esta base; se conserva HTML local. Extracción futura como proposed requerirá ficha y evidencia de consumidores; canonical requiere revisión de diseño, teclado/lector, mobile/dark y tests. No se altera el catálogo ni el estado global de la spec.

Aceptación pendiente de runtime: nombre/privacidad en HTML completo, marcas presentes/ausentes/largas, FormData sin identidad, navegación entre filas y copiar mediante selección nativa del navegador. El CSS permite reflujo sin truncar ni poner nombres en title. Suites focales preparadas, con listas de medidas e identidad identificadas por separado. Este turno solo admite verificaciones livianas; verify/build y ui-check esperan turno del coordinador.

### Fase 8 · corrección de revisión independiente: permiso efectivo (2026-11-24)

Antes de implementar: CHANGES REQUESTED sobre 586c936cb. Datos del envío y Plan deben mostrar solo lecturas cuando el gate efectivo servidor de edición de Tracking deniega. Reutilizar moduleEditGate, que comparte el predicado de moduleEditDenial y exige tenant activo; no resolver permiso con el rol a secas. Sin modificar RBAC, DB ni privacidad. Las acciones conservan sus propios guards, y las capacidades independientes conservan su autorización específica.

Sin edición: ningún formulario, input/select/textarea ni submit en ambos paneles; datos, unidades y fechas como pares semánticos sin caja, respetando ocultación del nombre/GPS. Con edición: mantener inputs/names/payload fuera del contenedor y medidas de lectura dentro, con corrección por su capacidad propia. Cubrir support real, editor, override denegado, grants y scope según contrato vigente, tenant ausente/inactivo; no inventar una denegación de scope para Tracking si el helper no la contempla. Navegador y regresiones esperan turno fuerte; no instalar ni correr verify ahora.

Allowlist acumulada: las listas de los tres cortes anteriores más `app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel.tsx`, `app/studio/(app)/tracking/[id]/__tests__/tracking-permiso-efectivo.test.tsx`, `app/studio/(app)/tracking/[id]/__tests__/datos-reservados-actions.test.tsx` (consumidor de edición ahora explícito), `.agents/handoffs/task_c5fbd0187b3b.md` (handoff documental del acumulado, omitido antes) y `.agents/handoffs/task_2b4e39a4a38f.md`. No requiere editar el handoff anterior; se incluye como archivo ya existente del diff acumulado.
### Fase 3 · Clientes (task_c4131ec794aa)

Allowlist exacta del grupo, incluidas las ampliaciones coordinadas de pie y Escape:
- `app/studio/(app)/clientes/_components/ClientDrawer.tsx`
- `app/studio/(app)/clientes/_components/FusionPanel.tsx`
- `app/studio/(app)/clientes/_components/ClientDetailPanel.tsx`
- `app/studio/(app)/clientes/_components/clientes-paneles.css`
- `app/studio/_components/ui/drawer/DrawerShell.tsx` (composición optativa de DrawerFooter)
- `app/studio/_components/ui/drawer/useDialogA11y.ts` (Escape del menú enfocado)
- `app/studio/_components/ui/drawer/useDialogA11y.test.tsx`
- `app/studio/_components/ui/drawer/__tests__/footer-composicion.test.tsx`
- `app/studio/_components/ui/SplitActionButton.tsx` (solo atributo propietario de Escape)
- `app/studio/_components/ui/SplitActionButton.test.tsx`
- `scripts/fixtures/clientes-paneles.tsx`
- `scripts/fixtures/clientes-datos.json`
- `scripts/clientes-paneles-fixture.mjs`
- Esta spec y `.agents/handoffs/task_c4131ec794aa.md`.

| Variante | Baseline 106b9c4ee | Contrato local |
|---|---|---|
| Crear/Editar cliente | 560, pie propio, autoFocus; retorno de foco fallaba | sm 520, DrawerFooter con split real o submit HTML; sin autoFocus |
| Fusión | 640, DrawerFooter existente; comparación desbordaba en móvil | md 640; comparación apilada en contenedor estrecho |
| Ficha de consulta | 1100; cuatro pestañas; sin formulario propio | lg 760, mismas pestañas y componentes; reflujo local sin pie artificial |

Baseline visual: `%TEMP%/clientes-real-BOZa6Z/report.json`, con capturas por
variante y pestaña, y comparación experimental 1100/760 antes de producto.
El banco routing de 0715 y el de ficha de 0669 encontrados en TEMP simplificaban
contenido y no acreditan esta ficha completa. El banco nuevo ejecuta
ClientDetailContent real con adaptadores de lectura/permisos y datos ficticios;
conserva pestañas, identidad, asesor, asignación y tarjetas reales. Acciones de
escritura bloqueadas o resueltas exclusivamente en memoria, sin PII.

DrawerFooter conserva su markup y medidas ordinarias. Con primaria propia no
exige formId/canSubmit/submitLabel ficticios; el consumidor controla su pending.
La destructiva queda separada de Cancelar y del grupo principal, que va al final.
SplitActionButton conserva acciones, memoria y menú; solo declara un atributo
que permite al hook ceder Escape al menú enfocado dentro del diálogo superior.
Pending y Tab conservan sus contratos. isTopmostDialog no se modifica.

El reflujo de ficha se limita al panel de Clientes: cuerpo en una columna,
franja no sticky dentro del scroll y filas de envíos/cotejo apiladas cuando
corresponde. No se editan ClientDetailContent, permisos, asignación, fusión,
mutaciones ni navegación canónica. La ficha directa conserva su presentación.
La matriz y los límites de aceptación local se registran en el handoff; no cierra
la fase general ni sustituye verify/build/CI ni revisión integrada del Director.
### Fase 4 · grupo Noticias, recorrido editorial

Base `7243f20546e651807cd12c74457fe615c5a1bf82`. Allowlist exacta de este grupo:
- `app/studio/(app)/marketing/noticias-web/_components/Step0Brief.tsx`
- `app/studio/(app)/marketing/noticias-web/_components/Step1Headlines.tsx`
- `app/studio/(app)/marketing/noticias-web/_components/Step2Outlines.tsx`
- `app/studio/(app)/marketing/noticias-web/_components/Step3Article.tsx`
- `app/studio/(app)/marketing/noticias-web/_components/NoticiasActions.css`
- `app/studio/(app)/marketing/noticias-web/_components/Step3Article.css` (corrección focal del fondo hover de secundarios; conserva contraste del artículo)
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/0688-noticias-botones.md`

Inventario inicial: 28 botones HTML, todos con type; incluye selectores y fondos de modal. Este grupo conserva SegmentedControl y selector de estructura; migra las nueve acciones HTML del recorrido y mide también ActionButton del Brief. Resto del módulo pendiente, sin cierre global de fase. Sin cambios de mutaciones, callbacks ni guardas editoriales.

La revalidación del grupo incluye opciones inactivas y seleccionadas de tipo y arquitectura en ambos temas, además de acciones en carga y deshabilitadas con orígenes simulados; las paletas locales no se propagan desde el contenedor a todos los selectores. La guarda VERIFICAR se aísla con artículo suficiente antes de agregar el marcador. Evidencia y delta en el handoff del grupo.

### QA focal de tipos del candidato c69217d38 (task_d3a7e722c292)

Allowlist exacta de esta corrección, sin cambios de producto ni aserciones:
- `app/studio/(app)/tracking/[id]/__tests__/shipment-data-panel-cifras.test.tsx`
- `app/studio/_components/ui/drawer/__tests__/qa-conjunto-escape.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md` (solo esta allowlist)
- `.agents/handoffs/task_d3a7e722c292.md`

### Fase 5 · listados operativos (task_b44f61181b37)

Base e4a9e8168. Allowlist exacta previa a implementación:
- `app/studio/(app)/clientes/_components/ClientsClient.tsx`
- `app/studio/(app)/embarques/_components/EmbarquesClient.tsx`
- `scripts/fixtures/listados-encabezados.tsx`
- `scripts/listados-encabezados-fixture.mjs`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_b44f61181b37.md`

Reutilizar EncabezadoPagina preservando literalmente copy, acciones y condiciones,
referencias, foco, filtros y pestañas. Sin mutaciones, permisos ni fichas.
CMP-01: reutilización del componente proposed asignado por este encargo; no promoción.
VIS-01/VIS-02/A11Y-01: medir h1 único, escala efectiva, reflujo y teclado en
claro/oscuro, 1280/390/320 y tres densidades, antes/después con fixtures locales.
Reutilizar dependencias existentes, una corrida focal a la vez; verify general,
publicación e integración pendientes del Director. Sin datos reales.

#### Fase 5 · reparación de tipos del fixture (task_25692678b1cc)

Base b8304de95. Allowlist exacta: `scripts/fixtures/listados-encabezados.tsx`,
`scripts/listados-encabezados-tipos.mjs`, esta spec y
`.agents/handoffs/task_b44f61181b37.md`. Completar el dato sintético conforme a
ClientListRow y ShipmentListRow reales, sin aserciones que oculten incompatibilidad,
sin editar JSON compartido, tipos ni componentes de producto. Reproducir TS2352
antes de corregir, comprobar tipos del fixture con opciones/declaraciones del
proyecto y ejecutar el encabezado focal después, en serie con dependencias
existentes. Sin verify global, conjunto integrado ni push.
### QA focal CommonJS a ESM (task_247ff4900090)

Base `62787ff61`. Allowlist: rename de `.agents/handoffs/0686-fichas/observar.cjs`,
`scripts/qa-noticias-articulo.cjs`, `scripts/qa-noticias-f4-recibo.cjs` y
`scripts/qa-rebrand-procedencia.cjs` a las mismas rutas con extensi?n `.mjs`;
los handoffs activos `0686-fichas.md` y `0686-contraste-noticias.md`, este spec
(solo esta adici?n) y `.agents/handoffs/task_247ff4900090.md`.
Las referencias de comandos en resultados hist?ricos conservan su extensi?n original.
Los comandos actuales usan `.mjs`. Procedencia conserva los originales en la base
completa y exige los blobs nuevos de HEAD y ausencia de originales en disco;
por ello debe correrse despu?s del commit, y una edici?n local falla.
No cambia hashes ni mediciones anteriores, configuraci?n ESLint ni producto.
### Fase 4 · controles editoriales restantes

Base f31a4cbd2. Allowlist exacta previa a edición:
- app/studio/(app)/marketing/noticias-web/_components/CategoryDetector.tsx
- app/studio/(app)/marketing/noticias-web/_components/KeywordPanel.tsx
- app/studio/(app)/marketing/noticias-web/_components/ManualPromptModal.tsx
- app/studio/(app)/marketing/noticias-web/_components/NoticiasWebClient.tsx
- app/studio/(app)/marketing/noticias-web/_components/PublishModal.tsx
- app/studio/(app)/marketing/noticias-web/_components/RouteIdeaPanel.tsx
- app/studio/(app)/marketing/noticias-web/publicadas/_components/EditarNoticiaForm.tsx
- app/studio/(app)/marketing/noticias-web/_components/NoticiasActions.css
- docs/specs/0688-rebrand-simetria-pantallas/spec.md
- .agents/handoffs/0688-noticias-controles-editoriales.md

Conserva selectores, expansores, fondos de modal, copy, callbacks y guardas. Sin componentes compartidos ni servicios. Verificación focal con dependencias existentes; verify general pendiente del turno del Director.

Ampliación coordinada: `app/studio/(app)/marketing/noticias-web/_components/Step1Headlines.tsx`, únicamente clases de alcance de categoría/tono para piso táctil local bajo pointer coarse. No cambia medidas de escritorio ni otros consumidores de SegmentedControl.

Corrección coordinada posterior a `49a5ce36e`: aviso de error ilegible sobre el marco claro de edición en tema oscuro. Allowlist exacta: `app/studio/(app)/marketing/noticias-web/publicadas/_components/EditarNoticiaForm.tsx` (clase en su Aviso de error), `app/studio/(app)/marketing/noticias-web/_components/NoticiasActions.css` (tinta local), esta spec y `.agents/handoffs/0688-noticias-controles-editoriales.md`. Conserva rol de alerta, mensaje, edición, foco y reintento. Sin cambios a Aviso compartido, ScorePill ni StepIndicator.

Corrección de revisión desde `fcc5aa015`, task `task_2dfba3c0758e`: allowlist exacta `app/studio/(app)/marketing/noticias-web/_components/PublishModal.tsx`, esta spec y `.agents/handoffs/0688-noticias-controles-editoriales.md`. El consumidor debe devolver al ActionButton los errores retornados o rechazados y limpiar publishing en finally, sin alterar el componente compartido, confirmación, transporte, idempotencia ni éxito verdadero. Banco local de ambos fallos, reintento y cierre, sin acciones reales.
### Fase 6 · rastro de Clientes (task_068ea6851044)
Base b8304de95. Allowlist previa: ClientsClient.tsx y ClientDrawer.tsx en
app/studio/(app)/clientes/_components/; su __tests__/ClientsClient.test.tsx;
scripts/clientes-rastro-fixture.mjs y scripts/fixtures/clientes-rastro.tsx;
esta spec y .agents/handoffs/task_068ea6851044.md.
Consumir useRowHighlight canónico con markbox existente, sin cambiar el hook.
Conservar destinos split, filtros, orden y límite; ausente nunca señala otra fila.
Editar conserva onClose y solo emite rastro tras éxito sin error ni aviso.
Crear con warning queda abierto y devuelve error al split, sin éxito visual.
CMP-01 cumplimiento: reutilización; A11Y-01/MOT-01: foco sin robo, expiración,
volver y movimiento reducido bajo prueba focal. Datos, permisos y DB no aplican.
Verify general delegado por el encargo a otro hijo; sin push ni producción.

Ampliaci?n de regresiones: ClientsClient.contador.test.tsx y ClientsClient.adjuntos.test.tsx en el mismo directorio, solo adaptadores de navegaci?n del hook can?nico.

La adopción monta el hook en ClientsClient (padre), no condicionalmente en la
 tabla: cero resultados también deben limpiar el rastro. Aceptación local:
expiración con cero filas, sin resaltar ni buscar sustituto.

### Fase 6 · corrección creación confirmada con aviso (task_5f2f56ed627a)
Base d8f807b2f. Allowlist previa: app/studio/(app)/clientes/_components/ClientDrawer.tsx;
scripts/clientes-rastro-fixture.mjs; scripts/fixtures/clientes-rastro.tsx;
esta spec y .agents/handoffs/task_5f2f56ed627a.md.
No cambiar acciones servidor. ok+createdMarkbox+warning confirma alta: aviso
exacto, marca creada y salidas sin nuevo create. Error real/fieldErrors reintentan.
Conservar q/tier/pending/limite y demás query del listado. Separar DTO completo
para edición y proyección sin notes para listado, sin casts. Pruebas focales,
sin verify general; revisión independiente antes del cierre.
Ampliación focal de regresión: app/studio/(app)/clientes/_components/ClientDrawer.confirm-delete.test.tsx,
solo adaptador useSearchParams requerido por conservación de filtros; no cambia borrado.
### Fase 3 · Proveedores (task_0bab95bcfd76)

Allowlist previa exacta; base c69217d38, sin cambios compartidos:

- `app/studio/(app)/proveedores/_components/OrderSignalDrawer.tsx`
- `app/studio/(app)/proveedores/_components/PackingListDrawer.tsx`
- `app/studio/(app)/proveedores/_components/ProviderLinkDrawer.tsx`
- `app/studio/(app)/proveedores/_components/ScorecardTab.tsx`
- `app/studio/(app)/proveedores/_components/ServiceRequestDrawer.tsx`
- `app/studio/(app)/proveedores/_components/SupplierClaimDrawer.tsx`
- `app/studio/(app)/proveedores/_components/SupplierDrawer.tsx`
- `app/studio/(app)/proveedores/_components/PanelesProveedor.module.css`
- `scripts/proveedores-paneles-fixture.mjs`
- `scripts/fixtures/proveedores-paneles.tsx`
- `.agents/handoffs/task_0bab95bcfd76.md`

Tamaños iniciales: 520/560 a sm, 600 a md, 720 a lg. Paneles de escritura conservan submit, confirmación y estados. Lectura sin guardado artificial; Scorecard conserva acceso a captura en pie contextual. Packing List requiere acceso a siete columnas y totales en móvil. Banco focal local ficticio en serie; verify global reservado al conjunto.

### Revisión P2 · task_49043aaf80f5
Se mantiene la allowlist de Proveedores; PackingListDrawer recibe roles table/row/columnheader/cell/rowheader para relacionar cabeceras con datos sin cambiar layout ni cálculos. Fixtures completas mediante satisfies, totales independientes para dos filas y vacío, gesto táctil CDP real, TS focal y hashes sobre SHA exacto. Evidencia anterior conservada; nueva evidencia en task_49043aaf80f5. Sin verify global.
### Fase 10 · foco del cajón móvil (task_e740d24c05a5)

Corte asignado por el Director sobre 62787ff61: PortalShell, PortalSidebar,
PortalTopbar y sus pruebas; scripts/portal-foco-regression.cjs; esta spec y
.agents/handoffs/task_e740d24c05a5.md. Sin medidas nuevas del Portal, rutas,
permisos, servicios o autenticación. A11Y-01: ocultación responsiva del cajón
cerrado también para teclado y árbol accesible; foco inicial, ciclo Tab/Shift+Tab,
retorno al disparador real al cancelar, cierre derivado de ruta y foco en main.
Los enlaces conservan su evento nativo; Ctrl/Meta/Shift/Alt no cierran el contexto.
CMP-01: componentes existentes, sin nueva primitiva. VIS: medidas no aplican.
La regresión con CSS productivo usa navegación y acciones adaptadas, no acredita
el router Next real ni una sesión de lector humano. Verify/build general reservado
al Director; no ejecutado en este corte.

Allowlist exacta del corte:
- `app/portal/_components/PortalShell.tsx`
- `app/portal/_components/PortalSidebar.tsx`
- `app/portal/_components/PortalTopbar.tsx`
- `app/portal/_components/PortalShell.test.tsx`
- `scripts/portal-foco-fixture.cjs`
- `scripts/portal-foco-regression.cjs`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_e740d24c05a5.md`
### Regresión de privacidad Tracking · task_e893cc9857e0

Base 62787ff61. Alcance de pruebas: actualizar el doble rbac-guard del contrato
SDD-0531 con moduleEditGate efectivo, sin alterar privacidad ni runtime. Las
lecturas semánticas de Cliente/Shipping Mark sustituyen aserciones de inputs
disabled; se mantienen las aserciones por clave y valor de props serializables,
HTML completo sin nombre/ubicación para China y acceso Venezuela. Un mutante
temporal que entregue el nombre debe producir rojo; no se conserva en producto.

Allowlist: `app/studio/(app)/tracking/__tests__/ocultar-nombres-cn.test.tsx`,
esta spec y `.agents/handoffs/task_e893cc9857e0.md`. Pruebas focales seriales con
datos ficticios, sin servicios, nuevas capacidades, mutaciones, instalación ni
verify general. El estado global de las specs no cambia.
### Fase 8 · destino y GPS de Cambiar destino (task_fa10ebfc4ae0)

Entrega separada sobre d4988a207. Allowlist previa: `app/studio/(app)/tracking/[id]/_components/ChangeDestinationModal.tsx` (solo clases y placeholders de cd-new-dest y cd-gps), `scripts/tracking-acciones-ejemplos-fixture.mjs` (opción focal), `scripts/tracking-destino-ejemplos-check.mjs`, esta spec y `.agents/handoffs/task_fa10ebfc4ae0.md`. GPS reutiliza «Coordenadas o enlace de Maps» del panel hermano; destino usa una ciudad explícita y breve. No cambia etiquetas, formatos admitidos, tasas, valores iniciales, acciones ni permisos. Medir ancho útil real del placeholder, no solo el rectángulo del campo; huellas y contraste en recibo local, sin efectos externos ni push.

### Fase 8 · acciones de Tracking (task_eff371cc29e5)

Allowlist previa: los cinco archivos en `app/studio/(app)/tracking/[id]/_components/`: `CargaDelEmbarque.tsx`, `ChangeDestinationModal.tsx`, `FooterActions.tsx`, `ReassignClientPanel.tsx`, `StateActionsPanel.tsx`; esta spec; `.agents/handoffs/task_eff371cc29e5.md`; `scripts/tracking-acciones-ejemplos-fixture.mjs` y `scripts/fixtures/tracking-acciones-ejemplos.tsx`.

Solo seis placeholders explícitos del inventario 62787ff61: aplicar `.ejemplo` de ShipmentExamples.module.css y abreviar los ejemplos de motivos. Reasignación usa «Ej.: ajuste de asignación» para no afirmar una confirmación del dueño de DTD-0000. Se conservan etiquetas, ayudas persistentes, campos, validaciones, payload y gates. Sin servicios reales, verify general, push ni PR. Validación focal con fixtures reales y adaptadores en memoria; esta muestra no cierra la fase global.


### QA de composición posterior · task_12c382a96843
Allowlist instrumental propia: scripts/qa-rebrand-procedencia.mjs, scripts/portal-foco-fixture.mjs y scripts/portal-foco-regression.mjs (sustituyen solo sus dos ejecutables .cjs), handoffs propios task_12c382a96843*.md. Sin producto ni reglas ESLint nuevas. Se conserva la sección y recibo original del corte Portal; los nombres previos son históricos. Conversión nativa de imports; carga CJS externa mediante createRequire existente. Inventario se amplía a cabezas aprobadas, tilde histórica corregida en comentario. Las otras tres MJS del corte 03bef1b25 se conservan idénticas por Git.
### Fase 3 · Embarques (task_f187249e914a)
Base 62787ff61. Allowlist exacta:
- `app/studio/(app)/embarques/_components/ShipmentDetailDrawer.tsx`
- `app/studio/(app)/embarques/_components/AsistenteBorrado.tsx`
- `scripts/fixtures/embarques-paneles.tsx`
- `scripts/embarques-paneles-fixture.mjs`
- Esta spec y `.agents/handoffs/task_f187249e914a.md`.
Sin cambios de negocio, servidores, payloads ni permisos. Verify general en el conjunto; sin publicación. El asistente conserva acciones por paso junto a su consecuencia, sin trasladarlas a una primaria global. Pie de salida sin formulario; la ficha de lectura usa DrawerFooter con enlace de navegación real.
Medición: ambos pasan de 560 a `sm` 520; la composición de lectura y los pasos caben sin desbordamiento a 1400/390/320. Se conserva el límite móvil de DrawerShell (96vw). Detalle usa DrawerFooter con navegación real a Tracking y Cerrar; asistente conserva pie de salida sin formulario y acciones por paso junto al riesgo. No hay pie Siguiente/Anterior ni ejecución global del plan. Clasificación: cumplimiento BTN-01/A11Y-01 en el alcance medido; no aplica submit de formulario; composición de salida documentada, sin promoción CMP. Verify general y aceptación integrada siguen pendientes del conjunto.
- Evidencia durable de este corte (allowlist): `docs/specs/0688-rebrand-simetria-pantallas/assets/embarques-paneles-evidencia.json`.
### Grupo operativo: reflujo de Reportes (task_a8b832bb76b1)

Base aprobada de cifras `0582d9fec`; rama hija independiente. Corregir ancestros que ensanchan el documento a 320/390, preservando texto, cifras, columnas, teclado y escritorio. El scroll interno de tablas completas es intencional y debe ser enfocable, sin ocultar overflow global. Sin consultas, FX ni cambios de formato.

Allowlist exacta previa al producto:
- `app/studio/(app)/reportes/_components/ReportesClient.tsx`
- `app/studio/(app)/reportes/_components/ReportesClient.reflow.test.tsx`
- `app/studio/(app)/reportes/_components/ReportesClient.css`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_a8b832bb76b1.md`

Banco focal serial y evidencia antes/después por vista a 320/390/1440. Sin push ni verify global. No cierra la spec general.
### Fase 3 · Recepción y tarifa CN (task_4d5df4625941)
Base 2d7a2bdf32d83ef9ed0fd75d80501ae4d3371ca1. Allowlist mínima: `app/studio/(app)/cn/_components/NewReceiptDrawer.tsx`, `RateSnapshotDrawer.tsx`, `NewReceiptDrawer.test.tsx` y `cn-paneles.css` en la misma carpeta; `scripts/cn-paneles-fixture.mjs`, `scripts/fixtures/cn-paneles.tsx`, `scripts/fixtures/cn-tarifa-datos.ts`, esta spec, `assets/cn-paneles-evidencia.json` y `.agents/handoffs/task_4d5df4625941.md`. Sin WarehouseKpis ni acciones, permisos, servidores o datos reales. Formularios y split conservan su contrato de envío; sin push ni cierre general.

Allowlist exacta completa de CN:
- `app/studio/(app)/cn/_components/NewReceiptDrawer.tsx`
- `app/studio/(app)/cn/_components/RateSnapshotDrawer.tsx`
- `app/studio/(app)/cn/_components/NewReceiptDrawer.test.tsx`
- `app/studio/(app)/cn/_components/cn-paneles.css`
- `scripts/cn-paneles-fixture.mjs`
- `scripts/fixtures/cn-paneles.tsx`
- `scripts/fixtures/cn-tarifa-datos.ts`
- `docs/specs/0688-rebrand-simetria-pantallas/assets/cn-paneles-evidencia.json`
- `docs/specs/0688-rebrand-simetria-pantallas/assets/cn-recepcion-antes-320.png`
- `docs/specs/0688-rebrand-simetria-pantallas/assets/cn-recepcion-despues-320.png`
- `docs/specs/0688-rebrand-simetria-pantallas/assets/cn-recepcion-zoom-200.png`
- Esta spec y `.agents/handoffs/task_4d5df4625941.md`.

Medición CN: Recepción `md` 640 conserva cuatro campos de totales y tres de ítem en escritorio, sin desbordar; Tarifa `sm` 520 conserva propuesta/manual e historial sin ampliar innecesariamente. Reflujo local de Recepción para contenido estrecho: columnas apiladas y etiqueta larga de caja huérfana visible. El pie compartido conserva el split y sus tres acciones; no agrega formulario ni submit ficticio. Tarifa conserva su formId y DrawerFooter. Antes/después móvil 320/390, escritorio 1400, texto chino/español y largo, agregación hasta diez filas, error/éxito en memoria y zoom nativo 200 con viewport efectivo 323; evidencia en JSON. El cierre habilitado de Recepción durante transición existe ya en base: se registra fuera del alcance, no se modifica loading ni se presenta como bloqueo comprobado. Este corte no cierra la fase general.


### Fase 8 · Ficha compartida propuesta: Datos y Plan de Tracking

Encargo `task_f9c1653d14c9`, base hija exacta `76e1566cd`; no modifica entregas anteriores. Inventario: tres `dl` distintos en ShipmentDataPanel (identidad, medidas, datos) y uno en ShipmentPlanPanel (plan). Búsqueda por propósito y nombre en UI y catálogo: sin Ficha ni DescriptionList equivalente; los ocho registros existentes tienen otros propósitos. CMP-01 v1.1 permite pieza `proposed` en uno o dos consumidores; no se promueve aquí.

**Contrato mínimo:** `Ficha({ nombre, pares })`; nombre es el nombre accesible de `dl`; cada par tiene `etiqueta` y `valor` string, con `multilinea` y `monoespaciado` opcionales. Renderiza `dl/div/dt/dd`, `studio-label` y `t-dato`, con el mismo CSS de lectura aprobado (grid de dos columnas minmax(0,1fr), separación/margen --s-4, overflow-wrap:anywhere y user-select:text). No introduce color, tamaños, contornos, estado, roles ARIA artificiales ni controles. No recibe registro Shipment ni ReactNode/HTML: consumidor filtra privacidad y permisos antes de construir pares, conserva texto literal y decide vacío, unidad, precisión y timezone. No se mueve formato al componente.

**Allowlist exacta:**

- `app/studio/_components/ui/Ficha.tsx`
- `app/studio/_components/ui/Ficha.module.css`
- `app/studio/_components/ui/Ficha.test.tsx`
- `app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx`
- `app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel.tsx`
- `app/studio/(app)/tracking/[id]/_components/ShipmentExamples.module.css` (solo retirar lecturas sin consumidor)
- `app/studio/(app)/tracking/[id]/__tests__/ficha-consumidores.test.tsx`
- `docs/governance/components/ficha.json`
- `docs/governance/generated/component-registry.json` (derivado del catálogo)
- `.agents/plugins/plugins/erp-studio-governance/references/policy-registry.json` (derivado)
- `scripts/__tests__/component-registry.test.ts` (alta explícita: nueve piezas)
- `.agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs` (nueve piezas)
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_f9c1653d14c9.md`

Coordenadas, CargaDelEmbarque, acciones, consultas, formularios editables, permisos, marca y estilos globales quedan fuera del cambio. La nueva pieza copia exactamente las reglas de lectura; por revisión del coordinador se retiran solo las reglas .lecturas obsoletas de ShipmentExamples.module.css, conservando ::placeholder. Se comprobó el piloto-formularios y los arneses tracking-destino-ejemplos-check y tracking-acciones-ejemplos-fixture: usan ejemplos, sin consumidores de lecturas.

**Aceptación y pruebas:** componentes reales con fixtures ficticios; privacidad (no pasar nombre restringido), contenedor y permiso de corrección, cero/ausencia, lectura sin controles ni FormData, edición posterior con payload, Shipping Mark literal y saltos de línea, plan formateado en timezone original. Controles negativos sobre DOM real eliminan nombre de lista o etiqueta y deben romper el mismo contrato que pasa antes de la mutación. No se sustituye Ficha por un doble. Catálogo registra los dos consumidores con evidencia focal DOM/payload; `screenReader:verified` se limita al contrato DOM automatizado y no equivale a prueba manual con lector. Evidencia visual y revisión independiente exigidas antes de canonical.

**Gobernanza:** cumplimiento de SDD-0603 regla 3, VIS-02 (roles existentes) y CMP-01 (propuesta acotada); A11Y-01 semántica cubierta por pruebas y reflujo/contraste/densidad conservados por CSS y tokens idénticos, sin atribuir verificación visual nueva. Acciones, permisos nuevos y migraciones no aplican. Riesgo R1 de extracción local; promoción, mobile/dark/zoom y lector manual pendientes. Instalación congelada autorizada por coordinador; corrida focal espera relevo tras Cobranzas y Carga de Tracking, sin verify general ni servicios.


**Resultado del turno focal:** primera corrida, 49/50 (se detectó expectativa nueva de fecha ISO sin milisegundos; producto conserva `.000Z`). Corregida solo la expectativa al ISO canónico del mismo instante; consumidores y registro de plugin 14/14 en segunda corrida. Seis suites restantes ya pasaron (43 pruebas); total 57 casos únicos con evidencia final favorable. Ambos controles negativos pasaron tras hacer fallar el contrato sobre DOM sin nombre o sin etiqueta. ESLint focal exit 0; docs/governance/components y registro derivado válidos. Sin navegador ni servidor: evidencia visual, contraste medido y lector manual NO EJECUTADOS. Sigue proposed; no se cierra fase global ni promoción CMP.
### Corrección separada · Recepción durante registro (task_f77d62cee865)
Base a5e4765b7, sin cambios de tamaños. Allowlist: `app/studio/(app)/cn/_components/NewReceiptDrawer.tsx`, prueba focal real del mismo consumidor, `scripts/cn-recepcion-cierre-fixture.mjs`, esta spec, evidencia propia del cierre y `.agents/handoffs/task_f77d62cee865.md`. Reproducción con SplitActionButton y LocaleProvider reales, promesas en memoria; antes de corregir se acredita pérdida efectiva por las cuatro vías de salida, no solo controles habilitados. Corrección limitada a estado/guardas del consumidor; sin mutación, permisos ni compartidos.
Allowlist exacta del seguimiento de cierre:
- `app/studio/(app)/cn/_components/NewReceiptDrawer.tsx`
- `app/studio/(app)/cn/_components/NewReceiptDrawer.cierre.test.tsx`
- `scripts/cn-recepcion-cierre-fixture.mjs`
- `docs/specs/0688-rebrand-simetria-pantallas/assets/cn-recepcion-cierre-evidencia.json`
- `docs/specs/0688-rebrand-simetria-pantallas/assets/cn-recepcion-cierre-pendiente-zh.png`
- `docs/specs/0688-rebrand-simetria-pantallas/assets/cn-recepcion-cierre-error-zh.png`
- Esta spec y `.agents/handoffs/task_f77d62cee865.md`.
Reproducción: 24 casos de base (dos locales × tres modos × cuatro salidas) desmontan el formulario durante la promesa, con una llamada. Candidata: 18 combinaciones de idioma/modo/resultado bloquean las cuatro salidas; error y rechazo conservan borrador y habilitan reintento, éxito conserva destinos/reset y foco. Guarda inmediata del consumidor y commit síncrono de pending antes de esperar la acción, porque el split inicia una transición. Sin modificar componentes compartidos, mutación o permisos. Corrige el pendiente heredado del corte de tamaños; no lo mezcla con sus anchos ni cierra la SDD general.

### Fase 5 · TBL-01 en catálogo Clientes (task_b60ff1b67b92)
Base dde7ed6a7, hijo rebrand-0688-tabla-clientes. Allowlist previa:
- app/studio/(app)/clientes/_components/ClientsClient.tsx
- app/studio/(app)/clientes/_components/clientes-tabla.css
- app/studio/(app)/clientes/_components/__tests__/ClientsClient.test.tsx
- scripts/fixtures/clientes-tabla.tsx
- scripts/clientes-tabla-fixture.mjs
- esta spec y .agents/handoffs/task_b60ff1b67b92.md.
Inventariar entrada completa, estilos responsivos, permiso efectivo de DTD-0000,
última columna con/sin Adjuntos, teclado, scroll, escritorio/320/390 y zoom 200%.
Medir baseline antes del producto; browser intensivo espera turno del Director.
TableFrame existente es reutilización CMP-01; no editar compartidos. TBL-01 exige
lectura semántica y columnas esenciales alcanzables. Orden servidor existente
created_at descendente: comunicar dirección, sin ordenar página parcial.
Sin cambios de consultas, permisos, alta, aviso, rastro ni datos de negocio.

### Fase 5 · limitar servidor del arnés Clientes (task_f0eba2344a7b)
Base 7a554ce9f, hijo rebrand-0688-fixture-allowlist. Allowlist previa:
scripts/clientes-tabla-fixture.mjs, esta spec y .agents/handoffs/task_f0eba2344a7b.md.
Sin cambios de producto. Servir únicamente bundle, tres CSS, dos fuentes y rutas
sintéticas exactas del fixture, loopback y 404 por defecto. Prueba HTTP focal sin
navegador: recursos cargan y recurso ficticio inocuo no permitido devuelve 404.
No leer archivos privados ni ensayar rutas de ataque.


### Fase 8 · evidencia comparativa local de Ficha propuesta

Encargo task_141fa7fa949d, hijo aislado desde d439b0c3b. La revisión aprobó la extracción como propuesta; no autoriza promoción ni publicación. Antes toma de git 76e1566cd los dos paneles y CSS sin Ficha; después importa los componentes actuales. Siete registros ficticios cubren lectura completa/larga, privacidad, cero/China, ausentes, contenedor con/sin corrección y edición fuera. Registro completo `satisfies Shipment`, compartido con la prueba real consumidora; sin `as unknown as Shipment` en ese fixture.

Allowlist exacta:

- `scripts/fixtures/ficha-registros.ts`
- `scripts/fixtures/ficha-comparacion.tsx`
- `scripts/fixtures/ficha-comparacion.css`
- `scripts/ficha-comparacion-build.mjs`
- `scripts/ficha-comparacion-check.mjs`
- `scripts/ficha-focal.mjs`
- `app/studio/(app)/tracking/[id]/__tests__/ficha-consumidores.test.tsx` (solo importar fixture completo tipado)
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_141fa7fa949d.md`
- `docs/design/rebrand-erp/ficha-comparacion/README.md` (índice y límites de la muestra local)

Artefactos generados locales bajo `.harness/progress/task_141fa7fa949d/`: muestra HTML autocontenida navegable con fuentes Nunito Sans/Sora/JetBrains Mono locales, manifiesto SHA256, inventario de listas/pares/FormData por escenario, mediciones y PNG. No se versionan bundles ni datos reales. El marco de prueba aísla IDs/formularios con iframes srcdoc y sustituye solo acciones/modal; no simula la presentación de Datos/Plan ni Ficha. CLI: `node scripts/ficha-comparacion-build.mjs`; `node scripts/ficha-focal.mjs`; navegador intensivo espera turno, con `node scripts/ficha-comparacion-check.mjs`.

Zoom nativo: reutiliza método documentado por el arnés local del Director en task_ba3f2a392edf, Chromium headless y extensión/perfil temporales propios, tabs.setZoom/getZoom=2; se distingue de ampliación CSS del selector de muestra. No se inicia lector global de Sam: semántica DOM no es lector manual. Para no tocar el portapapeles global, Ctrl+C se intercepta con preventDefault y se verifica selección/recibo en memoria; Ctrl+V usa adaptador local. Esa evidencia no certifica portapapeles del sistema.

Producto, catálogo y estado proposed permanecen intactos; promoción espera veredicto y aceptación. Matriz prevista: 320/390/1280, claro/oscuro, Normal/Compacta/Súper compacta y zoom 100/200 nativo. Contraste calculado sobre términos/valores reales y fondo efectivo, CSS/fuentes y geometría por lado; diferencias/herencias se documentan sin inventar cumplimiento visual. Sin shell autenticado ni acciones/servicios reales.


Resultado: suite focal 57/57 con exit nativo 0; tipos del fixture sin diagnósticos. Banco de 378 combinaciones antes/después: inventario, payload, controles y geometría iguales, contraste mínimo 6,0279:1. Las 126 combinaciones a zoom nativo 200% con paneles efectivos 320/390/632 CSS px no presentan desborde; el estrés a ventanas físicas 320/390 con paneles efectivos 128/163 deja 60 combinaciones con desborde heredado igual en ambos lados, sin corrección de producto. Teclado/selección y copia interceptada en memoria verificados; lector manual y clipboard global no ejecutados. HTML normal autocontenido en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_141fa7fa949d/index.html`; capturas 100% revisadas, PNG fullPage nativos 200% recortados y excluidos como prueba visual completa. Proposed se conserva hasta veredicto y aceptación.
### Fase 3 · Dashboard/CRM · task_69c24ec3e400
Base composición c9067214c, hijo rebrand-0688-dashboard-crm. Allowlist previa:
- app/studio/(app)/dashboard/_components/DashboardEditorDrawer.tsx
- app/studio/(app)/crm/_components/LeadDrawer.tsx
- app/studio/(app)/crm/_components/ConvertLeadDrawer.tsx
- app/studio/(app)/crm/_components/TarjetaFichaDrawer.tsx
- app/studio/(app)/crm/_components/PanelesFase3.module.css
- app/studio/(app)/crm/_components/paneles-fase3.test.tsx
- scripts/fixtures/dashboard-crm-paneles.tsx
- scripts/dashboard-crm-paneles-fixture.mjs
- Esta spec y .agents/handoffs/task_69c24ec3e400.md.
Clasificación previa: Dashboard sm 520, autosave/Listo y restauración contextual,
sin formulario de envío; conserva pie propio. Lead sm (560→520), formulario único
según verbo con DrawerFooter HTML. Convert sm (560→520), selección contextual y
ActionButton propio; no formulario HTML. Tarjeta md (600→640), ficha compuesta
con acciones locales (dueño, tarea, nota), sin pie de guardado global artificial.
Los sm que se achican deben medirse; si no caben suben a md. No cambian shell,
hook, CSS global, permisos ni servicios. Retorno de foco debe conservar contrato
canónico (retirar autoFocus redundante solo en Convert si evidencia lo confirma).

Validacion Dashboard/CRM: baseline confirma Convert pierde foco y no bloquea
Escape/Cancelar mientras ActionButton espera. Correccion local en Convert: retirar
autoFocus y flushSync del inicio de converting para sacar el bloqueo de la transicion;
no cambia ActionButton ni shell. Matriz estrecha CSS 700x450 equivale al espacio de
1400x900 al 200% de zoom; no se afirma cambio de zoom nativo del navegador.
### Fase 5: CRM y Almacen China (task_073f37a3e6da)

Base c9067214c. Allowlist previa exacta:
- `app/studio/(app)/crm/_components/CrmPestanas.tsx`
- `app/studio/(app)/cn/_components/EncabezadoCn.tsx`
- `scripts/fixtures/crm-cn-encabezados.tsx`
- `scripts/crm-cn-encabezados-fixture.mjs`
- `scripts/crm-cn-encabezados-tipos.mjs`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_073f37a3e6da.md`

EncabezadoPagina admite ReactNode en titulo/subtitulo/acciones: conserva bajada,
extra y sufijo chino sin extender API compartida ni modificar sus consumidores.
KommoClient real y BandejaClient real se incluyen en fixture; Bandeja no consume
CrmCabecera desde SDD-0680 y queda como control intacto, sin migracion adicional.
CN conserva HeaderActions/LangToggle, callbacks, URL y sufijo con fuente/color.
CMP-01/VIS-01/VIS-02/A11Y-01: reutilizacion proposed asignada, sin promocion;
medir ambos idiomas, conAcciones true/false, temas, densidades y 320/390/1280.
Preparacion/tipos ahora; navegador requiere turno coordinado despues de Tracking.
Sin datos reales, mutaciones, permisos, servicios ni publicacion.

### Fase 3 · rechazo de conversión CRM · task_4c42e3e36205

Hijo propio desde `305a59c08`. Allowlist fijada antes de editar producto:
- `app/studio/(app)/crm/_components/ConvertLeadDrawer.tsx`
- `app/studio/(app)/crm/_components/ConvertLeadDrawer.test.tsx`
- Esta spec y `.agents/handoffs/task_4c42e3e36205.md`.

Reproducir rechazo de la acción y mostrar un mensaje comprensible sin exponer
detalles internos. Conservar contacto seleccionado, habilitar reintento y mantener
el bloqueo pendiente, un único envío por doble clic, éxito único y foco al cancelar.
Solo el consumidor cambia; no se modifica ActionButton ni servicios reales.
Pruebas focales seriales con dobles locales; sin navegador intensivo ni build.
### Fase 8 · Campo propuesto en TMS (Truck, Driver y Route)

Encargo task_9cebe30a55d5; hijo aislado desde 9d4a48a8c. Ficha de 617a6bd54 y su estado proposed quedan intactos. Inventario: FieldText/FieldSelect/FieldError están en TruckDrawer y son usados por Truck, Driver y Route. Campo compartido no existe en el catálogo de esta base. Field locales de Academia/Club y PortalFormField pertenecen a otras superficies y no cubren ayuda/error/control visible; DateField resuelve fechas y NumericInput números, no son reemplazados.

Campo entra proposed CMP-01, con dos módulos consumidores directos (helpers de TruckDrawer y selección de RouteDrawer) y Driver indirecto por los helpers existentes. API mínima: id/etiqueta, obligatorio boolean por defecto false, ayuda/error string opcionales y children(control) que entrega id, required, aria-invalid y aria-describedby. No clona elementos, no añade names/values, no valida ni administra foco. CampoError conserva el estilo anterior de FieldError, reexportado con su nombre previo. El consumidor pasa las props al control visible; NumericInput ya cumple y añade su preview al describedby. No se modifica NumericInput, parser, hooks globales ni DrawerShell.

Reglas reales verificadas en validateTruckInput/validateDriverInput/validateRouteInput: patente y nombre del chofer obligatorios; demás fields helper opcionales; embarque y al menos dos paradas obligatorios en Route. Campo comunica * o (opcional) con label asociado, required en el control cuando corresponde y ayuda/error enlazados. Embarque mantiene select visible sin name y hidden shipment_id canónico; ayuda de precompletado conserva su ubicación/copy/estilo y se vincula por ID. Paradas mantienen composición/stops_json, reciben nombre accesible/IDs y vínculo al error grupal para foco. No se altera orden de campos, validación de negocio, opciones, serialización, selección ni marcas.

Prueba detectó reset nativo tras retorno de acción que vaciaba select pese a estado controlado. Se reutiliza submitKeepingDraft en onSubmit de los tres formularios: borrador se conserva y state.ok sigue cerrando el drawer al éxito; no se cambia validación ni acción. Logs rojos y reparación quedan en handoff. No se introducen validadores locales ni ciclo de revalidación nuevo: Campo refleja el error que recibe y lo retira al desaparecer la prop. La adopción de FRM-01 se limita a asociación, obligatoriedad, ayuda/error y conservación; el ciclo completo de corrección y aceptación visual no se presume cumplido.

Allowlist exacta:

- `app/studio/_components/ui/Campo.tsx`
- `app/studio/(app)/tms/_components/TruckDrawer.tsx`
- `app/studio/(app)/tms/_components/DriverDrawer.tsx`
- `app/studio/(app)/tms/_components/RouteDrawer.tsx`
- `app/studio/(app)/tms/_components/__tests__/TruckDrawer.campos.test.tsx`
- `app/studio/(app)/tms/_components/__tests__/Campo.tms.test.tsx`
- `docs/governance/components/campo.json`
- `docs/governance/generated/component-registry.json`
- `.agents/plugins/plugins/erp-studio-governance/references/policy-registry.json`
- `scripts/__tests__/component-registry.test.ts`
- `.agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_9cebe30a55d5.md`

Aceptación focal con acciones en memoria y registros sintéticos: texto, número punto/coma, textarea y select; props en visible, preview NumericInput preservado, error/ayuda asociados; rechazo de agrupación vigente; nombres/FormData, selección y borrador conservados al retornar error en los tres drawers; foco al primer error con helper global real, cierre por state.ok. Visual, contraste medido, zoom, lector real y cierre canónico quedan fuera de pruebas ligeras y esperan turno después del build reservado; sin promoción canónica ni publicación.


Resultado focal Campo: 51/51 en cinco suites, exit nativo 0, incluido retorno de error sin perder selección/borrador y control de éxito; ESLint focal exit 0, tipos de Campo sin diagnósticos y registros de catálogo válidos (10 piezas). Logs iniciales rojos por valor de opción sintética incorrecto y por reset de select se conservan. Sin navegador, build, typecheck global ni verify: visual espera turno después del build reservado. Campo y Ficha siguen proposed.


Control final: se reutiliza el helper existente submitKeepingDraft en los tres onSubmit, conservando action; no queda un onReset local ni se modifica el helper global. Después del ajuste, los ocho casos de Campo.tms y ESLint de los tres drawers pasan con exit nativo 0; las otras cuatro suites ya aprobadas permanecen sin cambios. Total 51 casos únicos favorables, con corridas separadas explícitas en handoff.


### Fase 8 · revisión de obligatoriedad del grupo de paradas

Encargo task_dc24b37f82fc sobre 372b34c8b (CHANGES REQUESTED). Se retira aria-required por índice de los inputs: validateRouteInput solo exige dos valores no vacíos después de trim/filter, sin imponer posiciones. El constructor se anuncia como grupo «Paradas de la ruta», asociado a «Completa al menos dos paradas. Las posiciones vacías no se incluyen en la ruta.»; cada input conserva nombre accesible, ayuda y vínculo al error para foco. Ningún input declara posición obligatoria; no se cambia required, canSubmit, stops_json, estado de borrador, validador ni acciones.

Allowlist de esta revisión:

- `app/studio/(app)/tms/_components/RouteDrawer.tsx`
- `app/studio/(app)/tms/_components/__tests__/Campo.tms.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_dc24b37f82fc.md`

Pruebas adicionales: 2 y 3 posiciones, todas llenas, vacío intermedio/primero/último, una sola no vacía y espacios. Contrastan Guardar con validateRouteInput real, descripción del grupo y controles, borrador literal y stops_json canónico. Todas las nuevas instancias usan acciones en memoria y comprueban que no se invocan; sin escrituras. Se conserva proposed y se devuelve a revisión, sin promoción ni publicación. La suite focal se ejecuta después del commit final y su recibo conserva SHA nativo, exit y log para no confundir otra revisión con esta evidencia.
### Fase 7 · tabla agrupada de Embarques (task_e11638f14044)
Base 9d4a48a8c, hijo rebrand-0688-grupos-embarques. Allowlist previa:
- app/studio/(app)/embarques/_components/EmbarquesClient.tsx
- app/studio/(app)/embarques/_components/embarques-grupos.css
- app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.abrir.test.tsx
- app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.grupos-semantica.test.tsx
- scripts/fixtures/embarques-grupos.tsx
- scripts/embarques-grupos-fixture.mjs
- esta spec y .agents/handoffs/task_e11638f14044.md.
Inventario antes de producto y baseline antes de elegir solución. TBL-01/A11Y-01:
asociación de encabezados/celdas, grupo expandido/contraído, selección fila/grupo,
primer/último dato y acciones alcanzables con teclado/scroll en móvil.
Conservar agrupación y prioridades reales, sin fingir orden universal por columna.
Conservar Adjuntos, facturación de contenedor, enlaces, bloqueos y filtros. No
modificar consultas, permisos, acciones ni compartidos. TableFrame si resuelve el
problema observado; sin promover componente. Browser intensivo espera Director.

F7 · ampliación de allowlist por regresiones observadas: los archivos
EmbarquesClient.adjuntos.test.tsx, EmbarquesClient.contenedores.test.tsx y
EmbarquesClient.facturar.test.tsx del mismo __tests__. Solo adaptar selectores
para filas nativas y distinguir tablas/regiones de grupo de las del contenedor;
conservar expectativas de datos, filtros y enlaces de factura. La prueba nueva
se monta con ToastProvider; no cambia proveedor ni producto.

F7 · recibo final 2026-11-25: 67 pruebas focales, lint y matriz de 18 escenarios
aprobados; TS semántico focal con TypeScript 6.0.3 y declaraciones/dependencias
reales: 765 archivos, cero diagnósticos y exit 0 sobre df6b2f93b. Producto y
fixture no cambian después de la medición; no cierra aceptación global ni release.
### Fase 3 · Nómina (task_068acc7963b9)
Base d31753859. Denominador asignado: 18 instancias DrawerShell en 16 consumidores de app/studio/(app)/nomina/_components; EnviarComunicacionDrawer y RevisarSolicitudDrawer tienen dos instancias cada uno. Allowlist exacta en .agents/handoffs/task_068acc7963b9.md: esos dieciséis consumidores, banco scripts/nomina-paneles-fixture.mjs, fixtures scripts/fixtures/nomina-paneles.tsx y nomina-paneles-datos.ts, prueba y evidencia propias, esta spec y handoff. Sin acciones, permisos, avisos de borrador F11 ni componentes compartidos. Criterio de selección: propósito y medición; si contenido/pie no cabe se escala sm→md→lg, sin cuarto ancho. Amonestación conserva pie de navegación por pasos y submit HTML final. Estados sin formulario no reciben submit ficticio. Completado: 18/18 instancias (13 sm, 4 md, 1 lg), 108 observaciones por versión en 1400/390/320, 16 contratos diferidos y 86/86 casos. Recibo tipado AsistenciaEditar sustituye ese caso inicial, vinculado a SHA y blob. Producto 23f451a76 y recibo ec1d71460. Composición posterior con F11 8c26d5266 mediante merge 01c453399: 109/109 contratos solapados, sin navegador de la combinación ni verify general. Evidencia y límites en evidencia-nomina y handoffs propios; sin publicación.

### Adopción local de acciones por lote · Cola QR (task_9c61ded03132)

Contrato de §6, SDD-0033 y TBL-01: la selección solo contiene IDs de filas visibles pendientes de la cola activa. Cambiar prioridad, almacén o pestaña limpia explícitamente la selección; un refresh conserva únicamente las filas aún visibles y elegibles. Contador, casillas, marcar todas y payload del panel comparten ese conjunto por ID. El panel abierto actualiza sus IDs al perder una parte; sin filas se cierra y el foco vuelve a un control disponible. Limpiar devuelve foco a marcar todas o al filtro de almacén. No se agregan acciones ni cambian permisos, filtros de servidor o servicios.

Allowlist exacta:
- `app/studio/(app)/cola-qr/_components/QrQueueClient.tsx`
- `app/studio/(app)/cola-qr/_components/QrQueueTable.tsx`
- `app/studio/(app)/cola-qr/_components/__tests__/seleccion-lote.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md` (esta adenda)
- `.agents/handoffs/task_9c61ded03132.md`

Aceptación: tabla y panel reales con acciones sustituidas en memoria; A→B al cambiar filtro, cambios de pestaña/estado, marcar todas con conteos iguales e IDs diferentes, estado mixto y nombres accesibles, Limpiar y foco; panel abierto sin IDs obsoletos. Baseline externo fechado `qr-cambio-filtro-60d2.json` sustituía tabla y panel: es pista, no prueba de esta adopción. Se mide de nuevo con tabla real. Este corte no cierra la fase global ni adopta otras barras del Studio.

### Fase 16 · migas de detalle (task_058609d9a771)

Base fija 60d2a7a14925731f7df15b242b6d98fda4b8ceb1; hijo rebrand-0688-f16-migas.
Allowlist previa a producto:
- app/studio/_components/ui/Migas.tsx
- app/studio/_components/ui/Migas.module.css
- app/studio/_components/ui/Migas.test.tsx
- app/studio/_components/ui/Migas.consumidores.test.tsx
- app/studio/_components/__tests__/claridad-t5e-contract.test.ts
- app/studio/(app)/facturacion/[code]/page.tsx
- app/studio/(app)/cotizador/[code]/page.tsx
- app/studio/(app)/tracking/[id]/_components/ShipmentHeader.tsx
- app/studio/(app)/admin/agentes/[skillSlug]/page.tsx
- scripts/fixtures/migas.tsx
- scripts/migas-fixture.mjs
- docs/governance/components/migas.json
- docs/governance/generated/component-registry.json
- .agents/plugins/plugins/erp-studio-governance/references/policy-registry.json
- scripts/__tests__/component-registry.test.ts
- .agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs
- Esta spec y .agents/handoffs/task_058609d9a771.md.

Contrato propuesto CMP-01/A11Y-01: Migas recibe únicamente padre {etiqueta, href}
y actual string ya autorizado, no registros, IDs privados, nombres de cliente ni
permisos. nav «Ruta de navegación», ol/li y separador oculto; padre Link nativo,
actual sin enlace con aria-current=page. Sin historial, efectos de foco, copia ni
reconstrucción de query. Enlace subrayado, foco visible y texto sin elipsis que
refluye. No sustituye el título de página ni las acciones del detalle.

Adopción explícita del encargo en cuatro detalles, sin promoción canónica:
Facturación → /studio/facturacion + invoice.invoice_code; Cotizador →
/studio/cotizador + quote.quote_code; Tracking → /studio/tracking + shipment.code;
Agentes → /studio/admin/agentes?tab=catalog + skill.name. Gates/layouts y lecturas
existentes intactos. El tab catalog está resuelto por isTab y enlazado en el padre.
Los cuatro retornos actuales ya apuntan a esos padres; no hay returnTo que perder.
Tracking no transporta filtros al detalle: no inventarlos. No enlazar relaciones
(cliente, envío convertido, UUID) como padres nuevos. Inventario anterior:
task_759f8508f9e1, commit 8d32f0479; las demás superficies se deciden en handoff.

F17 coordinada por Director msg_c05db184a978: partirá del SHA F16 y conserva
sus spans/controles de código/copia; esta fase reemplaza solo bloques Volver.
Preparar fixture ficticio sin servicios/clipboard, medir nombres accesibles,
semántica, destinos exactos, teclado/foco nativos, Ctrl/clic modificado, entrada
directa, texto largo, móvil 320/390 y temas. Comparar composición real de los
consumidores y comprobar negativamente nombres restringidos. Pruebas seriales y
navegador esperan relevo de F15 ctx_a04a4acceadf; sin build/verify concurrente.
DOM no acredita apariencia, lector ni navegación Next autenticada. Estado proposed
hasta revisión de diseño, lector, móvil/oscuro y aceptación; no declarar F16 global
ni SDD completa, ni publicación.

Contrato de regresión SDD-0603 adaptado antes de editar su prueba: Facturación
sustituye su secundario Volver por el enlace padre de Migas con mínimo táctil 44px;
Reportes conserva el secundario existente. Mantener verificación del destino,
asociación de actual y control operable, sin eliminar cobertura de Reportes.


### F15 · errores y páginas no disponibles (task_0597051b548b)
Base 60d2a7a14. Allowlist previa del corte, con ampliaciones de routing decididas tras comparar Next:
- `app/studio/_components/EstadoNoDisponible.tsx` (pieza local sin registro ni props de error).
- `app/studio/not-found.tsx`, `app/studio/(app)/not-found.tsx`.
- `app/studio/(app)/[...rutaNoDisponible]/page.tsx` (solo notFound, conserva los guards del grupo).
- `app/studio/error.tsx` (padre que cubre fallos del layout (app); no cubre su propio layout Studio).
- `scripts/studio-errores-fixture.mjs`, `scripts/studio-errores-next-matriz.mjs`.
- `scripts/tests/studio-errores-contract.node.mjs`.
- `docs/specs/0688-rebrand-simetria-pantallas/f15-matriz.md`.
- `.agents/handoffs/task_0597051b548b.md` y esta spec.
No tocar loading ni @ficha (F12), límites públicos, error.tsx vigente del grupo, permisos ni consultas de negocio. Comparación sintética Next: sin límites, solo Studio, solo (app), ambos; la URL desconocida necesita catch-all. El catch-all exterior se descarta a favor del grupo autenticado; ninguno recibe parámetros de registro ni convierte excepciones en resultados normales. La selección de límite se contrasta con snapshot completo; Flight serializado no prueba qué se ve. Los slots conservan regreso por historial y filtros. El acceso directo usa Link a /studio sin necesitar historial, con prefetch desactivado. El índice real pasa por /studio/resumen y /studio/dashboard, con guards sin cambios. La evidencia y sus límites quedan en f15-matriz.md y handoff; no se declara completa la SDD acumulada ni se autoriza publicar.

### Revisión F15 · encabezados (task_24e4b1c445a4)
Hijo desde f0c662802. Allowlist previa: `app/studio/_components/EstadoNoDisponible.tsx`, `app/studio/error.tsx`, `scripts/tests/studio-errores-contract.node.mjs`, esta spec y `.agents/handoffs/task_24e4b1c445a4.md`. Se delegan título y subtítulo al EncabezadoPagina existente, sin ampliar API ni autorizar deuda. El ID actual se conserva en span dentro de titulo ReactNode, de modo que section/alert mantienen nombre accesible y referencia única. Se comprobarán AST y SSR de ambos estados y reexports auxiliares; rutas, callbacks, links, copy y foco quedan conservados. Gate integrado bff988492 se consulta en lectura; escenarios nuevos se coordinan con su autor, sin whitelist de h1 ni regeneración ciega. No navegador ni matriz Next ni Vitest sin cesión de QA color.

### Conciliación QA F15 · encabezados (task_13b3ed8d5596)
Hijo propio desde bff988492, con merge normal de F15 y su cierre documental eea2b6e2c. Ediciones limitadas al analizador/contratos Node, manifiesto/matriz/documentación y handoff: producto F15 y pieza canónica solo por merge. El catch-all puro con notFound importado de Next se clasifica como auxiliar sin UI mediante AST estricto, con positivos y negativos SSR/AST; homónimos y caminos hacia UI no quedan exentos. Se incorporan tres superficies adoptadas, conservando los 92 pendientes exactos de bff: las dos bajas pertenecían a f0c y no generan créditos. Evidencia por identidad/hash y límites en [encabezados-contrato.md](encabezados-contrato.md). Tanda Node serial tras QA color, sin navegador ni verify general; no cierra aceptación global ni publicación.

### Fase 7 · nombres accesibles tipados en prueba de grupos (task_729dd976f419)
Base 50cb322f76497291a8127ea0c0799c6e0e42be55, hijo independiente
rebrand-0688-grupos-tipos-prueba. Allowlist previa: la prueba
app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.grupos-semantica.test.tsx,
scripts/embarques-grupos-typecheck.mjs, esta spec y
.agents/handoffs/task_729dd976f419.md. Solo cuatro opciones exact:true no admitidas
por ByRoleOptions; conservar rol y nombre accesible completo con anclajes y control
negativo de sufijo. No modificar producto, tipos de biblioteca ni tsconfig.
El método focal debe incluir explícitamente prueba y componente y reportar todos
los diagnósticos del grafo. Durante verify solo preparación; tipos y Vitest esperan
relevo directo de ESLint ctx_836dde0b9541. Sin navegador, verify propio ni push.

Alcance adicional de task_729dd976f419, autorizado por msg_bb950d937a1f:
segundo commit QA separado, solo EmbarquesClient.cajas-monto.test.tsx y
EmbarquesClient.peso.test.tsx en el mismo __tests__. Consultas de tabla por rol
más nombre accesible completo Detalle por cliente, dentro de DDP 64/65; no por
orden ni primer resultado. Mantener valores, permisos, columnas y negaciones.
Baseline de ambas antes de editar, controles de coexistencia y de resumen
inexistente/mal nombrado; final de tres suites y tipos con tres raíces de prueba.
Método --resumen incluye esas tres raíces y verifica componente importado.

### Acciones por lote · CN: selección visible tras refresh (task_0a2b5d643c66)

Contrato local de §6 y TBL-01 sobre SDD-0016/0522: cada acción de la barra CN recibe únicamente IDs seleccionados que continúan visibles. Un refresh conserva el subconjunto válido; filas retiradas no vuelven seleccionadas. Se conserva la limpieza por key de URL al cambiar hub/filtros. Confirmaciones muestran cantidad y códigos efectivos; permisos de borrado/congelación, bloqueos y pending permanecen vigentes. Sin cambios de acciones servidor ni operaciones reales.

Allowlist exacta CN: `app/studio/(app)/cn/_components/AlmacenCnClient.tsx`, `app/studio/(app)/cn/_components/__tests__/AlmacenCnClient.seleccion.test.tsx`, esta spec (esta adenda), `.agents/handoffs/task_0a2b5d643c66-cn.md`.
Prueba con tabla y barra/ConfirmDialog reales, acciones en memoria, A→B, A+B→B, retorno de A, cambio de URL, confirmación abierta y permisos/pending. No cierra la fase global ni depende del cierre QR separado.
### Acciones por lote · Despacho: IDs y carga fraccionada vigentes (task_0a2b5d643c66)

Contrato local de §6/TBL-01 sobre SDD-0029: selección, contador, casillas, cantidades y creación de OD derivan de los paquetes que siguen en la cola elegible del servidor. En refresh o hub A+B→B se preserva B y su cantidad parcial válida; A no reaparece seleccionada ni con su cantidad anterior. Si baja la cantidad disponible se recorta el exceso sin expandir otras elecciones. Cambiar cantidades solo afecta paquetes seleccionados visibles. El panel abierto refleja el conjunto efectivo; sin paquetes se desmonta y retira view=create-od de la URL. Motivos parciales se conservan solo mientras su paquete siga elegido y parcial. No cambia política de pago, scoring, capacidad, motivo obligatorio, permisos ni controles servidor.

Allowlist exacta Despacho: `app/studio/(app)/despacho/_components/DispatchClient.tsx`, `app/studio/(app)/despacho/_components/DispatchQueueTable.tsx` (nombres accesibles), `app/studio/(app)/despacho/_components/CreateOdDrawer.tsx` (depuración de motivos), `app/studio/(app)/despacho/_components/__tests__/DispatchClient.seleccion.test.tsx`, esta spec (esta adenda), `.agents/handoffs/task_0a2b5d643c66-despacho.md`.

Aceptación focal: baseline real abre panel de cero paquetes por refresh/hub; corregido no ofrece acción/panel vacío. Tabla y panel reales, acciones de memoria: A→B, A+B→B con cantidad por ID, panel abierto, retorno A, cantidades disponibles reducidas, motivo de parcial que pasa a completo, pending/denegación simulada y Limpiar. React DOM basta para este delta; no se consume navegador ni se cierra la fase global.

### Corrección de revisión · resultados de lotes ya enviados (task_3170603610f1)

Base 93096eda2: la selección previa al envío está corregida, pero al perder A durante la promesa se desmonta el dueño de su resultado. Se separa la selección efectiva para NUEVOS envíos del seguimiento del envío ya iniciado (IDs/códigos/cantidades capturados). El resultado sobrevive a refresh/filtro sin volver operables IDs ocultos. Un éxito refresca una vez y solo limpia la misma selección que originó el envío; nunca una selección posterior. Error conserva contexto accesible; reintento explícito solo con selección vigente. Pago/estado/congelación/borrado CN comparten ese ciclo; Despacho retira efectos de éxito programados desde render.

Allowlist local exacta: `app/studio/(app)/cn/_components/AlmacenCnClient.tsx`, `app/studio/(app)/cn/_components/__tests__/AlmacenCnClient.seleccion.test.tsx`, `app/studio/(app)/despacho/_components/DispatchClient.tsx`, `app/studio/(app)/despacho/_components/CreateOdDrawer.tsx`, `app/studio/(app)/despacho/_components/__tests__/DispatchClient.seleccion.test.tsx`, esta spec (esta adenda) y `.agents/handoffs/task_3170603610f1.md`.
Pruebas React DOM con componentes reales/acciones en memoria: controles base, pérdida parcial/total antes y durante, éxito/error, nueva B, filtros, resultado accesible, reintento válido y éxito una vez. Sin DB, navegador ni servicios. Este corte no cierra la fase global ni altera la rama integrada.

### Corrección de revisión · presentador único de resultado OD (task_2d83d76f75fe)

Base 2bde405e3: conservar petición y snapshot en DispatchClient; extraer únicamente la presentación a ResultadoCreacionOd, definido en CreateOdDrawer con Aviso canónico y usado de forma excluyente dentro o fuera del cajón. Se conserva el aviso de carga fraccionada y la indicación de capacidad. El resultado mantiene el lote enviado al cerrar, sin duplicarse ni rehabilitar filas retiradas.

Allowlist local exacta: `app/studio/(app)/despacho/_components/DispatchClient.tsx`, `app/studio/(app)/despacho/_components/CreateOdDrawer.tsx`, `app/studio/(app)/despacho/_components/__tests__/DispatchClient.seleccion.test.tsx`, esta spec (esta adenda) y `.agents/handoffs/task_2d83d76f75fe.md`.

Aceptación: funciones originales e inventario de los 50 archivos del contrato de 50cb322f7, sin alterar mínimos ni comentarios para conteo; reproducir 79→78 y verificar restauración a 79 con dos Avisos en CreateOdDrawer. React DOM con componentes reales y acciones de memoria: espera/éxito/error, cierre, callback único, atribución por ID/cantidad, pérdidas parciales/totales y reintento válido. Sin navegador, DB, servicios ni cierre de fase global.

### F11 local · Proveedores (task_3c3abf4b8a7a)

Base bff988492ea70fc541f924f739258e023ee240a2. Allowlist exacta: app/studio/(app)/proveedores/_components/SupplierDrawer.tsx, SupplierDrawer.borrador.test.tsx en la misma carpeta, esta spec y .agents/handoffs/task_3c3abf4b8a7a.md. FRM-01 v1.1: comparar borrador efectivo normalizado con inicial, incluido cliente seleccionado en alta; búsqueda sola no es selección. Advertir por las cuatro salidas con ConfirmDialog canónico, conservar cambios al seguir editando y recuperar foco. Descarte deliberado y éxito cierran una sola vez; pendiente impide cierre/doble envío, fallo conserva el borrador y permite reintento. No cambia payload, acciones, permisos, formatos, pie ni componentes compartidos. Matriz local de alta/editar por Cancelar, X, Escape y fondo, intacto/revertido, pendiente, fallo y éxito; acciones solo en memoria. Sin navegador o servicios reales; no cierra F11 global ni aceptación de la spec.

Recibo local F11 Proveedores: 53/53 en dos suites seriales con acciones en memoria, tipos semánticos focales 742 archivos/cero diagnósticos, lint y gates canónicos docs/governance/components exit 0. Evidencia y límites en el handoff task_3c3abf4b8a7a; sin navegador ni aceptación F11 global. La búsqueda no seleccionada no dispara aviso; selección y los cinco campos efectivos sí, salvo reversión. El validador adicional del plugin derivado reporta registro desactualizado y no se altera fuera de alcance.

### F11 Proveedores · resultado incierto (task_7072f9e70f81)

Revisión desde c6da60c02: éxito solo con ok verdadero de StudioSupplierActionState; error/fieldErrors conservan literal y no cierran. Excepción de transporte no equivale a fallo confirmado: bloquea repetición y permite revisar la lista actualizada del cliente del intento antes de habilitar explícitamente otro. Un homónimo nunca confirma el alta ni desbloquea por sí solo. Conservar cuatro salidas, foco, payload y guardas. Allowlist exacta: app/studio/(app)/proveedores/_components/SupplierDrawer.tsx y SupplierDrawer.borrador.test.tsx en la misma carpeta, esta spec y .agents/handoffs/task_7072f9e70f81.md. Sin DB, servidor o permisos, navegador ni verify duplicado; banco serial tras CN/Despacho con acciones y actualización de props solo en memoria.

### F11 Proveedores · transporte interno PostgREST (task_ff06b2b441e9)

Revisión desde 9b213a5e4: la incertidumbre debe conservarse cuando PostgREST convierte rechazo de fetch en error devuelto. Señal explícita en StudioSupplierActionState y clasificación de alta/edición antes del cajón; negativo inequívoco y fieldErrors siguen diferenciados. Alta positiva sin id esperado no confirma éxito. Allowlist exacta: app/studio/(app)/proveedores/actions.ts (solo tipo y clasificación), _components/SupplierDrawer.tsx, SupplierDrawer.borrador.test.tsx y SupplierDrawer.transporte.test.tsx en ese módulo, esta spec y .agents/handoffs/task_ff06b2b441e9.md. Operaciones SQL, filtros, RLS, validación, escrituras, payload y permisos se conservan. Pruebas con SDK real y fetch en memoria; recuperación deliberada existente, sin DB/servicios reales, navegador ni verify duplicado; único banco tras Despacho.



### Fase 6 ? Rastro de Eventos e inscripciones del Club

Encargo task_9a466fff6d57, base 60d2a7a14925731f7df15b242b6d98fda4b8ceb1.
Alta de inscripci?n usa registrationId retornado y tono warm; edici?n usa su ID y success;
asistencia usa reg.id y success; edici?n de evento usa event.id y success.
Conservar todos los par?metros y filtros al agregar tab=eventos y rastro. Sin ID no hay
fallback a miembro o evento. Selecci?n compartida reconoce inscripciones de eventos visibles
y reacciona a navegaci?n, manteniendo participantes y las otras pesta?as.
Se reutiliza useRowHighlight sin alterar expiraci?n, scroll ni reduced-motion.
Errores no publican rastro; cancelaci?n y contrato de manejadores permanecen.

Allowlist exacta de este encargo:
- app/studio/(app)/club/_components/ClubClient.tsx
- app/studio/(app)/club/_components/ClubEventDrawer.tsx
- app/studio/(app)/club/_components/EventRegistrationDrawer.tsx
- app/studio/(app)/club/_components/EventsView.tsx
- app/studio/(app)/club/_components/ClubClient.rastro.test.tsx
- app/studio/(app)/club/_components/Eventos.rastro.test.tsx
- docs/specs/0688-rebrand-simetria-pantallas/spec.md
- .agents/handoffs/task_9a466fff6d57.md

Validaci?n pendiente de turno serial; verify general ocupado, no se ejecuta aqu?.

Resultado focal Club: 25/25 casos en dos suites, Vitest serial un worker, exit 0;
ESLint de seis TSX exit 0. Reproduccion SSR antes/despues en memoria y sin datos
reales confirma inscripcion -> Eventos y error sin rastro. Navegador sintetico
pendiente de relevo Pila; no se declara verify/build ni cierre visual completo.

Cierre navegador Club: recibos DOM de alta, edicion, asistencia y edicion del evento
marcan solo el ID correcto con su tono; parametros conservados. Error sin rastro,
cancelacion con foco restaurado, expiracion sin cambiar filtro/tab, participantes,
otras tabs y ausencia verificados en fixture estatico con consumidores reales y
acciones/router/vistas ajenas sustituidos. Servidor/pestana cerrados y ventana cedida
a Calendario. Sin Next/RSC real, autenticacion, backend ni fuentes Next; reduced-motion
y pendientes cubiertos por suite focal, no por emulacion de navegador. Verify canonico
pendiente del Director por restriccion explicita. Evidencia detallada en handoff propio.


### Correccion Club por CHANGES REQUESTED en a7d96219e

Task task_7a216871eae1: incluir miembros visibles en precedencia del dueno del
rastro frente a tab; volver a resolver al llegar el ID mediante nuevas props con
URL estable. Expirar mantiene la vista resuelta; ausencia conserva fallback,
manual por teclado conserva parametros ajenos y retira el rastro.
Allowlist exacta: app/studio/(app)/club/_components/ClubClient.tsx,
app/studio/(app)/club/_components/ClubClient.rastro.test.tsx, esta spec y
.agents/handoffs/task_7a216871eae1.md. Sin modificar flujos de vistas, backend ni hook.
Matriz 24 combinaciones y regresiones focales seriales esperan cesion Proveedores.

Correccion focal Club verificada: 60/60 en dos suites seriales, matriz SSR 24/24,
ESLint cero advertencias, tipos focales 714 archivos/cero diagnosticos incluyendo
setup Vitest y gates docs/governance/components en verde. No se abre navegador;
evidencia exacta del SHA y logs en recibo externo indicado por handoff task_7a216871eae1.
### F16 cifras de Cotizador - task_4c5e020b4853, grupo 1
Base 50cb322f76497291a8127ea0c0799c6e0e42be55. Allowlist previa exacta:
- app/studio/(app)/cotizador/[code]/page.tsx
- app/studio/(app)/cotizador/_components/CotizadorClient.tsx
- app/studio/(app)/cotizador/_components/QuoteDrawer.tsx
- app/studio/(app)/cotizador/__tests__/cifras-humanas.test.tsx
- scripts/qa/fixtures/formato-salida-base.json (solo cinco bajas aprobadas)
- scripts/tests/cifras-salida-contract.node.mjs (mutante en memoria)
- esta spec y .agents/handoffs/task_4c5e020b4853-cotizador.md

Formato SDD-0687: USD con dos decimales; peso numeric(10,2), cajas enteras y
CBM con su helper. Inventario incluye listado, detalle, resumen vivo, embalaje,
sugerencias de ambos modos de tarifa y piso sin descuento. NumericInput ya
localiza ecos humanos; no se alteran sus props ni los literales/payloads.
Cinco bajas por ruta/propietario/firma/count aprobadas por Dirección en
msg_79907f10bdd4; el mutante conserva un alta y una baja con total estable,
comparando identidades en una expresión real de lib/money.ts solo en memoria.
Sin regenerar manifiesto ni cambiar el detector, cálculos, fechas o servicios.

### F16 cifras detalle factura - task_4c5e020b4853, grupo 2
Allowlist exacta antes de editar: app/studio/(app)/facturacion/[code]/page.tsx,
app/studio/(app)/facturacion/__tests__/detalle-cifras.test.tsx, esta spec y
.agents/handoffs/task_4c5e020b4853-factura.md. IVA numeric(5,2) conserva
hasta dos decimales; FX numeric(20,8) hasta ocho. fmtTasa referencial limita
a cuatro y umbral: contrato distinto, no se cambia ni se reutiliza aquí.
Usar fmtNumeroPantalla con precisión explícita del campo; sin cambiar
moneda, equivalentes, cálculo, datos, permisos, etiquetas o bloques.

Cierre grupo 1: Cotizador real por región, ambos modos, cargos y piso,
medidas/cantidades, ausencia/cero y magnitud soportada; sin cambiar transporte.
Banco combinado 29/29 y baseline 21 fallos/29; tipos/lint/gates canónicos 0.
Cinco bajas exactas autorizadas, cero altas, resto idéntico; gate Node 8/8.
Evidencia e integración posterior F16/F17 en handoff propio de Cotizador.

Cierre grupo 2: IVA y FX localizados sin recortar precisión del DTO real;
CSV y capa pura de comprobante cotejados en valor sin cambiar sus formatos.
Cero/ausencia/invalidación por DTO conservados. Banco combinado 29/29,
tipos/lint/gates 0; revisión e integración pendientes. El formato crudo
del PDF queda explícitamente fuera de este delta de detalle Studio.


### Fase 18: Facturacion, pagina y conteos (task_f63dd934dd99)

Base local 60d2a7a14925731f7df15b242b6d98fda4b8ceb1. Preparacion sin despliegue.
Recibo previo con 201 facturas: una pagada fuera del cap de 200 no se contaba.
Se mantiene listInvoices para llamadores legados y se prepara listInvoicePage,
con una RPC SECURITY INVOKER sobre poblacion RLS, sin nuevas politicas.
0573_facturacion_pagina_y_conteos.sql reservada por Direccion en commit local
3c1c44bdd97d14ce4577cc196cb99b15e3837415. No aplicar a base existente ni publicar;
revisar colisiones, SQL, grants y autorizacion de release por separado.

Allowlist exacta:
- lib/studio/invoice-list-page.ts
- lib/studio/invoice-queries.ts (API nueva; legado y KPI sin cambios de cuerpo)
- lib/studio/fixtures/invoice-page-synthetic.ts
- lib/studio/__tests__/invoice-list-page.test.ts
- app/studio/(app)/facturacion/page.tsx
- app/studio/(app)/facturacion/_components/FacturacionClient.tsx
- app/studio/(app)/facturacion/_components/FacturacionClient.paginacion.test.tsx
- supabase/migrations/0573_facturacion_pagina_y_conteos.sql
- supabase/tests/0573_facturacion_pagina_y_conteos.test.sql
- scripts/qa/facturacion-paginacion-control.mjs
- scripts/qa/facturacion-paginacion-sql.mjs
- qa/f18-facturacion-paginacion.md en esta spec, este apartado y
  .agents/handoffs/task_f63dd934dd99.md.

Conteos completos de q/cliente antes de tab/pagina, misma instantanea que filas;
maximo 50 facturas completas, orden por columna permitida e id de desempate,
NULLS LAST; estado restaurable por URL. Un dia de Caracas capturado en servidor
rige conteos y estado visual. Vencida conserva fecha/estado sin exigir saldo;
pendiente conserva saldo redondeado y excluye pagada/anulada/vencida derivada,
incluido borrador positivo no vencido. KPI financiero global y FX conservados.
SQL preparado prueba 201/1201 filas ficticias, aislamiento, eliminadas, limites,
empate, precision y equivalencia; transporte local no acredita SQL ejecutado.
Suite, navegador y verify NO EJECUTADOS mientras se espera relevo F17.
Despues de la tanda F18, cesion directa a QA ctx_fcc7660971a0.

Ampliación F18 solicitada en msg_5b3637a290db: exportar la página confirmada
mediante opt-in `vista=pagina`, conservando la API histórica sin ese modo.
Se amplía la allowlist con app/api/studio/comercial/export/route.ts y su
route.paginacion.test.ts, lib/studio/export/comercial-csv.ts y su prueba existente,
scripts/qa/facturacion-paginacion-contraste.mjs y la adenda en SDD-0281.
El contraste SQL/CSV comparte el mismo contenedor ficticio preparado; no inicia
otra ventana. Al cambiar q/cliente/tab/orden, page vuelve a 1 incluso si se pulsa
Siguiente antes del debounce. El enlace de exportar usa el query confirmado de
las filas recibidas, no el borrador de búsqueda. Pendiente ejecución tras F17.

Recibo de cierre F18 tras cesión física del verify msg_f756de9eb9a7: 30/30
Vitest en cuatro archivos, lint focal y tipos focales0diagnósticos. Banco
Chromium con componente/CSS/helpers reales y transporte HTTP ficticio: página2
y CSV en idéntico orden, pagada201, sort/aria-sort/volver, búsqueda a43,9ms con
reset a1, recarga, vacío y390px sin overflow de documento. SQL previo201/1201
ya pasó y no se repitió. ServidorPID74068/3348 y pestaña propios cerrados; turno
entregado a Pila. Evidencia y límites en handoff task_f63dd934dd99, sin build/
verify propio ni aplicación real/publicación. Se añaden a allowlist los runners
scripts/qa/facturacion-paginacion-tipos.mjs y facturacion-paginacion-browser.mjs.
Al integrar con0198c2b8a conservar tasaOVacio/numeroDecimalPlano y el día opcional
de buildFacturasCsv hacia isOverdue; revisión de ambos cambios sobre resultado
integrado pendiente. No se promueve el estado general de esta SDD.

Revisión F18 task_67ad4158344a desde b10c68ded: carrera entre búsqueda y
controles mientras Next conserva parámetros confirmados. Allowlist UI
FacturacionClient.tsx y nueva FacturacionClient.intencion.test.tsx; config
focal scripts/qa/facturacion-intencion.vitest.config.mts para antes/después
con componente completo Git, raíz adicional en runner focal de tipos y handoff
propio. Última intención pendiente como base de nuevas acciones, filas/CSV
confirmados, historial y escritura posterior preservados. Preparación ligera;
focal espera relevo de Estado de cuenta. Sin RPC/SQL/navegador/negocio.

Recibo de esa revisión, tras cesión física Estado de cuenta msg_f2cdbe062158:
React real con parámetros estables reproduce los cuatro sondeos del Director;
baseline completo b10c68ded da8rojos/2verdes. Corregido: 13/13 en dos archivos,
tiposTS6.0.3 cero diagnósticos y ESLint9.39.5 exit0, todo serial con Vitest5.1.0
y proveedor canónico de lock idéntico. La búsqueda pendiente no restaura orden/
dirección/pestaña anteriores ni duplica push; conserva nuevas escrituras ante
confirmación intermedia, cliente/origen, resetpágina1, historial y CSV confirmado.
Logs y límites en handoff task_67ad4158344a. Procesos cerrados y cesión directa a
Despacho; sin repetir SQL/navegador ni modificar negocio. Revisión/integración
pendientes; no se promueve el estado general ni se publica.

### Fase 5 · listados Nómina y TMS (task_eebf618c2d7d)

Base 13f460916. Allowlist previa exacta en .agents/handoffs/task_eebf618c2d7d.md: nomina/page.tsx y tms/page.tsx, fixture propio con extracción AST, prueba de componentes, recibo/capturas propios, esta spec y handoff. Migrar dos literales a EncabezadoPagina proposed sin cambiar API ni promoverlo, preservando eyebrow, título, bajada completa y TmsHeaderActions en cuatro estados con todos los parámetros. Sin ficha, consultas, permisos ni datos reales. Banco solo tras cierre físico de Calendario; revisión independiente pendiente.

Recibo F5 Nómina/TMS: producto 17884a303; 15/15 pruebas, tipos/lint focales y gates documentales exit 0. Inventario de los mismos 700 archivos: 93→91 literales, 7→9 adopciones; 90+90 observaciones con CSS y fuentes reales en 1280/390/320, dos temas y tres densidades. Copy idéntico, sin recortes/desbordamientos, acción disabled y parámetros/teclado conservados. Banco cerrado y cedido a F12 tras Calendario. Límites: extracción de encabezados sin páginas servidor/clientes de datos; capturas durante transición de tema no acreditan fondo estabilizado o contraste; zoom/lector/verify general no ejecutados. Revisión independiente pendiente; sin promoción CMP. Evidencia en assets/nomina-tms-encabezados y handoff task_eebf618c2d7d.

### Composición F5 Nómina/TMS y Pila · task_964f5576b134

Base b050648f3; merge normal a06de18ee con e2c895e1a aprobado. Se conservan los apéndices de ambos padres. Allowlist posterior al merge: encabezados-pendientes.json solo dos bajas asignadas y escenarios de sus dos rutas, encabezados-matriz.md solo dos filas, encabezados-contrato.md y esta spec como apéndices, recibo propio assets/nomina-tms-composicion y handoff task_964f5576b134. Gate/contratos F15, certificado de props, registro y sus 13 fuentes intactos; sin cambios manuales de producto. 92→90 por identidad, cada principal con un título canónico único; demás escenarios/pendientes exactos. Banco Node/SSR serial reservado tras cierre ligero de Club, sin navegador ni verify.

Recibo de conciliación task_964f5576b134: 4481bd09e probado, Node/SSR 51/51 sin skips y CLI con historial automático exit 0; CLI adicional contra b050648f3 exit 0. Analizador F15 y todos sus casos intactos, pendientes 90 por identidad, sin altas; 709 TSX, 91 sitios h1 literales (incluye la pieza canónica), 11 sitios canónicos y 165 filas de matriz son medidas distintas. Cierre físico cedido a Calendario, recibo en assets/nomina-tms-composicion; sin navegador, verify ni publicación.

### Composición local F18/F5/Pila (task_98fe01026c99)

Desde1054ac6da: merge normal339173e62 de4289e6efe y merge normal23cc64da0 de
a8475a977, separados. CSV combina tasaOVacio/numeroDecimalPlano con today
opcional hasta isOverdue,18 headers intactos; apéndices de ambos cruces conservados.
Allowlist propia: handoff de tarea, este apéndice, scripts/qa/compuesto-f18-pila-
cotejo.mjs y compuesto-f18-pila.vitest.config.mts, ampliación de confirmación
tardía en FacturacionClient.intencion.test.tsx y nueva comercial-csv.compuesto.test.ts.
Cotejos Git/AST de45blobs,90pendientes/65identidades/13fichas; inventario0573 sobre
1342refs/325worktrees sin reserva diferente visible. Focal espera entrega física
de cifras; no se repiten SQL/navegador ni se aplican migraciones. Tras cierre,
cesión a Bitácora con precedencia de verify reservado si corresponde.

Recibo del compuesto c80cde253, tras relevo físico cifras:81/81 Vitest en seis
archivos y gate original de encabezados51/51 sin skips, lint0. CSV201/50 comparte
18columnas/tasa precisa/día explícito; cuatro controles mantienen un push y el
CSV de la URL confirmada antes/después de confirmar tarde. Analizador/90pendientes,
65identidades y13fichas intactos. Procesos cerrados, cesión física a Bitácora.
SQL/navegador no repetidos: el SQL anterior tenía tabla mínima y FXnumeric14,4,
no acredita escala real20,8 de0495 ni reconstrucción/políticas reales. Alcance y
revalidación pendiente en handoff task_98fe01026c99; sin aplicar migración,
verify general ni publicación, sin promover el estado global de la SDD.



### F12 · esqueleto de carga · task_cd25dd666e85

Base 60d2a7a14. Inventario congelado en scripts/fixtures/f12-rutas.json: 25 page.tsx, 17 con contenido, 2 alias de redirección, 6 páginas de slots. Los dos default.tsx vacíos de @ficha permanecen intactos. 0686 grupo 2 enumera siete módulos; 0688 §5 añade dashboard: se incluyen los ocho. Los detalles y utilidades de esos módulos se incluyen, sin confundirlos con la ruta índice. Los alias renderizan fallback nulo; slots conservan sus Suspense y panel propios, sin duplicar anuncio/foco.

Allowlist exacta antes de editar producto:
- `app/studio/(app)/_components/OperacionCargando.tsx`
- `app/studio/(app)/_components/OperacionCargando.module.css`
- `scripts/fixtures/f12-rutas.json`
- `scripts/f12-loading-contract.mjs`
- `scripts/f12-loading-fixture.mjs`
- `scripts/f12-loading-regression.mjs`
- `app/studio/(app)/dashboard/loading.tsx`
- `app/studio/(app)/embarques/loading.tsx`
- `app/studio/(app)/tracking/loading.tsx`
- `app/studio/(app)/tracking/nuevo/loading.tsx`
- `app/studio/(app)/tracking/[id]/loading.tsx`
- `app/studio/(app)/clientes/loading.tsx`
- `app/studio/(app)/clientes/duplicados/loading.tsx`
- `app/studio/(app)/clientes/migrar-legado/loading.tsx`
- `app/studio/(app)/clientes/registros-link/loading.tsx`
- `app/studio/(app)/clientes/[markbox]/loading.tsx`
- `app/studio/(app)/clientes/[markbox]/estado-de-cuenta/loading.tsx`
- `app/studio/(app)/cn/loading.tsx`
- `app/studio/(app)/cobranzas/loading.tsx`
- `app/studio/(app)/cobranzas/recibo/[code]/loading.tsx`
- `app/studio/(app)/facturacion/loading.tsx`
- `app/studio/(app)/facturacion/[code]/loading.tsx`
- `app/studio/(app)/crm/loading.tsx`
- `app/studio/(app)/clientes/ficha/[markbox]/loading.tsx`
- `app/studio/(app)/embarques/ficha-cliente/[markbox]/loading.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_cd25dd666e85.md`

Aceptación: cada página de contenido tiene loading local con forma asignada. Ningún layout, consulta, acción, permiso, template o error se modifica. Recargas vía transiciones conservan contenido previo; ningún key de Suspense se añade. Composición privada local, sin promover primitiva CMP-01. CSS con tokens, sin progreso ficticio ni controles enfocables. Contrato con piso de 25 páginas, 17 fallbacks y mutantes de ruta/forma/foco/avisos. Navegación, demora, sustitución y reduced motion se preparan con datos ficticios; ejecución intensiva espera turno coordinado. La cobertura del router Next real se distinguirá de adaptadores React.

Adenda F12 de alcance efectivo (mensaje del Director msg_1ebbcd7da441): SDD-0686:1366 también incluye dashboard. La URL de datos es /studio/dashboard (DashboardPage en dashboard/page.tsx:93); /studio (StudioIndex) redirige a /studio/resumen (ResumenRedirect), que redirige a dashboard. Se añaden esos dos alias al inventario y al contrato: piso 27, contenido 17, alias 4, páginas de slots 6. No se agrega loading global al raíz ni se modifican redirecciones. Las variantes por usuario/rol/widget son DashboardClient en la misma página, con fallback de dashboard sin datos ni permisos supuestos.

Ampliación de QA F12 al tomar relevo autorizado de /entrar: scripts/f12-next-fixture.mjs y scripts/f12-next-regression.mjs. Generan aplicación Next aislada en evidencia externa, copian loading y composición productivos y sustituyen páginas, gates y shell por fixtures sin servicios. No modifican rutas, permisos ni consultas de producto; acreditan router y slots Next del banco, no autenticación ni datos reales.

### F12 · reparación temporal autorizada (msg_95e59ac8b18e)

LOD-01 conserva retención mínima si el skeleton llegó a pintarse; una carga
inmediata puede entregar contenido directo. Se amplía allowlist antes de editar:
- `app/studio/(app)/_components/PresentacionCarga.tsx`
- `app/studio/(app)/_components/EsqueletoOperacion.tsx`
- `app/studio/(app)/_components/PresentacionCarga.test.tsx`
- `app/studio/(app)/dashboard/layout.tsx`
- `app/studio/(app)/embarques/layout.tsx`
- `app/studio/(app)/tracking/layout.tsx`
- `app/studio/(app)/clientes/layout.tsx`
- `app/studio/(app)/cn/layout.tsx`
- `app/studio/(app)/cobranzas/layout.tsx`
- `app/studio/(app)/facturacion/layout.tsx`
- `app/studio/(app)/crm/layout.tsx`
- `app/studio/(app)/clientes/@ficha/loading.tsx`
- `app/studio/(app)/embarques/@ficha/loading.tsx`
El resto conserva allowlist previa. Gates existentes se preservan literalmente;
la envoltura solo rodea children, no el slot ficha ni el shell. Los slots no
heredan skeleton de listado; conservan el Suspense interno del panel. No se
modifican consultas ni se añade demora a los datos. QA intensiva espera nuevo
turno después de F13. SSR oculto, primer frame pintado y retiro se medirán por
separado; no basta con observar montajes DOM.
Ajuste justificado del ámbito de presentación F12: se añade app/studio/(app)/layout.tsx a allowlist para envolver solo su contenido children, conservando shell, auth y consultas literalmente. La comprobación nativa mostró que el controlador colocado dentro del layout de módulo podía hidratarse después de la espera SSR. Se retiran las envolturas y los tres layouts vacíos añadidos a módulos; se vuelve a los layouts originales de módulo, sin modificar sus gates. @ficha/loading nulo y sus Suspense internos se conservan. El host único está antes de los límites de segmento y no actúa en rutas sin marcador F12.

Cierre focal F12 (2026-11-25): host único final en children del layout Studio; módulos originales restaurados. Presentación condicionada a hidratación, dos oportunidades de pintura más --dur para espera activada; SSR invisible puede entregar contenido directo. Validado con 5 unitarias, lint/tipos reales, 9 contratos/mutantes, 32 comprobaciones de forma/movimiento y recibos Next pintados (20 casos, mínimo observado 183.326ms, cadencia aprox16.7ms). Refresh breve/largo, Link, slots y error ficticio diferenciados en handoff task_cd25dd666e85. No se extrapola a servicios/autenticación ni a todos los dispositivos; sin verify/build, integración ni cierre global de spec. La allowlist de los layouts de módulo refleja el intento previo revertido: no hay diff final contra base en ellos; el host final es app/studio/(app)/layout.tsx.



### Fase 9 ? contrato progresivo y calendario ? task_a326792ba152

Hijo propio con claim codex-f9-40041309, base 60d2a7a149. Alcance y evidencia en [higiene-f9.md](higiene-f9.md). Siete radios exactamente equivalentes; sin cambios funcionales. Revisi?n independiente y DOM pendientes; no se declara F9 terminada. Allowlist exacta:

- `app/studio/(app)/calendario/_components/AgendaView.tsx`
- `app/studio/(app)/calendario/_components/CalendarClient.tsx`
- `app/studio/(app)/calendario/_components/CalendarLegend.tsx`
- `app/studio/(app)/calendario/_components/EventChip.tsx`
- `app/studio/(app)/calendario/_components/MonthView.tsx`
- `app/studio/(app)/calendario/_components/UpcomingHolidaysCard.tsx`
- `scripts/qa/higiene-estilos.mjs`
- `scripts/qa/fixtures/higiene-estilos-base.json`
- `scripts/tests/higiene-estilos.node.mjs`
- `docs/specs/0688-rebrand-simetria-pantallas/higiene-f9.md`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_a326792ba152.md`


### Fase 9: reparacion del gate tras revision de c4db5c22e

Encargo task_9674cb1a9d3a. Producto intacto: siete sustituciones preservadas. Firma por declaracion y contenedor real; baseline schema 2 con inventario de bajas previo. Recibo integro separado del gate permanente; detalle en higiene-f9.md. DOM pendiente despues de Club. Allowlist exacta:

- `scripts/qa/higiene-estilos.mjs`
- `scripts/qa/fixtures/higiene-estilos-base.json`
- `scripts/qa/fixtures/higiene-migracion-firmas.json`
- `scripts/qa/higiene-adopcion-recibo.mjs`
- `scripts/tests/higiene-estilos.node.mjs`
- `docs/specs/0688-rebrand-simetria-pantallas/higiene-f9.md`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_9674cb1a9d3a.md`


### Fase 9: recibo visual focal de siete radios de Calendario

Encargo task_c338c21f4b39; producto e33da082b contra 60d2a7a149. Tras cierre fisico de Club: 12 pares DOM/PNG iguales en tres densidades y ambos temas, Mes/Agenda a 1280x1000. Dictamen focal aprobado y limites en higiene-f9.md; no cierra F9 global. Navegador/servidor propios cerrados y relevo fisico cedido a Nomina/TMS. Allowlist exacta:

- `scripts/qa/calendario-radios-fixture.cjs`
- `scripts/qa/calendario-radios-dom.js`
- `scripts/qa/calendario-radios-medir.ps1`
- `scripts/qa/calendario-radios-comparar.cjs`
- `docs/specs/0688-rebrand-simetria-pantallas/calendario-radios-recibo.json`
- `docs/specs/0688-rebrand-simetria-pantallas/higiene-f9.md`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_c338c21f4b39.md`


### Fase 9: compatibilidad ESM del instrumental de Calendario

Encargo task_c702259d2053, hijo calendario-radios-esm-0688 desde 14c921b9d. Dos ejecutables migrados a .mjs, sin modificar producto, configuracion lint, capturas, inventarios ni recibos historicos. Invocaciones activas actualizadas en higiene-f9.md. API ESLint 9.39.5 canonica de 50cb sobre config y entradas reales: cero errores/warnings. Cuatro controles focales manuales aprobados tras relevo de F5: generacion equivalente, comparacion de entrada real y negativos independientes DOM/PNG en copias desechables. Recibo calendario-radios-esm-recibo.json. No amplia el gate gradual F9 ni ejecuta verify general; composicion futura aparte. Relevo fisico a Tracking completado.

Allowlist exacta:

- `scripts/qa/calendario-radios-fixture.cjs` -> `scripts/qa/calendario-radios-fixture.mjs`
- `scripts/qa/calendario-radios-comparar.cjs` -> `scripts/qa/calendario-radios-comparar.mjs`
- `scripts/tests/calendario-radios-esm.node.mjs`
- `docs/specs/0688-rebrand-simetria-pantallas/higiene-f9.md`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md` (solo apendice)
- `docs/specs/0688-rebrand-simetria-pantallas/calendario-radios-esm-recibo.json`
- `.agents/handoffs/task_c702259d2053.md`


### Fase 9: banco QA automatico portable y cotejo historico opt-in

Encargo task_ef82bc19cdc6, hijo calendario-qa-portable-0688 desde 0f5f3a617. Se separa el cotejo aceptado de migracion ESM en scripts/qa/calendario-radios-historico.mjs con --evidencia explicita y atribucion conservada. La entrada descubierta scripts/tests/calendario-radios-esm.node.mjs construye DOM/PNG temporales, invoca ejecutables reales y limpia incluso al fallar. El generador anade --synthetic-base sin Git, identificado como base hipotetica, sin sustituir la aceptacion visual. Tras cesion de Bitacora, 6/6 sin variables de perfil/F9 y 6/6 con LOCALAPPDATA vacio, exit 0 sin skips y cero temporales restantes; lint focal canonico 9.39.5 cero errores/warnings. Recibo nuevo calendario-qa-portable-recibo.json usa rutas relativas; originales externos y hashes preservados. Sin replay historico, navegador, servidor, verify general ni cambios de fuente visual/configuracion/exclusiones globales. Turno cedido fisicamente al verify reservado.

Allowlist exacta:

- `scripts/tests/calendario-radios-esm.node.mjs`
- `scripts/qa/calendario-radios-historico.mjs`
- `scripts/qa/calendario-radios-fixture.mjs`
- `docs/specs/0688-rebrand-simetria-pantallas/higiene-f9.md`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md` (solo apendice)
- `docs/specs/0688-rebrand-simetria-pantallas/calendario-qa-portable-recibo.json`
- `.agents/handoffs/task_ef82bc19cdc6.md`

### F3 Admin - task_0d5cb534cc79

Hijo desde ab49993d8: diez paneles/formularios propios; nueve pies propios y un DrawerFooter existente. Allowlist exacta por panel y criterio de tamano en `.agents/handoffs/task_0d5cb534cc79.md`. Sin APIs compartidas, acciones, validadores o logica de datos/credenciales; tres capturas manuales de submit conservan tambien submitter. Focal y navegador en turnos separados, con componentes reales y dobles en memoria.

Cierre local Admin F3 task_0d5cb534cc79:10/10 instancias y formularios (2sm/6md/2lg),41/41 DOM y tipos/lint focal exit0;20/20 observaciones finales en1440/320 sin controles recortados, con cuatro suplementos de Calendario/Ruta y teclado real de diez paneles. Lote conserva Enter de NumericInput como confirmacion local y Enter en Aplicar como submit; payload, borrador y foco verificados. Dos reflujos locales y reset React19 de Calendario corregidos sin cambios de acciones, APIs compartidas o credenciales. Handoff/recibo detallan baseline, fuentes, incidencias, cesiones y limites; revision independiente pendiente, sin push ni publicacion.

## Fase 4: tipos y área de botones del chrome (task_1f2bfda58216)

Hijo de ab49993d8: siete sitios sin type en NotificationBell, StudioSidebar,
StudioTopbar y GlobalSearchModal declaran button por su intención de acción
sin envío de formulario. No cambia copy, handlers, navegación ni permisos.
Antes de modificar Contraer se mide su caja real; después se verifica mínimo
BTN-01 de 32×32 escritorio y 44×44 touch, foco/teclado, abierto/cerrado y
solape. Icono, densidad, Datos/Plan y diseño del menú pendiente de Sam se
preservan. Allowlist exacta, turnos separados de focal/navegador y evidencia
en .agents/handoffs/task_1f2bfda58216.md. Sin verify global ni servicios reales.

Cierre focal: AST 7 sitios sin type en base y 0 en candidato; pruebas de los
consumidores reales/teclado y relacionados 92/92 antes del CSS de objetivos.
CSS final contrastado en navegador real con 15 registros base/candidato:
26×26 y alto 30 previos; mínimos efectivos 32×32 escritorio y 44×44 touch,
sin solape efectivo ni cambio de iconos. Tipos/lint finales y gates locales
exit 0. Foco real confirmado con hasFocus=true en Chromium instalado tras
limitar la evidencia de Orca de fondo; no se repitió el banco después.
Retorno a BODY al desmontar superior y roce de wordmark a 200px son heredados,
fuera de este ajuste de semántica/área. Evidencia, matriz y límites en handoff.

### Corrección QA · espera controlada del error final OD (task_b8f67d07bda3)

Desde 27b503950730493ac80a4b1fb7e6f304ed97e94f: el caso A+B→B debe observar el envío único B/cantidad 2/motivo con componentes reales y Promise diferida. Pending se acredita dentro del panel por el texto de creación, lote y botón bloqueado, nunca por realtime. Resolver con act y esperar alert final con su texto, preservando selección/cantidad/motivo. Negativos de omisión del error y degradación a status deben fallar. No cambiar producto; si la resolución controlada falla, informar reproducción y propuesta antes de ampliar.

Allowlist exacta local: `app/studio/(app)/despacho/_components/__tests__/DispatchClient.seleccion.test.tsx`, esta spec (esta adenda) y `.agents/handoffs/task_b8f67d07bda3.md`. Mantener los demás casos. Solo acciones de memoria. Fuera de alcance: DB, servicios, navegador, verify y push.

Resultado 2026-11-25: con la acción pendiente se observó el aviso de creación de B con dos cajas y el envío bloqueado. Tras resolver la promesa, se renderizó la alerta de rechazo con su texto y lote, y se conservó la selección, la cantidad y el motivo. La espera original por la llamada a la acción no garantizaba ese resultado. La base pasó aislada. Ambos negativos fallaron al esperar la alerta tras la resolución. Lote sin mutantes 21/21, tipos y lint focales en verde. Evidencia y custodia en el handoff. Este ajuste de QA deja pendiente el cierre global de la fase.
## Encaje QA de encabezados · task_9d55c35b3885

Preparación autorizada desde d68f97c26, sin producto ni cambio de matriz/90 pendientes/certificado. Allowlist exacta: scripts/qa/despacho-encabezados-casos.mts, scripts/qa/encabezados.mts, scripts/qa/encabezados-casos.mts, app/studio/(app)/tracking/[id]/__tests__/tracking-encabezados-render.test.tsx, app/studio/(app)/dashboard/__tests__/dashboard-enlaces-existen.test.ts, encabezados-contrato.md de esta spec, esta spec y .agents/handoffs/task_9d55c35b3885.md y su recibo JSON propio. Se reutilizan entradas y configuraciones de tipos existentes; no se añade detector paralelo de notFound.

Aceptación pendiente de carril: SSR Despacho con Link semántico e imports cerrados, AST/rest Tracking con render real y mutantes conservando unknown histórico de ShipmentHeader, resolución .mjs→.mts de Dashboard sin bandera global, inventario y matriz íntegros salvo propuesta exacta revisada si fuera necesaria. No suites/tsc/lint/builder hasta cesión ESM ctx_adbd9b93b16f; sin install/verify/browser/DB/publicación. Preparado no equivale a validado.

Cierre focal tras cesión física msg_0363c8a600af: Node 81/81, Dashboard 21/21 y render real Tracking 5/5; tipos dirigidos Node/app y lint de cinco archivos exit 0. Se conservan por identidad matriz, 90 pendientes, certificado, producto y unknown anterior de ShipmentHeader. No hizo falta conciliación. El import .mjs se resuelve al mismo .mts sin allowImportingTsExtensions global. Intentos y selección SSR final tras ajustes sin efecto funcional del loader se distinguen en .agents/handoffs/task_9d55c35b3885.md y su recibo; no se suman denominadores solapados. Sin verify, navegador o servicios; revisión de encaje e integración pendientes de Dirección.
## Corrección QA por relectura independiente · task_e56f4de0d998

Desde 077a17d65: corregir únicamente inferencia rest de props ante sombras de símbolos y receptores envueltos. Allowlist exacta: scripts/qa/encabezados.mts, scripts/qa/encabezados-casos.mts, encabezados-contrato.md de esta spec, esta spec y .agents/handoffs/task_e56f4de0d998.md y su recibo JSON. Mantener producto/configuración, matriz/manifiesto90/certificado, SSR Link e import Dashboard .mjs. Baseline exacto del revisor reproducido; aceptación pendiente de focal candidato y matriz final dirigida Node/Dashboard/render/tipos/lint sobre fuentes fijadas. Sin install/verify/browser/servicios/DB/push.

Cierre focal: fuentes fijadas limpias en 7a2a45594, sin cambios de código durante o después de medir. Focal de regresión rojo en base por tres falsos verdes y candidato con rechazo de los tres; Node 89/89, Dashboard 21/21, render Tracking 5/5, tipos dirigidos y lint focal exit 0. Matriz, 90 pendientes, certificado y consumidores intactos por blob; ninguna conciliación. Recibo en .agents/handoffs/task_e56f4de0d998-recibo.json y límites en su handoff, para relectura independiente. Cierre posterior documental no se atribuye como otra corrida; sin verify, navegador o publicación.
## Estabilidad conservadora del helper QA · task_f01a57b6a197

Desde 26b5ed9fa: reparar únicamente inferencia de identidad ante referencias del símbolo no demostradas. Allowlist exacta: scripts/qa/encabezados.mts, scripts/qa/encabezados-casos.mts, encabezados-contrato.md de esta spec, esta spec y .agents/handoffs/task_f01a57b6a197.md y su recibo JSON. Sustituir destinos parciales por lista positiva de declaración/llamada directa, opacando patrones/bucles/updates/escapes sin ampliar intérprete. Focal exacto reutilizado con baseline rojo y matriz final pendiente sobre fuentes fijadas. Mantener producto, config, matriz/manifiesto90/certificado, Link/import, positivo Tracking y negativos anteriores. Sin verify/browser/servicios/DB/install/push.

Cierre focal: fuentes limpias 666b2442c, sin ediciones de código durante o después de medir; baseline de dos falsos verdes reproducido y candidato con rechazo. Node 106/106, Dashboard 21/21, render Tracking 5/5, tipos dirigidos y lint canónico exit 0. Matriz/manifiesto90/certificado, consumidores, Link/import/config intactos. Recibo y límites en .agents/handoffs/task_f01a57b6a197; cierre posterior solo documental, para relectura independiente. Sin verify, servicios o publicación.

### Censo RBAC de la relectura de Tracking · task_5d17ddf360a4

Hijo aislado desde 322488230cd17e9a9c72e437b1a192ac2213c2df. Allowlist exacta:
lib/studio/rbac-actions-guard.test.ts, esta spec y
.agents/handoffs/task_5d17ddf360a4.md. Solo se actualiza el censo de archivos
89/61/28 a 90/61/29 y de acciones 506 a 507, con procedencia escrita; no se
modifican producto, permisos, consultas ni listas EXCEPCIONES/DEUDA.

La única alta es tracking/[id]/datos-lectura-actions.ts::leerDatosEnvio,
introducida por 570c76adf4f803283df4d68f9afcda4b05dbcac3. El reporte del
analizador vigente reconoce moduleViewDenial (vista) y moduleEditGate (edición)
antes del primer SELECT, sin escritura. El cotejo por identidad con el último
corte del censo conserva las demás acciones y guardas: 64 diferencias de
coordenadas, ninguna diferencia semántica de sus reportes. El banco existente
del lector cubre denegación, tenant, membresía activa, privacidad regional,
carga, selección mínima y errores con datos ficticios y un doble que filtra.
Esto no certifica RLS ni acceso directo a PostgREST ni amplía permisos.

Aceptación focal: reproducir los dos rojos de censo sobre la base, ejecutar
RBAC y los 14 casos existentes del lector sobre el candidato y contrastar
mutantes externos que retiren la guarda o el alta. Una sola matriz serial,
sin retries manuales; tipos y lint focales con configuración vigente y caches
propias, sin verify global, navegador ni DB remota. Evidencia, SHAs, resultados
y límites quedan en el handoff propio y su recibo externo. Revisión
independiente pendiente; no cierra SDD ni autoriza release.

Resultado focal de task_5d17ddf360a4: baseline524/526 con solo los dos rojos
esperados de censo; candidato526/526 (RBAC512/512 y lector14/14), sin omisiones.
El mutante externo sin guarda de vista conserva512/512RBAC pero falla2/14del
lector; el mutante sin alta falla los dos contadores sobre511casosRBAC. Tipos
focales reales650archivos:0diagnósticos; lint focal:0errores/0advertencias.
EXCEPCIONES y DEUDA idénticas por AST. Sin suites globales ni verify adicional;
la revisión y aceptación de esta reparación siguen pendientes.

### CRM · espera de recuperación de conversión · task_743c669bef1e

Hijo desde78df31788ae6e8c37bd520b7fbcb9473f92a4d2f. Allowlist exacta:
app/studio/(app)/crm/_components/ConvertLeadDrawer.test.tsx, esta spec y
.agents/handoffs/task_743c669bef1e.md. Producto y ActionButton intactos.
La búsqueda del botón recuperado y su estado habilitado quedan dentro de
waitFor, sin sleep ni mayor timeout; se conservan los cinco casos originales
y sus aserciones de selección, privacidad, payload42/contacto, envío único,
callbacks y foco.

Dos controles con promesas retienen explícitamente la finalización de onAction
alrededor del ActionButton real, solo para fijar la ventana error visible /
transición pendiente / recuperación. Son adaptación de prueba, no observación
de pintura ni tiempos naturales de navegador. El baseline instrumentado falla
por consulta prematura en ambos controles aunque el producto se recupera;
el candidato pasa7/7. Copias externas negativas sin error y sin recuperación
fallan4/7 y6/7 por aserciones pertinentes. Lint focal0errores/0advertencias;
tipos focales con contexto real766archivos,0diagnósticos. Se conservan en el
handoff el control preparatorio inválido y el primer chequeo de tipos sin
contexto, junto con sus correcciones externas; no se ocultan esos intentos.
Sin verify ni suites globales, navegador o DB. Revisión independiente pendiente,
sin cierre SDD ni release.

### CRM · liquidación de promesas del control · task_9b0ea7475122

Hijo desdeeaab4a49a585a82f7857e0df09e5136845cbd593 tras CHANGES_REQUESTED
task_12d5150af75e. Allowlist: test ConvertLeadDrawer.test.tsx de CRM, esta spec
y .agents/handoffs/task_9b0ea7475122.md. Solo se modifica el finally de los
dos controles: resolver acción con error ficticio idempotente y barrera dentro
de act; reset de transicion.cierre en finally anidado aunque act falle.
Espera y aserciones intactas; producto/ActionButton/config/lock no cambian.

El focal exacto del revisor reproduce la contaminación del segundo montaje.
El focal candidato ejecuta el finally extraído del test: ocho recorridos con
segundo montaje y dos controles adicionales de reset antes del callback de
act, ambos modos, estados pendiente/resuelta/rechazada/no arrancada y ausencia
de rechazo sin manejar. Los dos últimos acreditan solo reset, no liquidación
si act no ejecuta el callback. Suite completa7/7; negativos existentes fallan
4/7 y6/7 por sus aserciones pertinentes; tipos focales766archivos0diagnósticos
y lint focal0errores/0advertencias. Es evidencia React/jsdom sintética y de
componentes con dobles; no navegador/DB ni cierre global. Relectura pendiente;
recibo porSHA, hashes y límites en el handoff y evidencia propia.

### F9 · conciliador por sitio · task_732812fee499

Primer corte autorizado desde bd9948a9a. Se implementa el conciliador y las
obligaciones estructurales de GlobalSearch y srOnly. La extracción comparte la
visita del inventario crudo y verifica correspondencia de sitios y capacidad por
clave con autoridad revisada fuera del manifiesto. Los ensayos Node usan un
sello sintético y conservan firmas y conteos al mutar dueños, ramas y anclas.

El manifiesto de producción queda vacío. El gate real mantiene los 99 incrementos
y las dos obligaciones pendientes, con el baseline de 7.646 claves congelado.
El cambio de padding de GlobalSearch, la evidencia de accesibilidad de srOnly y
la activación de cualquier traslado o cuota requieren cortes posteriores.
Revisión independiente pendiente. Ver [detalle F9](higiene-f9.md) y [handoff del
conciliador](../../../.agents/handoffs/higiene-conciliacion-0688.md).

### F9 · corrección posterior a revisión · task_6bcaf2913012

Desde e1194b803, se liga srOnly al símbolo efectivo del import de CSS Module,
se coteja la cadena de control completa y se rechazan los contextos
no representados. La autoridad valida esquema, orden ordinal, digest externo
y huella del tramo crudo del scanner antes de abrir fuentes. El producto,
baseline, piloto y manifiesto de producción vacío siguen en el mismo corte.
La relectura de la implementación y el sellado de futuros créditos quedan
pendientes. Ver [contrato corregido](higiene-f9.md) y [handoff](../../../.agents/handoffs/higiene-conciliacion-0688.md).

### F9 · admisibilidad de guardas y retorno efectivamente rendereado

Desde dacbf316, los destinos reales de Plan error y de Datos título y notas
deben resolver con la guarda completa aunque el brazo de lectura prepare
datos antes de retornar. srOnly exige el retorno efectivo de EsqueletoOperacion.
La forma de la rama histórica se valida antes de calcular el digest.
El cotejo externo usa los sets completos de los 31 traslados propuestos y
registra su admisibilidad con sellos ficticios. Continuidad del gate rojo
con cero créditos de producción. Ver [contrato F9](higiene-f9.md) y
[handoff](../../../.agents/handoffs/higiene-conciliacion-0688.md).

### Embarques · copia manual en cabecera estrecha · task_443f122cd256

El dictamen de task_bc0d3fb8e31b sobre 5690fdb00 registró que el encabezado de DDP se reducía de 200 a 40 px a 320 px de viewport cuando fallaba el portapapeles. El número se partía letra por letra y se superponía con la ayuda de copia. En ListaDeContenedores, el expansor y el bloque de copia ocupan filas separadas mientras se muestra el campo manual en el breakpoint estrecho existente. El espaciado usa el token del módulo. La aceptación requiere observar el número legible y seleccionable, la ayuda y el reintento por teclado, el foco y la expansión, y contrastar el escritorio con el mismo dato ficticio. El alcance se limita a la presentación de esa cabecera. La tabla agrupada conserva sus contratos F7 y la revisión F9 se realiza por sitio en la nueva fuente.

### F9 · reserva de marca, toggle y tirador en Shell

Encargo `task_222318f4ef17` desde `5690fdb007316f0a6a3bc93f00f6d8e5c1d48e7e`.
El dictamen `task_6a7418e250fe` confirmó que el sidebar abierto a 200 px,
en vista ultra con puntero coarse, dejaba parte del toggle debajo del
tirador y el wordmark invadía por separado su espacio.

La fila abierta reserva el extremo del tirador con el mismo `--s-2` que usa
su ancho. El toggle ocupa una caja propia y la marca completa usa el tamaño
fluido admitido por `BrandMark` dentro del espacio restante. El máximo de
30 px conserva su tamaño habitual. Se conservan el tamaño de icono colapsado,
las cajas de 32/44 px del toggle, la fila coarse de 45 px, el ancho colapsado
de 64 px y el rango de 200–280 px con su persistencia y reset existentes.

Allowlist de este corte: `StudioSidebar.tsx` y `StudioSidebar.module.css` en
`app/studio/(app)/_components/`, esta adenda y el
[handoff propio](../../../.agents/handoffs/task_222318f4ef17.md). La aceptación
focal comprueba por separado marca, objetivo del toggle y tirador con fuentes
idénticas de Shell salvo el parche, contra la base. La evidencia de puntero se
identifica por el tipo real de evento observado. El delta F9 se registra por
sitio con el scanner vigente y la activación de cuotas continúa en revisión.

### F9 · recepción táctil del arrastre de Shell

Encargo `task_2c45ab97a6cb`, base `5d6d375fde1ff3d5dabeefbfff77e2c1a7d26102`.
El tirador abierto debe recibir el gesto horizontal iniciado en su franja,
capturarlo y guardar al soltar el ancho ajustado entre 200 y 280 px. El banco
parte de 200 px en Chromium táctil a 390 × 844, densidad ultra. Comprueba el
arrastre a 240 y la recarga de la preferencia guardada, la cancelación, el
scroll fuera de la franja y la operación existente del botón de 44 × 44,
del ratón y del teclado. El tirador conserva su lugar fuera del recorrido de Tab.

Allowlist de producto en `app/studio/(app)/_components/`: `StudioSidebar.tsx`
y `StudioSidebar.module.css`. Documentación en esta adenda y el
[handoff de la prueba](../../../.agents/handoffs/task_2c45ab97a6cb.md).

### F9 · nombre completo de la ciudad en Ruta · sitio 17

En origen, destino y paradas intermedias, la opción abierta de CityPicker debe
mostrar la ciudad completa a 320 y 541 px. El texto puede ocupar varias líneas
y partir un tramo sin espacios. El estado sigue en su línea y las intermedias
conservan su radio. El disparador cerrado mantiene la elipsis y el nombre
accesible íntegro de la ciudad seleccionada.

La allowlist de producto de `task_60d86cd6aebf` comprende únicamente
`app/studio/(app)/admin/rutas/_components/CityPicker.tsx`. La prueba focal
cubre teclado, puntero y tacto, búsqueda, selección, foco y geometría en los
tres usos de RouteDrawer. Evidencia y delta por sitio en el
[handoff de Ruta](../../../.agents/handoffs/task_60d86cd6aebf.md).

### F9 · retiro del ancho duplicado de fechas · fila.49

Corrección local task_d3eb49cddcd7 sobre 5eb671f559262833d87101a1b7ca9b310bb9e9b1.
Allowlist de producto: únicamente `app/studio/(app)/tracking/[id]/_components/ShipmentEditing.module.css`.
Se retira solo `width: 100%` en `.section input[type=datetime-local]` bajo `(max-width: 600px)`.
Se conservan font-size, breakpoint, fila.50 y consumidores. Documentación limitada a esta sección y handoff propio.
Los tres inputs de Plan usan studio-input; Git solo encuentra Plan y Datos como importadores del módulo y Datos no contiene datetime-local.
A/B offline con el banco de task_141005dc7e26: tres campos por cinco anchos, igualdad de cajas/computed, labels, valores y estados; sin overflow.
Fuente conservada: 12px hasta 600 y 13,5px desde 601. Teclado con cambio de salida y cancelación ficticia en ambos SHA.
Scanner: baja exclusiva 401fa9dd6c633017127bc1eb, cero altas. Gate real 98→97, cero créditos y dos obligaciones pendientes; autoridad nula y baseline intactos.
Los recibos previos conservan sus hashes y sus límites. Picker nativo NO DISPONIBLE; este corte no acredita fila.50 ni cierra F9.
Evidencia externa y cotejo de offsets/huellas por sitio en el [handoff](../../../.agents/handoffs/task_d3eb49cddcd7.md).

### F9 · resets duplicados de Tracking · task_692c80ed86fc

Base exacta `9574c1770137e0d545fc72a58bfb859b892c9bd8`. Se retiran únicamente padding:0 y margin:0 de `.fields` y `.categories`, y padding:0 de `.categories legend` en ShipmentEditing.module.css. Se conservan border, min-width, margin-bottom de legend, selector compuesto y regla de fecha. Alcance de paridad: consumidores Datos y Plan de esta cabeza.

La salida local de globals.css se compiló con PostCSS existente y Tailwind 4.3.5, con lock idéntico, y sustituyó la inyección directa de preflight del banco histórico. El reset efectivo pertenece a `@layer base`; su omisión reversible en CSSOM recuperó los márgenes/paddings UA y su restauración devolvió los ceros. La regla local de legend sigue ganando margin-bottom. A/B offline 320/390/600/601/1280 conserva computed por lado, cajas, scroll/client, categorías, leyenda, texto largo, teclado, espera deshabilitada y error alcanzable con acciones ficticias. Sin aprobación de otras rutas ni de fila.50.

F9: bajas exclusivas 1011a9ee7968e811509d1e95, b0fca7fd8ca273eacae6f8e7, 59059de7099812bf1d41f4fc, b4e82caf2b6376eed333da9f y 77e25cf38510081eacee6e2a; cero altas y créditos. Operativo base 97/0/2 → candidato 92/0/2. Baseline, scanner, obligaciones y autoridad intactos. Recibos históricos verificados y preservados. Sin verify, CI, instalación, DB, PR, push ni publicación. Identificación de pipeline, fuentes, hashes, oráculos y límites en el [handoff propio](../../../.agents/handoffs/task_692c80ed86fc.md); no cierra SDD-0688 ni F9.


### Adenda focal - Embarques sitio 18 (task_29c5bb9b243a)

Se retira solo `minWidth: 0` del span de numero de contenedor de
`ListaDeContenedores`; se conserva `overflowWrap: anywhere` y su envoltura.
El banco offline serial mide 320, 390 y 1280 px con DDP, fallback cuando
alcanza el sitio y copia manual. Los maximos de GroupedTable (20) y
TableFrame (22) se conservan: con ancho de control de 2000 px contienen
el tamano local, aunque su omision no discrimina en el layout ordinario.
Evidencia y limites: `.agents/handoffs/task_29c5bb9b243a.md`.
Las 20 discrepancias historicas siguen separadas. No se promueven creditos
ni autoridad. Filas 26, 27, 28 y 31 fuera de alcance.

### Adenda focal — identidad de Servicio y Estado (task_7e89847917f1)

En GroupedTable, los dos col de Servicio y Estado incorporan únicamente
`data-columna="servicio"` y `data-columna="estado"`. Conservan orden y width
140; el atributo identifica evidencia, no estilos ni política compartida.
El selector JSX vigente distingue los sitios de firma compartida sin ampliar
el protocolo. Banco externo A/B: 320 y 1280, DDP/fallback, con/sin Adjuntos;
asociación col/th/td y geometría idénticas, con negativo de permuta de identidad.
140 es ancho declarado: el layout de escritorio puede expandirlo, igual en A/B.
No cambia el inventario ni la autoridad. Reanclaje integral del modelo externo
pendiente de Dirección; recibos y límites en el handoff de la tarea.

### F9 — dictamen de los máximos de Embarques (2026-11-27)

En task_a2b1b7d0c5fd, sobre base 34d2fdecd667608ae029eabaeaf94f07e538c3d3,
se retiran exclusivamente maxWidth 100% de los sitios 20
(df8f88ca72ad863848267e98) y 22 (c476d89ff3ef9456c5189642).
El contrato estático no encontró un width no automático ni un padre intrínseco
que necesite esos máximos en los consumidores actuales. Se conservan mínimos,
scroll, identificadores de Servicio/Estado y las demás propiedades.

PASÓ contraste conjunto compilado en 16 estados, con host flex/sidebar
simulado a 640/1600, DDP/fallback y Adjuntos sí/no. En estrecho, teclado hasta
el máximo local deja Creado visible; sin desborde documental ni cruces de
cabecera. El control artificial width 2000 conserva su divergencia y su
restauración; no demuestra necesidad en producto. No se afirma cobertura del
shell autenticado completo. Detalles, rutas/líneas, límites, anclas y recibos
en [.agents/handoffs/task_a2b1b7d0c5fd.md](../../../.agents/handoffs/task_a2b1b7d0c5fd.md).

Inventario: dos bajas, cero altas, operativo 85/0/2 antes 87/0/2. El catálogo
externo de prueba 54/33 queda intacto y pendiente de reanclaje por Dirección.
Lint/tipos focales, docs y diff pasan; sin verify integral, CI ni publicación.

### F9 · cajas de Tracking bajo el layout de ficha · task_df191295c89e

Base ac21eaef18be81f184b35408a6b552af142fe8de. Se retiran únicamente `.section min-width:0` y `.grid > div min-width:0` de ShipmentEditing.module.css, firmas 417df478c14e429a9f7e9985 y d96f5a3f4a427ecdd7ca17ec. Contraste offline por sitio, control artificial sensible, restauración y candidato conjunto compilado con PostCSS/Tailwind real y fuentes locales: 44 comparaciones conservan geometría/scroll y foco registrado por teclado. El host reproduce ancestros de la ficha, tarjetas, sidebar sticky expandido/colapsado y grids a 600/601, 900/901 y 1599/1600, además de 320/390 y cortes ultra. No acredita shell autenticado completo.

Se conservan filas 39/41/45/47 con testigos de cambio geométrico, y fila 40 por evidencia insuficiente sobre estados internos de controles; 48/50 quedan fuera. Operativo 85/0/2 → 83/0/2, dos bajas exclusivas y cero altas. Catálogo de prueba recibido 55/30 intacto, pendiente de revalidación por Dirección; autoridad nula y sin crédito productivo. Evidencia, límites y cierre en el [handoff](../../../.agents/handoffs/task_df191295c89e.md). Sin cierre global F9/SDD, verify integral, servicios reales ni publicación.

### Adenda F9 — fila 40, controles en estados internos (2026-11-27)

Task `task_9fdc52879d26`, base `bb16b0c043b51ada2d75fbd4199a16b9875580a5`: baja exclusiva de `min-width: 0` en `.section :is(input, select, textarea)`; firma `f3313747b7024392a6595585`. Se conserva `max-width: 100%` y los demás sitios. Los 56 estados únicos nuevos y su candidato compilado presentan paridad en cajas, scroll, recorte registrado, foco, valores y estados; el control artificial es sensible en 56/56 y no demuestra necesidad de producto. Incluye NumericInput de peso/volumen, confirmación y bloqueo nativo, corrección, espera/error/rehabilitación de Datos y Plan, select por teclado y textarea editable. No se acredita contenido del picker nativo ni persistencia de servidor. Gate operativo 83/0/2 → 82/0/2; catálogo externo recibido 56/27 intacto, autoridad nula y sin crédito productivo. Evidencia y límites: `.agents/handoffs/task_9fdc52879d26.md`.


## Adenda task_a8609a853a88 — navegación móvil superpuesta (2026-11-27)

Seguimiento task_db60ae0d699d sobre d6fd51b758c448d505e4de728b47c509fd8bc9a4: corregir coexistencia Ctrl/Meta+K reproducida por revisión task_749886d8d86d. Sidebar registra cierre síncrono local; Topbar termina ese cierre antes de montar GlobalSearchModal. Dialog móvil se desmonta cerrado para no arbitrar foco de otros modales. Búsqueda conserva hook y atajo existentes, con retorno visible si el breakpoint ocultó el control previo. Allowlist adicional: StudioTopbar.tsx y mobile-navigation-dialog.ts (contrato usado por Sidebar/Topbar); handoff propio task_db60ae0d699d. GlobalSearchModal, WiringProvider y useDialogA11y permanecen intactos. Riesgo R2; A11Y-01/BTN-01/MOT-01, evidencia focal y delta F9 se registran en handoff, sin crédito ni aprobación global.

Decisión recibida de Sam: menú superpuesto con nombres completos sobre la ficha, cierre recuperable y preferencias de escritorio conservadas. Corte autorizado: <=640 CSS px; 641 conserva escritorio. Motivación comprobada en task_8d2fdfdec463: 320 abierta248 deja interior0; 390 abierta280 deja24.

Alcance R2: StudioSidebar y su CSS; copy es-VE/zh-CN si falta, prueba focal opcional y handoff propio. No cambia Tracking ni acredita filas41/45/47, catálogo ni autoridad. Allowlist exacta de producto: app/studio/(app)/_components/StudioSidebar.tsx y StudioSidebar.module.css, lib/i18n/es-VE/chrome.ts y lib/i18n/zh-CN/chrome.ts. Documentos: esta spec y .agents/handoffs/task_a8609a853a88.md. layout.tsx solo si necesita host; test autorizado StudioSidebar-menu-movil.test.tsx solo si procede.

Contrato: una sola navegación con filtros, grupos, destinos y badges existentes; panel modal temporal fuera del flex, control compacto recuperable, cierre visible/Escape/ruta local normal y foco restaurado sin navegación. No escribe collapsed/ancho desktop. Se usa dialog nativo para top layer, aislamiento y foco sin otra trampa ni dependencia; no encaja el DrawerShell lateral derecho con esta navegación izquierda. Scroll propio y bloqueo documental con limpieza al salir/cruzar corte. El CSS aplica desde primer render para evitar estrechar ficha antes de hidratar.

Fuentes: registro versionado docs/governance/README.md y policies/a11y-01.md, btn-01.md, mot-01.md, vis-01.md, vis-02.md; BRAND y Norte. Validación proporcional offline, sin verify integral ni servicios. El derivado desactualizado del plugin se conserva como resultado, no se corrige para aprobar. Evidencia y límites finales en handoff; no constituye aprobación global.


## Adenda focal task_1451078687b0 — mínimos de categorías con menú integrado

Base de trabajo562b58692382b956b85787d2a9a097cbfee5e6e5, producto a895dac528fa6a585e0350e2d04bb5185aec641c. Se retiran exclusivamente min-width:0 de .categories y .categories span en ShipmentEditing.module.css (filas históricas45/47; firmas54b949d3af3a35412993c168 y550bf559145f2094319c0516). Fila41 max-width:100% y demás declaraciones permanecen literales. La evidencia anterior conserva su validez fechada.

Banco offline compilado con CSS modules, PostCSS/Tailwind, Sidebar y Datos reales y fuentes locales cargadas, proveedor existente sin instalación, locks iguales. Base/sin45/sin47 y luego sin45y47:7 configuraciones ×6 estados por variante; paridad exacta de42 estados comparables por candidato con sensibilidad artificial independiente por sitio. Incluye320/390 compacta/ultra,641 compacta sidebar280 y901 compacta/ultra sidebar248; menú móvil cerrado con reserva44px. Selección por Space/flechas, categoría real de etiqueta más larga, nota ficticia larga, error de acción doblada alcanzable por submit real, corrección y reintento conservan fieldset, legend, radios, spans, rangos, cajas, scroll, valores y foco visible. Cada variante coteja76 inputs físicos con Git, salvo las omisiones exactas de su CSS. Plan no consume categorías.

Scanner canónico exacto: dos bajas exclusivas, cero altas; saldo medido96/0/2→94/0/2 (firmas crudas94→92). Sin créditos, cuotas, catálogo, baseline ni cierre global F9/SDD. Es paridad focal del candidato, no redundancia absoluta. A11Y-01/FRM-01 verificadas solo en las ramas focales; no acredita zoom, lector/AX real, picker nativo, dispositivo touch, servicios ni SSR autenticado. Evidencia y límites en [.agents/handoffs/task_1451078687b0.md](../../../.agents/handoffs/task_1451078687b0.md); Dirección revisa el SHA antes de integración.


## Adenda focal task_aebb80c3de7e — máximo de controles Datos/Plan

Desde8fc268e0ba46c850fc5e556754faf05d49973771 se retira exclusivamente la regla .section :is(input, select, textarea) { max-width:100%; } de ShipmentEditing.module.css, firma histórica41/e0f170604403a5df08a4bd5d.45/47 permanecen retiradas. Base/candidato compilados físicamente con76 inputs por variante cotejados contra Git y la única omisión exacta; módulos/globals y fuentes locales, mismo lock y proveedor existente en lectura.

Banco focal offline serial:320 compacta/ultra,390 compacta,641 compacta/sidebar280 y corte600/601 compacta, Datos/Plan;186 pares de estados con paridad en las métricas registradas. Cubre texto original/largo, radios/textarea, NumericInput real peso/CBM con expresión válida/incompleta/errónea/corrección y bloqueo nativo sin acción, select por teclado, fechas editables con espacio suficiente a600/601, espera disabled con promesa local y error con recuperación.216 controles geométricos artificiales visibles discriminan y restauran;72 hidden separados sin atribuir sensibilidad de caja. No se repite matriz de menú/categorías. Scanner exacto: baja exclusiva e0f170604403a5df08a4bd5d, cero altas;94/0/2→93/0/2 sin crédito/catálogo/sello. Paridad focal, no redundancia absoluta ni cierre SDD/F9. Evidencia, familias, límites picker/zoom/lector/SSR y cierre en [.agents/handoffs/task_aebb80c3de7e.md](../../../.agents/handoffs/task_aebb80c3de7e.md); revisión de Dirección pendiente antes de integración.


## Adenda focal task_944eef90d7e4 — mínimo nav móvil

Desde3f5429d473ba24213a85e9bf3bf854c19b3f5e52 se retira exclusivamente min-height:0 de .mobilePanel nav en StudioSidebar.module.css (sitio6/firma50ccdc7952844850c7aac776), conservando overscroll-behavior:contain y todos los demás bytes CSS. La tarea anterior task_166bbf5f1dff y sus24 pares se preservan; esta continuación cierra sus tres brechas sin repetir esa matriz. Allowlist: ese CSS, esta adenda y .agents/handoffs/task_944eef90d7e4.md.

Globals recompilados desde Git actual con PostCSS8.5.23/Tailwind4.3.5, proveedor existente en lectura y tres locks iguales. Dos nuevas utilidades data-loading-shape son divergencias ajenas al nav, con cero consumidores en los hosts; una produce warning de esbuild conservado. Cuatro pares offline con compilaciones físicas base/candidato:320×740 ES compacta scroll,390×844 ES compacta Marketing sin scroll,390×300 ZH ultra corto y640×320 ES compacta landscape, con cruce abierto a641. Cero diferencias usadas; computed mínimo0px→auto explícito. Marketing693/693 antes/después; Operación con scroll866 y máximos277/709/697 según caso. Dos cierres identificados por mobileControl/footerCollapse y nombre Cerrar/关闭:32 clics confiables al inicio/final cierran/restauran/liberan body; clips y elementFromPoint registrados, recorrido real Tab hasta último enlace y dos controles artificiales discriminantes/restaurados. No se atribuye ratón a touch físico.

Scanner canónico operacional medido93/0/2→92/0/2, baja exclusiva y cero altas; ningún crédito, catálogo ni autoridad. Cumplimiento focal A11Y-01/BTN-01/MOT-01 con límites de zoom nativo, lector, otros motores, dispositivo físico y auth/SSR. Sin verify integral, DB, CI, PR/push/main/publicación ni cierre global SDD/F9. Handoff y expediente externo task_944eef90d7e4 conservan resultados, reproducción, normas, recibos y cierre para revisión de Dirección antes de integrar.


## Adenda focal task_61503c284df4 — resets del diálogo móvil

Desde6e9bb5808671cde667b12323167c83ed1814eca5 se retiran exclusivamente padding:0 y margin:0 de .mobileDialog en StudioSidebar.module.css, sitios1/ea0ed0848fbec8c6e5b97716 y2/9f26eaaddca45600d6a081cd. Allowlist: ese CSS, esta adenda y .agents/handoffs/task_61503c284df4.md. Borde, máximos, overscroll y demás bytes CSS se conservan; producto base idéntico a b4dbce3d. Los dos intentos de task_40f4b539ed13 quedan intactos.

Globals recompilados desde Git, mismo proveedor en lectura y locks iguales, output idéntico al banco final de nav. Una ventana serial nueva califica primero padding/margin20px con transition-property:none!important solo en el diálogo artificial; registra nodo/inline/prioridad, cuatro longhands20px, ausencia de transiciones, geometría discriminante y restauración exacta de style=null, propiedades y scroll. No se desactivan transiciones del producto ni de casos comparados, que conservan reduced-motion deliberado. Diagnóstico de Dirección y39 huellas originales verificados.

Base/sinPadding/sinMargin/conjunta compilados físicamente con fuentes reales y omisiones exactas; conjunta solo después de pasar individuales. Cuatro pares por candidata:320×740 ES compacta Operación con scroll,390×844 ES compacta Marketing sin scroll,390×300 ZH ultra corto y640×320 ES compacta landscape, con cruce a641. Cero diferencias en métricas usadas: borde y cajas diálogo/panel/ficha, clips/scrim, scroll, teclado/último enlace y retorno;64 clics efectivos en los dos cierres reales, sin estilo de control presente. CDP observa caída de ambos ceros al reset global universal de autor en layer base, por encima de padding1em/margin:auto UA; no se decide por computed aislado.

Scanner canónico operativo medido92/0/2→90/0/2, dos bajas exclusivas y cero altas; sin crédito, cuota, excepción, catálogo ni autoridad. Paridad focal, no redundancia general ni cierre SDD/F9. Límites de zoom nativo, lector, touch físico, otros motores y auth/SSR permanecen. Sin instalación, servicios/DB, verify global, CI, PR/push/main/publicación. Evidencia reproducible y dictamen por sitio en handoff task_61503c284df4, para revisión de Dirección antes de integrar.


## Adenda focal task_5b0f02bc24b0 — esquina receptora de Cerrar superior

Baseaa49dca9a4960c632e9ebf4642be9b7a75f4ace9. Autorizada únicamente la regla .mobileControl:focus-visible { border-radius:0; } en StudioSidebar.module.css para corregir el punto318,43 que cae en ASIDE al recibir radio5 de :focus-visible global. Se conserva outline/color/grosor/offset, appearance, objetivos44 y retorno; no se modifica trigger, pie, tokens ni JS. Allowlist: ese CSS, esta adenda y .agents/handoffs/task_5b0f02bc24b0.md. Revisión A11Y-01/BTN-01/SGE-00 y banco offline base archivada/candidato físico con evidencias externas; resultados se registran al completar, sin autorización de cuota o publicación.

Resultado focal task_5b0f02bc24b0: candidato físico sin overrides recupera el primer toque318,43 en320ES/390ZH (ASIDE/no cierra en base → BUTTON/cierra en candidato), conserva outline blanco2px/offset-2, appearance:button, caja319×44, Tab/Escape/Enter y retorno enfocado visible. Malla18/19→19/19 en ambos casos;32 ensayos touch principales+4 mouse y4 cierres inferiores touch adicionales. Trigger/pie y geometría/scroll conservan paridad; radio trigger5px/pie7px intactos. Indicador del cierre enfocado muestreado en PNG≥10,91:1 y del pie≥17,93:1, con cuatro lados pintados y sin clip geométrico. Se conserva y reporta fallo preexistente del indicador blanco del trigger sobre fondo claro:1,04:1 en base y candidato, incluso al retornar; no se amplía el parche ni se declara aceptación integral.

Scanner provisional de bytes candidatos90/0/2→91/0/2: alta exclusiva610beba9fc6d0b4f9b5b90f3 (borderRadius0 de .mobileControl:focus-visible), cero bajas, sin crédito ni compensación por cuota; recibos definitivos enlazan SHA final. Catálogo60/30 previo permanece histórico sin revalidación después del CSS. Evidencia, capturas, contraste, decisión de ventana y límites en el handoff de esta tarea; sin auth/SSR, dispositivo físico, zoom/lector/otros motores ni release.


## Adenda focal task_f3e916aafa80 — contraste del disparador móvil

Base0f6db4ed87901d4c9136057e534cbc27f039e02b. Se autoriza solo foco local del disparador con --accion; texto local con --ink únicamente si la base del banco confirma incumplimiento4,5:1. Reutilizar tokens existentes de la superficie externa al panel navy, ambos temas, sin cambiar geometría/radio/tipo/posición ni comportamiento. Allowlist: StudioSidebar.module.css, esta adenda y .agents/handoffs/task_f3e916aafa80.md. Conservar Cerrar superior/inferior y primer toque de esquina; evidencia base roja/candidato físico y recibos externos, sin cuota/catálogo/release.

Resultado focal: --accion en .mobileTrigger:focus-visible y color local --ink en su regla móvil, este último aplicado únicamente después de8 capturas claras base con texto1,0438:1. Una sola ventana serial midió primero base320ES/390ZH en claro/oscuro, preservó sus rojos, y compiló el candidato físico dentro del mismo banco tras esa confirmación. Foco candidato mínimo7,3372:1 claro y7,1389:1 oscuro; texto normal mínimo15,7995:1 y14,7822:1 contra fondo compuesto observado fuera de los rects de glifos. Primer Tab y retorno Escape/touch conservan foco/contorno dentro del clip, radio5 y objetivo44.

Cuatro pares base/candidato,56 capturas completas (28 candidatas pasan);64 toques CDP superiores más8 de pie y8 mouse, Tab/Escape/Enter, primer cierre de esquina superior y paridad geométrica/scroll/de ambos cierres pasan. Cerrar superior conserva radio0/outline blanco; pie radio7, trigger radio5. Globals/locks iguales,76 inputs cotejados, sin overrides ni cambios JS/globales. Scanner working91/0/2→91/0/2 con cero altas/bajas; recibo definitivo sobre SHA final. Plugin derivado desactualizado queda informado. Sin cuota, catálogo, autoridad, baseline, release, instalación/servicios/DB/CI ni confirmación integral de otros dispositivos/motores/lector/zoom/auth. Evidencia y límites en handoff task_f3e916aafa80 para revisión de Dirección.

### Adenda focal F9 · separación de Contraer y tirador desktop (2026-11-27)

Task `task_5df940d6d848`. En la cabecera expandida de escritorio, `.desktopPanel .brandRowOpen` reserva `calc(var(--s-2) + var(--s-1))` al final de la fila. Los valores usados acreditados son8+4px en compacta y ultra: se conserva la reserva de la tira y se agrega separación positiva de4px. No cambia la tira de8px, los objetivos32/44, los literales inline width32/height32, gap8, handlers, foco blanco, pie ni móvil.

El candidato físico compilado desde fuente conserva Sidebar/Topbar/host y dobles existentes. Un Chromium offline serial registra153 muestras válidas, sin dobles clics inesperados: reproduce los tres fallos táctiles enfocados de base y sus homólogos interiores en la nueva caja cierran;64/64 gestos interiores (ratón/contacto CDP, fine/coarse,900 ultra/641 compacta, foco natural/secuencia Tab) cierran.12/12 arrastres desde191/192/195 persisten224 y recargan,4/4 resets recuperan248 sin preferencia, teclado/foco y pie en cuatro configuraciones y control móvil640 pasan. A sidebar200 el botón termina en187 y la tira comienza en191;248/280 conservan marca completa en las capturas. No se atribuye colapso recuperado a las antiguas coordenadas, que quedan fuera del botón.

Alcance focal: las coordenadas absolutas antiguas190.25/190.75 y el espacio nuevo se tocaron a altura media; los antiguos absolutos superior/inferior no se repitieron en candidato, aunque sus homólogos relativos sí. No se certifican dispositivo físico, todos los píxeles, zoom/lector, otros motores, SSR, auth o carga de rutas reales. Expediente externo `task_5df940d6d848`, recibos y límites en el handoff propio. El cambio de huella CSS afecta las fuentes ligadas del catálogo externo; este encargo no lo renueva, activa ni concede crédito. Revisión de Dirección previa a integración.

### Adenda focal F9 · omisión conjunta de dimensiones del botón de marca (2026-11-27)

Task `task_ef55da9befb8`, base `cc4a1596ea60ede3a2f534327388dfd23225c4ed`. Se retiran únicamente las líneas inline `width: 32,` y `height: 32,` del botón de marca Contraer. `.collapseControl` conserva los mínimos de ambos ejes por `--collapse-target`: 32px fine y44px coarse. El módulo CSS de la reparación de4px permanece idéntico por bytes; no hay regla sustitutiva, cambio de gap8, pie, móvil, handlers ni tokens.

Una tanda Chromium offline:107 muestras nuevas válidas,0 dobles clics inesperados y97 comparaciones con muestras archivadas del producto reparado (no se recuentan como nuevas).64/64 gestos interiores conservan recepción efectiva/colapso en900 ultra y641 compacta fine/coarse con/sin foco;12/12 arrastres desde191/192/195 persisten224 y recargan;4/4 resets recuperan248, teclado/pie en cuatro configuraciones y móvil640 pasan.12 montajes200/248/280 conservan marca/clip y cajas;16 capturas comparables son idénticas por bytes. Cuatro calibraciones separadas detectan por eje la reducción artificial a16px y restauran estilo y geometría antes de medir candidatos.

Se completan los tres absolutos pendientes en base reparada y candidato: (190.75,36), (190.75,11.5) y(190.75,39.5) quedan fuera del botón, llegan al tirador y no colapsan; no puntúan como botón recuperado. Sus homólogos relativos al borde nuevo sí conservan la recepción. Fuente, anclas UTF-8, scanner por SHA y catálogo externo existente con digest correcto se documentan en el expediente `task_ef55da9befb8`. Ninguna cuota, autoridad, baseline o manifiesto se cambia. Alcance: Chromium automatizado DPR1, ratón confiable y contacto CDP; no dispositivo físico, otros motores, zoom/lector, SSR/bootstrap, auth o navegación real. Dirección revisa el candidato antes de integrar.
### Adenda focal F9 · token del gap del expansor (2026-11-27)

Task `task_c754e8aca3bc`, base `eeaa1666419cca14d9f650adc645e73590cf772a`. Sólo el botón de grupo con `aria-controls="sidebar-group-…"` cambia `gap: 8` por `gap: "var(--s-2)"`, sin fallback. Es adopción de escala conservando8px; el gap8 del botón del pie y los demás sitios permanecen idénticos. `app/studio/tokens.css` define `--s-2: 8px` en raíz, sin override por tema/compacta/ultra; `studio.css` ya consume el token para gap. Sin CSS, handlers, clases, objetivos ni tokens modificados.

Una tanda Chromium offline de24 montajes (12 pares,36 estados), ambos temas, ramas móvil320/390/640 y desktop641/900, ES/ZH, raíz/compacta/ultra, grupo abierto/cerrado activo y cambio entre grupos. Conserva gap computado8px, rótulo/flecha/punto, cajas/clip, foco y expansión por teclado y60 entradas confiables de ratón/contacto CDP. Dos controles separados cambian temporalmente `--s-2` a24px sólo en el expansor: base conserva gap8, candidato consume24; estilo/restauración exactos antes de comparar y pie8 intacto. El comparador bruto rechaza la autoría inline esperada; el análisis posterior enumera todas las diferencias y sólo admite la sustitución autorizada con igualdad usada.

Límites explícitos: Cómoda se montó con atributo instrumental `comfortable`; se acredita la misma rama CSS raíz de Normal por auditoría de selectores/aplicador real, sin afirmar montaje exacto sin atributo ni flujo de preferencias. De24 parejas de capturas,23 son idénticas; una difiere en22 píxeles, delta máximo de canal6, sin diferencia medida de geometría/estilo usado y sin atribuir causa. Rótulos ZH reales, pero `html lang` del fixture permanece es. No se certifican dispositivo físico, otros motores, zoom/lector, SSR/auth, navegación o todos los píxeles. Evidencia, scanner por SHA, mismo catálogo sin edición y cierre en handoff propio; revisión de Dirección previa a integración, sin cuotas ni autoridad.
### Adenda focal F9 · objetivo de grupos en desktop coarse (2026-11-27)

Task `task_59aa04274a66`, base `b99b52f0c4a7bbe672a9c5e367786e9a6bb48f5e`. A11Y-01 §Objetivos táctiles y BTN-01 §7 establecen el estándar interno44×44 en touch; no se encontró excepción explícita de densidad para estos grupos. Bajo `@media (pointer: coarse)` se añade únicamente `.desktopPanel nav button[aria-controls] { min-height: 44px; }`. El selector corresponde a los cinco botones de grupo actuales, sin TSX/clase nueva, cambios de ancho, etiquetas, handlers, foco, enlaces o subgrupos. Viewport de escritorio no implica puntero fino.

Una tanda Chromium offline:20 montajes en10 pares y12 ensayos independientes de franja,0 inválidos. En641/900 coarse, Normal sin `data-density`, compacta/ultra, temas ES/ZH y sidebar200/248, los30 objetivos candidatos medidos pasan32→44px de alto con intersección efectiva44 y ancho superior a44. Centro/extremos de los cinco grupos,300 gestos y300 cierres por teclado preservan grupo meta, foco y vecino cerrado; cuatro toques en la franja nueva pasan de un vecino en base al grupo correcto en candidato. Los puntos antiguos de Comercial se documentan aparte porque su posición se desplaza. Scroll local y Tab llegan al último enlace, sin mover documento y con pie accesible en las ventanas cortas.

Fine641/900 y móvil320/640 conservan geometría, al igual que marca/Contraer/tira/pie en todos los pares y separación desktop4px. No se repite el banco integral de la reparación. CSS físico final compilado idéntico al medido; fuentes, anclas y recibos en `task_59aa04274a66`. La introducción necesaria F9 `5d4b943c79be8b3271643147` se informa sin ocultarla ni conceder crédito. El catálogo anterior queda sujeto al guard de fuentes, sin renovación. Alcance Chromium DPR1/escala1 con contacto CDP y ratón confiables, no dispositivo físico, zoom nativo/lector, otros motores, SSR/auth, navegación de rutas o conformidad integral. Dirección revisa antes de integrar.

### Ruta · foco al elegir una ciudad existente (task_783adacaa61d)

En origen, destino e intermedias, confirmar una opción existente aplica una sola selección, cierra la lista y devuelve el foco al botón que la abrió si sigue montado y habilitado. Tab continúa desde ese botón. Al salir por un control exterior, ese control conserva el foco. La búsqueda, la lectura completa de las opciones largas, el borrador de la ruta y el alta de ciudades conservan su comportamiento.

La única ruta de producto autorizada es `app/studio/(app)/admin/rutas/_components/CityPicker.tsx`. La aceptación compara el mismo RouteDrawer con datos ficticios a 320 y 541 px por teclado, puntero y contacto. Se verifica la identidad del disparador en el DOM, el valor del formulario y el control siguiente. El mínimo de ancho de la fila 17 sigue pendiente de atribución.

### Reparaci�n del editor Shipping Mark � task_8bc05effd9c7

Base exacta 1f784329937187e48b9fdabc79daa7e85c9a697e. Allowlist exclusiva: app/studio/(app)/clientes/_components/ShippingMarkChip.tsx, esta spec y .agents/handoffs/task_8bc05effd9c7.md. El m�nimo del wrapper pasa a min(340px, 100%): el panel conserva 340px cuando caben y se limita a la ficha en m�vil, independientemente del bot�n corto. Sin cambios de negocio, permisos, backend ni CopiarCodigo.

Cumplimiento focal VIS/A11Y: testigo rojo de 136,203px/client134/scroll163 en ambos viewports, candidato228px/client226/scroll226 a320 y340px/client338/scroll338 a1280. Campos y acciones dentro del panel y viewport antes de escribir y tras Tab; draft, Cancelar, Escape y reapertura pasan. Matriz36 pasa con lectura40 caracteres, historial y copia controlada exacta. Exceso global8px a320 preexistente conservado. F9 firmas92?91 y ocurrencias94?93, una baja minWidth0 sin altas, sin cuotas/cr�ditos/autoridad. Evidencia y l�mites en handoff propio; SDD general conserva estado.


### Enlaces de Configuración en el resumen de Clientes · task_f10aabe5697c

Sobre la base `7a0d5f97a4381d44e0764859f3816959cc650052`, la allowlist comprende `app/studio/(app)/clientes/_components/ClientDetailContent.tsx`, `app/studio/(app)/clientes/_components/ClientDetailContent.module.css`, esta spec y el handoff `.agents/handoffs/task_f10aabe5697c.md`. La clase local permite que los dos enlaces ocupen varias líneas dentro de sus tarjetas. Conservan el texto, el href, la altura mínima de 44 px y el comportamiento de foco de EnlacePestana. La verificación de identidad aparece para el registro por portal.

La comparación focal cubre 54 montajes entre base y candidato con las fuentes y la ruta directa reales, datos ficticios, tres anchos, tres densidades y las variantes sin asesor, con asesor y con verificación. A 320 px y densidad normal, el tamaño del documento pasó de 341 a 320 px en asesor y de 345 a 320 px con verificación. En compacta, con verificación, pasó de 321 a 320 px. La candidata tuvo desplazamiento global cero en sus 27 escenarios. Se comprobaron texto completo, foco visible, activación por Enter y puntero, foco en Configuración, desplazamiento local de pestañas y tres regresiones del editor y copia de la marca. Los modificadores se comprobaron en el contrato de eventos.

El control F9 sobre el commit entregado registró 94 firmas y 96 ocurrencias. La única alta es el ancho máximo del enlace, firma `f468f11bfb32aff6c309fe58`. Quedan cero créditos oficiales y dos obligaciones pendientes. El catálogo de ensayo cubre 63 de 96, con 33 pendientes. La SDD global sigue abierta.

### Tres límites de ancho de Clientes · task_c0f513d8deaf

Base exacta `6f9070a3fc778dfabf075396da5de62f6a6aaedc`, producto `f07357084d8fa12912b07e5159a0093e0d591832`. Allowlist: `ClientAccountHeader.module.css`, `ClientDetailContent.module.css` dentro de `app/studio/(app)/clientes/_components/`, esta adenda y `.agents/handoffs/task_c0f513d8deaf.md`.

Se retiran únicamente las firmas `f9fa32118ffea651c9dced79` (mínimo de tarjeta), `3976b642b354b8981b26381f` (mínimo de aviso) y `f468f11bfb32aff6c309fe58` (máximo de enlaces). Las omisiones individuales, restauraciones y combinación compilada mantienen paridad geométrica y textual con la base en 144 montajes: 320/641 px, tres vistas elegidas desde el selector real, cuenta multimoneda ancha, cliente eliminado y error. Moneda y cifra completas, avisos legibles y ambos enlaces con foco visible, Enter y clic. Calibraciones reversibles detectan ensanchamiento de tarjeta/aviso y encogimiento del enlace. Se elimina el bloque vacío de aviso; la clase se conserva en JSX y en `:not(.aviso)` como guarda de la tipografía de tarjetas.

Sin autoridad ni créditos oficiales, sin renovación de catálogo. Scanner canónico antes/después con inventario Git completo y rechazo del catálogo anterior por fuente CSS caducada conservado para reanclaje de Dirección. Evidencia externa propia `LOCALAPPDATA/DTD-rebrand-evidencia/task_c0f513d8deaf`. Alcance Chromium offline con dobles de datos/servicios, fuentes locales y shell real; sin SSR/autenticación, otros motores, zoom nativo o dispositivo físico. No cierra SDD global ni autoriza integración/publicación.

## Adenda focal task_467154873441 — cuatro anchos Shipping Mark

Base exacta 22e94df50f64f98227183bd6acdf74cecd4626f5. Allowlist exclusiva: `app/studio/(app)/clientes/_components/ShippingMarkChip.tsx`, esta adenda y `.agents/handoffs/task_467154873441.md`. Se retiran únicamente maxWidth100% del contenedor (96931e9eb379ab86247acc08), maxWidth100% del botón (643def21b246f7c5e6338599) y minWidth0 del historial inline (57260329f1002066419722f9). Se conservan literalmente minWidth min(340px,100%) del contenedor y maxWidth100% del diálogo (1cbc312ad4dce1cbee6f632a).

225 montajes offline con compilaciones físicas base/omisión individual/restauración: cinco configuraciones (320 normal/compacta/ultra,641 compacta,1280 normal), marca válida ficticia de8/40 caracteres, historial real de tres entradas y contador, editor sin historial con borrador/Cancelar/reapertura, lectura sola y deshabilitado. Cuatro calibraciones geométricas por sitio; en el máximo del contenedor la calibración requiere neutralizar temporalmente su mínimo dominante, contexto expresamente instrumental. Tres omisiones con paridad exacta; la del diálogo produce nueve diferencias y desborda a320. Restauraciones idénticas a base. Combinación final compilada:25 escenarios con paridad exacta y10 controles adicionales base/final con editor de marca40. Fuentes locales cargadas, CSS/consumidor reales, proveedor existente y lock idéntico sin instalación. Editor212/228/240px a320 según densidad y340px a641/escritorio, medidos antes y después de Tab; documento cabe sin scroll lateral. Copia controlada con error/manual/reintento/éxito exacto; no se envía formulario.

Scanner canónico importado directamente:7641→7638 entradas,91/93→88/90 firmas/ocurrencias introducidas, tres bajas count1 exclusivas y cero altas. Autoridad nula, cero créditos y dos obligaciones PENDIENTE. Catálogo externo bb5a77abae03dd44b98b6968c1bdb8eff7a9f16fa78dc642c2997b32772ba32f conserva bytes: ensayo64/29 antes,64/26 después; no se edita ni concede cuota. Testigo por firma del diálogo, procedencia, límites y scripts externos en LOCALAPPDATA/DTD-rebrand-evidencia/task_467154873441. Cumplimiento focal VIS-01/A11Y-01/FRM-01; no acredita WCAG integral, SSR/auth, backend, portapapeles del sistema, dispositivo físico, otros motores, lector o zoom nativo. SDD general permanece abierta; revisión del SHA por Dirección antes de integrar.

### Adenda focal � reflujo de cabecera Cotizador � task_02882855c655

Allowlist: presentaci�n de cabecera en app/studio/(app)/cotizador/[code]/page.tsx, esta adenda y .agents/handoffs/task_02882855c655.md. M�nimo de lectura adaptable del t�tulo y partici�n de palabras indivisibles conservan c�digo/cliente/estado sin solapes. Banco offline de Page async y layouts reales:34 pares a320/390/640/1280, Borrador/Rechazada, nombres ficticios v�lidos y zoom nativo200% del caso original;323?320 CSS px,0 solapes y0 rangos horizontales fuera de cajas del candidato. Paridad escritorio exacta en6 pares ordinarios; palabra indivisible cambia para corregir desborde. Desborde799px del Field inferior con palabra larga queda fuera de alcance. F9 operativo90 ocurrencias/88 firmas intacto, cero cr�ditos y dos obligaciones pendientes. Evidencia, fuentes, pruebas, fallos parciales y l�mites en handoff propio; no cierre global ni publicaci�n.

### Reflujo del valor Cliente en Cotizador · task_b53d388fe27e

Base exacta 06ea9ff8ffa97b1c2ca349c389f35a67fa860ac4. Allowlist: app/studio/(app)/cotizador/[code]/page.tsx, esta spec y .agents/handoffs/task_b53d388fe27e.md. Solo Cliente habilita partición anywhere en su valor; contrato, texto seleccionable, título aprobado y demás campos preservados.

60 montajes offline de página y layouts reales compilados con servicios ficticios: nombres normal, largo con espacios y 100 caracteres sin espacios; 320/390/640/1280, draft/rejected, además zoom nativo 200 % a320 CSS efectivos. Candidato sin desborde global ni rangos de valores fuera de cuadrícula; selección exacta, alineación de filas y foco Migas/siguiente acción preservados. Testigo causal reversible799→320→799; en escritorio las columnas recuperan460/460 aunque el documento base ya cabía. F9 focal conserva28 ocurrencias y firmas, sin altas, créditos ni cambios de autoridad. Evidencia, checks y límites en el handoff propio; verificación integral, integración y publicación por Dirección. SDD general permanece abierta.
# Adenda 2026-11-27 — detalle del Catálogo con Secciones

Candidata local task_1f507a67c40d: allowlist de presentación `app/studio/(app)/admin/agentes/[skillSlug]/page.tsx` y `SkillDetail.module.css`, más esta adenda y handoff propio. Preparación separada por merge normal de SDD-0708 hasta 92f9be00; no constituye aprobación de integración.

Aceptación focal: lectura íntegra de nombre, resumen, herramientas e instalación, controles y foco disponibles a 320/390, transición del marco, escritorio y zoom nativo 200 %. Se conserva tipografía; CSS local responde al ancho útil de la ficha. Contratos de datos y permisos intactos. Evidencia y límites en `.agents/handoffs/task_1f507a67c40d.md`; estado general del SDD sin cambio.

## Adenda 2026-11-27 — tres mínimos de Catálogo (task_c5a451a5f025)

Allowlist: únicamente `app/studio/(app)/admin/agentes/[skillSlug]/SkillDetail.module.css`, esta adenda y handoff propio. Se retiran los tres `min-width:0` de `.detail`, `.installCopy` y `.tool code`: 42 pares de producto compilado offline con datos Tracking Concierge, herramienta larga y sin herramientas conservaron texto, cajas, rangos y scroll; controles reversibles detectaron el desborde conocido. Teclado, instalación simulada y zoom nativo conservados. Oficial: 97 ocurrencias/95 firmas, cero créditos y dos obligaciones pendientes; ensayo con digest conocido: 65/32, dos PASO. Evidencia, límites y renovación pendiente de vigencia en `.agents/handoffs/task_c5a451a5f025.md`. No cierra SDD general ni autoriza integración/publicación.

## Adenda task_b48241c25a5b — Migas en cuatro consumidores actuales

Se conservan las cinco declaraciones de ancho de Migas y el mínimo vertical de 44 px. Se recompilaron las cuatro páginas sobre bb67caed11839a24f435fe17760b515e27113a39: 16 montajes, incluidos cuatro con zoom nativo 200 % y 320 CSS efectivos, sin scroll documental horizontal. Las calibraciones CSSOM restauradas no constituyen candidato físico de baja; quedan límites de extremos admitidos, máximos por rol, nombre accesible observado y navegación Next real. Ensayo vigente: 70 cubiertas/27 pendientes, digest 6f3570ece1b5f49f8d1c1b3f989981936ae81932262f2305d9cba1378dadf365; oficial 97 residuales, cero créditos y dos obligaciones pendientes. Producto, Admin, catálogo, scanner y baseline intactos. Evidencia y dictamen parcial en .agents/handoffs/task_b48241c25a5b.md; no cierra SDD general ni autoriza publicación.

## Adenda task_309a94c08aff — lectura y selección de códigos

Allowlist exacta: app/studio/(app)/tracking/[id]/_components/ShipmentHeader.tsx (solo minWidth del span shipment.code), app/studio/_components/ui/CopiarCodigo.tsx (solo minWidth del input readOnly), esta spec y .agents/handoffs/task_309a94c08aff.md. Se retiran ambas declaraciones tras 40 muestras físicas base/omisión y ocho comprobaciones de exposición: rangos de código/nombre, presupuestos de campo, foco por Tab, selección completa, extremos mediante scroll interno, recuperación ficticia y calibraciones2000px restauradas. Tracking combinado conserva geometría. Oficial92/90→90/88, cero créditos y dos obligaciones pendientes; catálogo de ensayo intacto con rechazo de fuente caducada. Evidencia externa por task, límites y dictámenes individuales en handoff. No cierra SDD general ni autoriza publicación.

### Adenda 2026-11-27 · task_25edd976bc3d · Envoltura de Copiar código

Se conservan por evidencia parcial las firmas 78aa9e880584357f51234838 y 8aa301dc1c6ae69bace75271. Base d4057e58: 60 muestras con variantes físicas individuales y 12 controles adicionales de Embarques; no cambian anchos usados de wrapper/campo. Factura omite dos componentes de controles y Clientes usa cuenta sin permiso, por lo que no se reclama redundancia universal. Cinco diferencias geométricas completas en Embarques quedan sin causa aislada. Producto y catálogo intactos, sin créditos ni autoridad. Detalle y límites: [.agents/handoffs/task_25edd976bc3d.md](../../../.agents/handoffs/task_25edd976bc3d.md). SDD general continúa abierta.


## Adenda 2026-11-27: acceso a la última fila de Almacén CN (task_ead90a65e906)

Base exacta c1c32d602e63e7e17c62bd759f2dbc2c24c187e6. Rama SoftAgentes/f9-almacen-ultima-fila-0688, owner/sesión 389d3544-6693-4bac-81b0-635256ead81b. Claim y guard verificados por separado con exit 0 antes de editar. Alcance: presentación y recepción de entrada; selección, permisos, confirmaciones y acciones conservados.

Allowlist exacta de esta adenda:
- app/studio/(app)/cn/_components/AlmacenCnClient.tsx
- app/studio/(app)/cn/_components/__tests__/AlmacenCnClient.seleccion.test.tsx (doble ResizeObserver necesario en JSDOM; sin atribuirle geometría)
- docs/specs/0688-rebrand-simetria-pantallas/spec.md
- .agents/handoffs/task_ead90a65e906.md

Se reemplaza la reserva constante de 96 por altura de borde medida con ResizeObserver más bottom computado. El observer se desconecta al desmontar. La guarda original conserva reserva durante pendiente/resultado y la elimina en cero sin pendiente ni feedback. Para ventanas cortas la barra tiene maxHeight calc(50dvh - 16px) y overflowY auto: conserva una zona de trabajo sobre ella y permite recorrer sus controles. No se mueven ni fuerzan barras en pruebas. No hay abstracciones globales ni CSS nuevo.

Banco serial offline externo propio: %LOCALAPPDATA%/DTD-rebrand-evidencia/task_ead90a65e906. Proveedor existente cn-despacho-resultados-en-curso, lock SHA256 faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d comprobado por builder, sin instalación. Fuentes físicas base/candidato/restauración, shell/CSS/fuentes reales; servidor, auth, DB, permisos, router y escrituras son dobles. Se corrigen en el montaje los dobles bulkChangeReceiptStatusAction y channel.unsubscribe. Fuentes compiladas con esbuild; sin servidor ni puertos. CSP y bloqueo de red, datos ficticios. No equivale a Next SSR, dispositivo físico ni aceptación humana.

| Ancho × alto | Barra antes/después | Fin casilla antes/después | Inicio barra | Reserva después | Ratón/toque después |
|---|---:|---:|---:|---:|---|
|320 × 844|277 / 277|631.03125 / 434.03125|551|293|INPUT, checked=false|
|390 × 844|277 / 277|631.03125 / 434.03125|551|293|INPUT, checked=false|
|1280 × 844|87 / 87|630.65625 / 623.65625|741|103|INPUT, checked=false|

results.json acredita diez muestras y cero errores de página/consola: base y restauración recuperan el bloqueo móvil, centro en DIV dentro de región y checked=true; escritorio funciona en las tres variantes. Cada receptor conserva isTrusted y closest(region), identidad WR-FICTICIO-34 y checked, cajas, foco/outline, documento y ancestros con scroll. Documento sin overflow horizontal (320/390/1280); la fila ancha requiere su desplazamiento horizontal local para Acciones. La casilla se alcanza también mediante Shift+Tab y Tab reales, distinguidos de la preparación programática inicial del fixture. Ratón por coordenada y CDP touchStart/touchEnd producen clic isTrusted=true.

A 320 × 360, barra 164 px entre y180 y344, reserva180. En extremo absoluto, casilla y47.03125–63.03125 da HEADER: no se presenta como centro libre. Scroll ordinario de -120 deja centro y175.03125 accesible y clic/toque INPUT desmarcan. short-actions.json acredita recorrido adicional de teclado a Acciones y rueda ordinaria: botón x255 y120.03125, 32×32, casilla y128.03125–144.03125; cabecera acaba en103 y barra empieza180. El hit pertenece al botón de esa fila y clic confiable llega a circle dentro de «Acciones de la recepción». La casilla está fuera de vista horizontal cuando se muestra la columna Acciones: son posiciones locales distintas, no ambos controles visibles a la vez. La barra no se desplaza para este resultado.

En ventana corta, Tab recorre seis controles desde el primero preparado por foco; cada centro pertenece a su botón y región. Clic confiable en último Cancelar elimina selección y barra (cero pendiente/cero feedback) mediante mecanismo real. También desmarcar la única fila devuelve reposo sin reserva. Pendiente con cero selección: barra 62.59375 móvil /42.296875 escritorio; resultado simulado: 63.875 móvil /48.9375 escritorio, reserva sigue su altura. Restaurar datos no borra feedback. No existe cierre espontáneo de ese resultado en cero y no se usa recarga para acreditarlo; queda como comportamiento previo fuera de alcance.

Intentos conservados: attempt1 con ensamblaje CSS duplicado (medidas no finales); attempt2 con fuentes corregidas y fallo de puntero sobre cabecera en ventana corta; attempt3 documenta apertura de búsqueda por ese toque y recuperación por Escape. Corrida final usa scroll normal para casilla y recorrido focal para Acciones, sin errores de los dos dobles. Se sustituyó imagen de marca por recurso inerte para evitar ruido CSP. Builders, scripts, entradas y manifiesto quedan externos; recibos anteriores intactos.

Validación focal: lint del componente y tsc --noEmit PASÓ; suite selección 28/28 PASÓ después de fallo inicial ResizeObserver no definido en JSDOM (doble añadido, no fallback de producto). docs:check, governance:check, components:check y sdd:check PASÓ, con colisiones históricas informativas. Compilación de tres variantes PASÓ. Verify integral, DB, push, PR y publicación DTD Cargo NO EJECUTADOS por alcance. Políticas A11Y-01/TBL-01: cumplimiento focal de entrada y scroll; no se declara cumplimiento global. Marca y componentes conservados; permisos, backend, confirmación y efectos de negocio no aplica al cambio. Scanner F9 y pin independiente se registran en scanner-final.json sobre SHA final, sin renovar catálogo ni autoridad y sin cerrar SDD-0688/F9 global.
