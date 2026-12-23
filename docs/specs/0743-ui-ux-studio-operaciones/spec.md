---
sdd: "0743"
title: "Auditoría visual y UX de operaciones de Studio"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0603", "0688", "0689", "0714"]
confidencialidad: interno
---

# SDD-0743 - Auditoría visual y UX de operaciones de Studio

## Contexto

Sam pidió un chequeo general de UI y UX de la aplicación completa, sin detenerse,
para arreglar los temas que no están cuadrados gráficamente. Este corte cubre la
superficie de operaciones del Studio (embarques, tracking, almacenes, clientes,
documentos, TMS y rutas operativas/logísticas relacionadas) y es solo
presentación: no cambia consultas, acciones, RPC, permisos, datos ni contratos.

El banco de capturas se armó fuera del repositorio con componentes reales,
tokens reales y fixtures sintéticos (`@prueba.test`, nombres `Ficticio`, códigos
`DTD-0101`, sin PII ni producción), en escritorio 1440×900, tablet 768×1024 y
móvil 390×844 / 360×800. El detalle de cada ruta, defecto y prueba está abajo.

## Alcance

Solo presentación en:

- `app/studio/(app)/embarques/`
- `app/studio/(app)/tracking/`
- `app/studio/(app)/cn/` (Almacén CN)
- `app/studio/(app)/clientes/`
- `app/studio/(app)/documentos/`
- `app/studio/(app)/tms/`
- Rutas operativas/logísticas relacionadas: `app/studio/(app)/despacho/`,
  `app/studio/(app)/cola-qr/`, `app/studio/(app)/etiquetas/`,
  `app/studio/(app)/inventario/`, `app/studio/(app)/inspecciones/`,
  `app/studio/(app)/reclamos/`, `app/studio/(app)/naviera/`.

Componentes específicos de esas rutas y archivos CSS nuevos dentro de sus
`_components/`. No se tocó `app/studio/_components` compartido, layouts,
`globals`, `app/(public)`, `app/portal`, `app/m`, `components/` públicos, ni
rutas de administración/CRM/VE o financieras.

## Defectos encontrados y corregidos

| Ruta / pantalla | Defecto reproducido | Cambio | Prueba / evidencia |
|---|---|---|---|
| TMS · cabecera y pestañas | KPIs en 4 columnas fijas recortaban texto a 390/360 px; etiquetas como «Mantenimiento» y «Disponible» se cortaban | `TmsKpis.tsx` + `tms-paneles.css`: grilla adaptable 4 → 2 columnas desde 767 px | `TmsReflujo.test.tsx`; capturas `AFTER/final-tms-*` |
| TMS · Flota | Tabla en grilla fija sin scroll: a 768 px desaparecían Chofer, Km y Estado | `FleetTab.tsx`: región `Flota de camiones` enfocable con scroll horizontal propio y ancho mínimo 1070 px | `TmsReflujo.test.tsx`; `BEFORE/tms-fleet-*` vs `AFTER/after-tms-fleet-*` |
| TMS · Rutas | Tabla en grilla fija sin scroll: a 768 px se perdían Estado y el botón «Completar» | `RoutesTab.tsx`: región `Rutas de entrega` enfocable con scroll horizontal propio; `ConfirmDialog` fuera del scroll | `TmsReflujo.test.tsx`; capturas `tms-routes-*` |
| TMS · Incidencias y costos | Sin encabezados de columna; a 390 px se recortaban tipo, descripción, costo y estado; costo en `--warning` como texto chico | `IncidentsTab.tsx`: encabezados de columna, región desplazable propio y cifra de costo en tinta (`--ink`) | `TmsReflujo.test.tsx`; capturas `tms-incidents-*` |
| TMS · GPS Live | Grilla 1.6fr/1fr aplastada en móvil y alerta de flota desbordaba 8 px a 360 px | `GpsLiveTab.tsx`: grilla apilada bajo 900 px y texto de alerta con `min-width: 0` y quiebre seguro | `TmsReflujo.test.tsx`; capturas `before-tms-*` vs `after-tms-*` |
| TMS · drawers de camión/ruta | Fila de 3 campos numéricos recortaba el valor de capacidad a 360 px; fila distancia/ETA quedaba apretada | `TruckDrawer.tsx` / `RouteDrawer.tsx` + `tms-paneles.css`: grillas de campos apiladas bajo 430 px | `TmsReflujo.test.tsx`; capturas `tms-drawer-*` |
| Documentos · Hub | Grilla fija de 264 px + tabla sin scroll desbordaba 996 px a 390 y 1008 px a 768; columnas de la tabla se aplastaban; árbol con enlaces de 26 px; buscador sin etiqueta | `DocumentosHubClient.tsx` + `documentos-hub.css`: una columna bajo 1023 px, árbol en grilla y con alto máximo desplazable, tabla en región con scroll horizontal y ancho mínimo 860 px, `role=table/row/cell`, etiqueta sr-only, `title` en nombres y enlaces de 32 px; botón de historial con nombre accesible «Historial de versiones de …» | `DocumentosHubClient.reflujo.test.tsx`; capturas `BEFORE/before-documentos-*` vs `AFTER/final-documentos-*` |
| Documentos · botón Historial | El `aria-label` decía «Ver versiones de …» y no contenía la etiqueta visible «Historial» (WCAG 2.5.3) | `aria-label` pasa a «Historial de versiones de {nombre}»; prueba exige `/Historial/` y el texto visible | `DocumentosHubClient.reflujo.test.tsx` (caso actualizado) |
| Almacén CN · tabla | Tabla densa de 12 columnas con `overflow: hidden` recortaba columnas y acciones en tablet/móvil; checkbox de 16 px; «Sin tarifa» de 23 px; marca huérfana larga se montaba sobre Proveedor CN | `AlmacenCnClient.tsx` + `cn-paneles.css` + `ReceiptRateCell.tsx`: región con scroll horizontal propio, columnas ajustadas (mínimo 1280 px), checkbox dentro de label de 32 px, celda de huérfana con `min-width: 0`/truncado y botón de tarifa con alto mínimo 32 px | `AlmacenCnClient.reflujo.test.tsx`; `BEFORE/before-cn-*` vs `AFTER/final-cn-*` |
| Almacén CN · menú de acciones | Menú `position: absolute` dentro de la tabla/card con `overflow: hidden` quedaba recortado al abrir en filas bajas; a zoom 200 % o alturas cortas podía salirse del viewport y el scroll del propio panel lo cerraba | `ReceiptRowActions.tsx`: menú en portal (`position: fixed`) con ancho acotado al viewport (`min(natural, vw − 16)`), margen horizontal de 8 px, lado arriba/abajo según altura medida/estimada, `maxHeight` igual al espacio libre del lado elegido, `overscroll-behavior: contain`; el listener de scroll ignora los eventos originados dentro del menú y sigue cerrando con scroll externo, clic fuera y Escape; Escape devuelve el foco al botón disparador de forma síncrona | `AlmacenCnClient.reflujo.test.tsx`, `ReceiptRowActions.test.tsx` y `ReceiptRowActions.geometria.test.tsx`; capturas `AFTER/review-cn-menu-*` a 180×400 (equivalente a zoom 200 %), 360×800 y 390×844 |
| Clientes · drawer (GPS) | En 390/360 px el texto de «Ubicación GPS» quedaba en columna de una palabra y los botones se montaban encima; el CSS `.studio-client-gps` no estaba conectado | `ClientDrawer.tsx` + `clientes-paneles.css`: clases `studio-client-gps-head` / `-actions`, apilado por container query ≤460 px y botones en fila propia | `clientes-reflujo.test.tsx`; `BEFORE/before-cliente-drawer-*` vs `AFTER/final-cliente-drawer-*` |
| Clientes · direcciones | Acciones de texto «Predeterminar», «Eliminar» y «+ Agregar dirección» medían 13–14 px de alto | `DeliveryAddressesCard.tsx`: `inline-flex`, alto mínimo 32 px y padding lateral | `clientes-reflujo.test.tsx`; capturas `direcciones-*` |
| Embarques · detalle | Enlaces de cliente y monto en tabla medían 17 px de alto; el scroll horizontal del detalle no era alcanzable por teclado | `EmbarquesClient.tsx`: región `Detalle por cliente` enfocable (`tabIndex=0`) y `.emb-cliente-link` / `.emb-doc-link` con alto mínimo 32 px | `embarques-reflujo.test.ts`; capturas `embarques-*` |
| Tracking · portada | Grilla de dos columnas con `1fr` a secas: el min-content de los hitos (6 × 96 px) ensanchaba la columna a 594 px y la página desbordaba a 606 px en móvil | `BuscadorTracking.tsx`: regla local bajo 1100 px con `grid-template-columns: minmax(0, 1fr)` | Capturas `BEFORE/before-tracking-*` vs `AFTER/final-tracking-*`; `tracking-reflujo.test.tsx` |
| Tracking · mapa | «SURAMÉRICA» y «La Guaira» se cortaban en el borde derecho del SVG | `MapaPacifico.tsx`: anclaje `end` para Suramérica y anclaje centrado sobre el puerto para La Guaira | `tracking-reflujo.test.tsx`; capturas `tracking-*` |
| Tracking · lista sin contenedor | Buscador local sin etiqueta accesible | `ActiveShipmentList.tsx`: `aria-label="Buscar embarque"` | `tracking-reflujo.test.tsx` |
| Tracking · alta de envío | Grillas de dos columnas apretadas en móvil; CTA en mayúsculas y avisos de cliente con colores semánticos como texto chico; la guía del asistente seguía nombrando «CREAR ENVÍO» | `CreateShipmentForm.tsx` + `create-shipment.css`: grillas apiladas ≤560 px, padding de formulario reducido, avisos en tinta y CTA «Crear envío» / «Creando…»; `lib/studio/asistente/contenido/guias/shipments.ts` actualiza el paso a «Crear envío» sin cambiar comportamiento | `tracking-reflujo.test.tsx`, `guia-shipments-texto.test.ts`; capturas `tracking-detalle-*` |
| Tracking · cambiar destino | Scrim con `rgba` inline en vez del token; pie sin reflujo | `ChangeDestinationModal.tsx`: `var(--scrim)` y pie con `flex-wrap` | Revisión de código; pendiente captura del modal en el banco |
| Despacho · cola y dashboard | KPIs de 6/5 columnas fijas, columna lateral fija de 360 px y dashboard 1.4fr/1fr sin reflujo; barra de filtros sin `flex-wrap` | `DispatchKpis.tsx`, `DispatchClient.tsx`, `DispatchDashboardClient.tsx`, `DispatchQueueTable.tsx` + `despacho-paneles.css`: grillas adaptables (3 → 2 columnas), una columna bajo 1100 px, filtros con salto de línea y región desplazable en la cola | `operaciones-relacionadas-reflujo.test.ts`; revisión estática (sin captura BEFORE/AFTER propia) |
| Cola QR | KPIs en 4 columnas fijas; tabla sin región enfocable; la región enfocable no mostraba foco visible | `QrQueueKpis.tsx`, `QrQueueClient.tsx`, `QrQueueTable.tsx` + `cola-qr-paneles.css`: 2 columnas en móvil, región desplazable `.qr-table-scroll` con `:focus-visible` de 2 px en `var(--accion)` y offset −2 px | `operaciones-relacionadas-reflujo.test.ts`, `QrQueueTable.foco.test.tsx`; captura `AFTER/review-qr-focus-*` (outline 2 px `rgb(127,170,240)` en oscuro) |
| Inventario · WMS | KPIs y tarjetas CN en columnas fijas; tabla de stock sin scroll horizontal; porcentaje de ocupación en color semántico como texto chico | `InventarioClient.tsx` + `inventario-paneles.css`: grillas adaptables, tabla en región con scroll y ancho mínimo 900 px, porcentaje en tinta | `operaciones-relacionadas-reflujo.test.ts`; revisión estática |
| Inspecciones | KPIs en 4 columnas fijas; tabla sin scroll horizontal | `InspeccionesClient.tsx` + `inspecciones-paneles.css`: KPIs 2 columnas en móvil y tabla en región desplazable | `operaciones-relacionadas-reflujo.test.ts`; revisión estática |
| Reclamos | KPIs en 4 columnas fijas | `ReclamosClient.tsx` + `reclamos-paneles.css`: 2 columnas en móvil | `operaciones-relacionadas-reflujo.test.ts`; revisión estática |
| Etiquetas CN · generador | Layout de 360 px + 1fr sin media query; configuración sticky y vista previa se salían en móvil | `LabelGeneratorClient.tsx` + `etiquetas-paneles.css`: una columna bajo 900 px, configuración estática y encabezado con salto de línea | `operaciones-relacionadas-reflujo.test.ts`; revisión estática |
| Naviera · consolidación | Grilla lateral fija de 320 px; tablas con celdas en grilla sin región desplazable; barras CBM/peso en 2 columnas fijas; el estado vacío y el pie heredaban `min-width: 920px` dentro del contenedor; el botón «Ir a consolidación →» de Carga suelta quedaba al final del scroll horizontal | `NavieraClient.tsx` + `naviera-paneles.css`: una columna bajo 900 px, `TableShell` con `minWidth` opcional (`null` = tarjeta sin scroll ni región para el estado vacío; 680 px cuando hay ítems) y prop `footer` fuera de la región con scroll; Carga suelta usa `minWidth={620}` y pie `.nv-table-footer` con salto de línea; contenedor con `min-width: 0; max-width: 100%`, `TableShell` medido en prueba DOM y `nv-metrics-grid` apilable | `operaciones-relacionadas-reflujo.test.ts`, `NavieraTableShell.test.tsx`; capturas `AFTER/review-naviera-empty-*` (sin desborde a 390/360) y `AFTER/review-naviera-loose-*` (botón visible sin scroll horizontal) |
| Almacén CN · barra de filtros | A 180×400 la barra imponía `minWidth: 240` y campos sin encogerse (`flex: 0 0 180/220 px`), desbordando la página a 252/180 | `AlmacenCnClient.tsx`: los tres contenedores de filtro usan `min-width: 0; max-width: 100%` y `flex-shrink: 1`, sin ancho mínimo fijo | `AlmacenCnClient.reflujo.test.tsx`; captura `AFTER/review-cn-menu-*` (180×400) |

## No entra

- Lógica de negocio, consultas, server actions, RPC, permisos, RLS, migraciones,
  datos de clientes o montos.
- Rediseño visual, nuevas librerías, nuevos tokens o cambios de copy fuera de los
  CTA corregidos a sentence case.
- `app/studio/_components` compartido, layout/globals, sitio público, portal,
  móvil, Back, administración, CRM, VE, facturación, tesorería, reportes, gastos,
  cobranzas y contabilidad.
- Entrada de versionado diario: la instrucción del encargo pide que Dirección
  asigne el correlativo al integrar; el handoff lo registra.

## Fuera de alcance detectado (sin tocar)

- `TruckDrawer.tsx`, `DriverDrawer.tsx` y `RouteDrawer.tsx` usan inputs nativos
  `type="date"` / `type="datetime-local"` en vez de `<DateField>` (SDD-0660).
  Están en la lista congelada de `fechas-contract.test.ts` (archivo compartido
  fuera de esta superficie); se reporta para el corte de esa deuda.
- `ShipmentDocsPanel.tsx` conserva el `<input type="file">` nativo, que muestra
  «Choose File / No file chosen» en navegador no localizado; cambiarlo a un
  selector con copy propio queda para el corte de formularios.
- `RulesClient` (Despacho › Reglas) mantiene grillas internas de 180px/1fr y
  scoreboard `auto 1fr auto`; no se levantó captura de esa pantalla en este corte.
- Rutas `/studio/almacen` y `/studio/oficina` no existen como módulos propios en
  `app/studio/(app)`; lo más cercano es `inventario` (Almacén/WMS) y
  `admin/oficina-virtual` (administración, excluida de esta superficie).
- `Dispatcher`/cabecera del Studio, modales compartidos, sidebar y topbar son
  compartidos (SDD-0742) o propios de otra superficie (SDD-0741/0744).
- En el viewport extremo 180×400 de CN queda un desborde de página 208/180
  originado por el botón de acción compartido de `<Aviso>` («Ver contenedores en
  camino», 188 px): `app/studio/_components/ui/Aviso.tsx:100-107` y
  `app/studio/studio.css:2808-2811` (`.studio-aviso-accion { flex-shrink: 0 }`).
  Es shell compartido fuera de la allowlist; se reporta sin taparlo. La barra de
  filtros propia ya no contribuye al desborde (252 → 208) y a 360/390 la página
  no desborda (`360/360`, `390/390`).

## Versión diaria

- `docs/actualizaciones/2026-12-23.json`: `2026.12.23.3` para SDD-0743 / PR #941;
  se conservan `2026.12.23.1` (#940) y `2026.12.23.2` (#939). El registro
  estático vive en `lib/studio/actualizaciones/registro.ts`. Las pruebas de menú
  y sección usan localizadores por fila (`li` del cambio) dentro del `tabpanel`.

## Evidencia de capturas

- Banco local fuera del repositorio: `ui0743-audit/out/preview.html`
  (`C:\Users\hailu\AppData\Local\Temp\opencode\ui0743-audit`), armado con
  esbuild y los componentes reales; capturas BEFORE en `shots/BEFORE/` y AFTER en
  `shots/AFTER/` (mismo directorio temporal, fuera de git).
- Viewports: 1440×900, 768×1024, 390×844 y 360×800; temas oscuro y claro en la
  primera pasada.
- Sin PII: todos los datos del banco son sintéticos (`@prueba.test`, `DTD-0101`,
  «Cliente Ficticio», etc.). No se conectó Supabase ni producción.

## Pruebas de regresión añadidas

- `app/studio/(app)/tms/_components/__tests__/TmsReflujo.test.tsx`
- `app/studio/(app)/documentos/_components/__tests__/DocumentosHubClient.reflujo.test.tsx`
- `app/studio/(app)/cn/_components/__tests__/AlmacenCnClient.reflujo.test.tsx`
- `app/studio/(app)/tracking/__tests__/tracking-reflujo.test.tsx`
- `app/studio/(app)/clientes/_components/__tests__/clientes-reflujo.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/embarques-reflujo.test.ts`
- `app/studio/(app)/despacho/_components/__tests__/operaciones-relacionadas-reflujo.test.ts`
- `app/studio/(app)/cn/_components/ReceiptRowActions.test.tsx` (caso de menú
  actualizado a portal fijo y apertura hacia arriba).

## Allowlist

- `app/studio/(app)/embarques/_components/EmbarquesClient.tsx`
- `app/studio/(app)/embarques/_components/__tests__/embarques-reflujo.test.ts` (nuevo)
- `app/studio/(app)/tracking/_components/{ActiveShipmentList.tsx,BuscadorTracking.tsx,MapaPacifico.tsx}`
- `app/studio/(app)/tracking/[id]/_components/ChangeDestinationModal.tsx`
- `app/studio/(app)/tracking/nuevo/_components/CreateShipmentForm.tsx`
- `app/studio/(app)/tracking/nuevo/_components/create-shipment.css` (nuevo)
- `app/studio/(app)/tracking/__tests__/tracking-reflujo.test.tsx` (nuevo)
- `app/studio/(app)/cn/_components/{AlmacenCnClient.tsx,ReceiptRateCell.tsx,ReceiptRowActions.tsx,cn-paneles.css}`
- `app/studio/(app)/cn/_components/ReceiptRowActions.test.tsx`
- `app/studio/(app)/cn/_components/__tests__/AlmacenCnClient.reflujo.test.tsx` (nuevo)
- `app/studio/(app)/cn/_components/__tests__/ReceiptRowActions.geometria.test.tsx` (nuevo, revisión #941)
- `app/studio/(app)/cola-qr/_components/__tests__/QrQueueTable.foco.test.tsx` (nuevo, revisión #941)
- `app/studio/(app)/naviera/_components/__tests__/NavieraTableShell.test.tsx` (nuevo, revisión #941)
- `lib/studio/asistente/contenido/guias/shipments.ts` (solo copy, revisión #941)
- `lib/studio/asistente/contenido/__tests__/guia-shipments-texto.test.ts` (nuevo, revisión #941)
- `app/studio/(app)/clientes/_components/{ClientDrawer.tsx,DeliveryAddressesCard.tsx,clientes-paneles.css}`
- `app/studio/(app)/clientes/_components/__tests__/clientes-reflujo.test.tsx` (nuevo)
- `app/studio/(app)/documentos/_components/{DocumentosHubClient.tsx,documentos-hub.css}` (CSS nuevo)
- `app/studio/(app)/documentos/_components/__tests__/DocumentosHubClient.reflujo.test.tsx` (nuevo)
- `app/studio/(app)/tms/_components/{TmsKpis.tsx,TmsClient.tsx,FleetTab.tsx,RoutesTab.tsx,IncidentsTab.tsx,GpsLiveTab.tsx,TruckDrawer.tsx,RouteDrawer.tsx,tms-paneles.css}` (CSS nuevo)
- `app/studio/(app)/tms/_components/__tests__/TmsReflujo.test.tsx` (nuevo)
- `app/studio/(app)/despacho/_components/{DispatchKpis.tsx,DispatchClient.tsx,DispatchQueueTable.tsx,despacho-paneles.css}` (CSS nuevo)
- `app/studio/(app)/despacho/dashboard/_components/DispatchDashboardClient.tsx`
- `app/studio/(app)/despacho/_components/__tests__/operaciones-relacionadas-reflujo.test.ts` (nuevo)
- `app/studio/(app)/cola-qr/_components/{QrQueueClient.tsx,QrQueueKpis.tsx,QrQueueTable.tsx,cola-qr-paneles.css}` (CSS nuevo)
- `app/studio/(app)/etiquetas/_components/{LabelGeneratorClient.tsx,etiquetas-paneles.css}` (CSS nuevo)
- `app/studio/(app)/inventario/_components/{InventarioClient.tsx,inventario-paneles.css}` (CSS nuevo)
- `app/studio/(app)/inspecciones/_components/{InspeccionesClient.tsx,inspecciones-paneles.css}` (CSS nuevo)
- `app/studio/(app)/reclamos/_components/{ReclamosClient.tsx,reclamos-paneles.css}` (CSS nuevo)
- `app/studio/(app)/naviera/_components/{NavieraClient.tsx,naviera-paneles.css}` (CSS nuevo)
- `docs/actualizaciones/2026-12-23.json` (versión diaria `2026.12.23.3`; conserva `.1` de #940 y `.2` de #939)
- `lib/studio/actualizaciones/registro.ts` (import estático del día nuevo)
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` (espera el día 2026-12-23 como el más reciente y conserva las aserciones del 2026-12-22)
- `app/studio/_components/wiring/__tests__/{UltimasActualizaciones.test.tsx,UltimasActualizaciones.menu.test.tsx}` (aserciones de fila dentro del tabpanel para `.1`, `.2` y `.3`)
- `docs/specs/0743-ui-ux-studio-operaciones/spec.md`, `docs/specs/README.md`
- `.agents/handoffs/task_3511c7542139.md`

## Criterios de aceptación

1. Toda pantalla de la superficie tiene captura BEFORE/AFTER o queda declarada
   como revisión estática/no disponible, con motivo.
2. No hay desborde horizontal de documento en 360×800, 390×844, 768×1024 ni
   1440×900 en las pantallas capturadas.
3. Las tablas densas que no caben usan una región enfocable con scroll propio y
   conservan todas sus columnas y acciones accesibles.
4. Los controles de las pantallas capturadas mantienen alto táctil ≥32 px y los
   buscadores que dependían de placeholder tienen etiqueta accesible.
5. Las pruebas focales, `docs:check`, `sdd:check` y el lint/typecheck de lo tocado
   pasan en el turno de validación; CI queda verde en la PR.
6. No se tocó lógica de negocio, datos, permisos ni superficie fuera de la
   allowlist.
