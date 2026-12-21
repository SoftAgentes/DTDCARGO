# Handoff · SDD-0727 · Catálogo de productos y servicios estilo QuickBooks en Inventario

Sesión SoftAgentes en `cambios-2` (análisis y carga autorizada) y worktree propio
`../catalogo-items-0726`, rama `SoftAgentes/0726-catalogo-items-qbo`, base `main` 9d35851e5.
Spec: `docs/specs/0727-catalogo-items-qbo/spec.md`.

Renumerada de SDD-0726 a SDD-0727 el 2026-12-21: la PR #920 (merge 769397455) ocupó
SDD-0726 con «Precio editable por carga al facturar». Esta rama se fusionó con
`origin/main` 769397455 sin reescribir la migración 0600; el slice 1 convive con el
precio editable de SDD-0726 (incluido `precioManual: false` al elegir ítem). El motivo
obligatorio del precio manual, `porcentaje` y `recargo` quedan para el slice 2.

## Lo que pidió Sam (2026-12-21, feedback sobre /studio/facturacion/F-2026-0001)

Ver los productos y servicios de QuickBooks Online, cruzarlos con el ERP y cargarlos con
su aprobación; y llevar el módulo completo estilo QBO a Inventario: ventana de creación,
productos/servicios/mercancía, unidades, lógicas de cobro (porcentaje, valor que se suma
a otro valor, mínimo de carga del SmallBox), «se vende / se compra / ambos» (CBM es compra
y venta cuando transporta un tercero), comentario extra y venta sin precio establecido.

## Hecho y verificado

1. **Lectura del QBO real** por RustDesk + Orca computer use (con OK de Sam para controlar
   la ventana): Inventario → Productos y servicios. 14 ítems activos + 1 eliminado, todos
   tipo Servicio. Fichas leídas una a una en modo lectura; el único formulario de edición
   abierto (BODEGAJE) se cerró con «Cancelar». Nada se creó, editó ni eliminó en QBO.
2. **Match**: `invoice_catalog` de producción estaba vacía (0 filas). Las cuentas 4.1.1,
   4.1.2, 4.1.3, 4.1.4, 4.3.1, 4.3.2, 4.3.3, 4.4, 4.5 y 4.9 existen y son postables.
3. **Carga autorizada en producción (OK nominal de Sam, MARITIMO-CBM confirmado en $800/m³)**:
   cinco INSERT por SQL en `invoice_catalog`, leídos de vuelta correctamente:
   MARITIMO-CBM (Flete, m³, 800 USD, 4.1.1), SMALL-BOX (Servicio, servicio, 50, 4.1.1),
   PESO-EXTRA (Servicio, kg, 1, 4.5), BODEGAJE (Servicio, día, 2, 4.3.3) y VISA-CN
   (Servicio, servicio, 300, 4.5). `created_by` = 83c98d22-ea54-4d7a-b10f-a23098a2edbe
   (usuario admin más antiguo del tenant; no había sesión de Sam en una escritura SQL).
   No se creó DESCUENTO, SALDO INICIAL, SALDO INICIAL-EMPLEADOS ni PAGO A PROVEEDOR.
4. **Slice 1 implementado en la rama**: migración 0600 (ficha completa: descripciones,
   comentario, vende/compra, costo con cuenta de gasto, proveedor, Mercancía y
   desactivación; UPDATE por columnas, sin DELETE; misma regla de cuentas en alta y en
   edición), página `/studio/inventario/catalogo` con lista, filtros, alta, edición y
   activar/desactivar, enlaces desde Inventario y desde el selector de la factura, y el
   selector de Facturación filtrando `sells` e ítems activos.

## Pendiente de esta tarea

- **Aplicar 0600 en producción**: requiere OK nominal de Sam con el runbook, ANTES de
  publicar este código (el selector de Facturación y la página leen las columnas nuevas).
  Está declarada en `migrations-baseline.json > pendingBelowCutoff`.
- **La PR #921 NO debe fusionarse** hasta que Sam dé su OK nominal y se aplique 0600 con
  el runbook; además va por **carril con revisión previa** (revisión independiente
  APPROVED + CI verde en la cabeza exacta). No hay merge hecho por esta sesión.
- Slice 2: `price_mode` fijo/editable con **motivo obligatorio** sobre el precio editable
  de SDD-0726, `porcentaje` y `recargo`, mínimo de carga del SmallBox como regla,
  unidades ampliadas y `validar-items-venta.ts`.
- Slice 3: asiento por línea con la cuenta del ítem (hoy todo a 4.5), fondos de terceros
  (IMP-ADUANA-CN con la contadora), reporte «Ventas por producto/servicio» y costing con
  el costo del ítem.
- Lote B de QBO pendiente por precio variable: COMPRA-ASISTIDA (4 %), COMISION-ENVIO,
  INSPECCION, REGISTRO-MARCA, FLETE-INTERNO-CN e IMP-ADUANA-CN.

## FUERA DE ALCANCE DETECTADO

- `invoice-posting.ts` sigue acreditando todo a 4.5: sin P&L por servicio desde el libro.
- No hay página pública de tarifas del catálogo ni importación masiva desde QBO.

## Validación

### Preparación de la PR #921 tras fusionar origin/main 769397455 (SDD-0727)

- Se fusionó `origin/main` (769397455, PR #920) en la rama de la PR; se regeneró
  `docs/specs/README.md` con `pnpm docs:index` y se reconcilió
  `lib/studio/rbac-actions-guard.test.ts` a 535 acciones, 95 archivos, 62 exactos y 33
  con prefijo, conservando el test del catálogo.
- `SelectorItem.tsx` conserva ambos comportamientos: `precioManual: false` al elegir
  ítem (SDD-0726) y el enlace «Administrar catálogo» con unidad por defecto `servicio`
  (SDD-0727).
- PASÓ `pnpm docs:check` (índice sincronizado con 708 specs) y PASÓ `pnpm sdd:check`
  (numbering sin números repetidos).
- PASÓ `pnpm eslint` de los 11 archivos TS/TSX tocados por la PR (exit 0, sin hallazgos).
- PASÓ `pnpm vitest run` focal de `catalogo-ficha`, `catalogo-items-qbo.migration`,
  `catalogo-venta`, `catalogo-venta.migration`, `SelectorItem`, `rbac-actions-guard`,
  `invoice-types` y `tarifa-volumen`: 8 archivos, 618 pruebas. PASÓ además
  `InvoiceDrawer.conserva-embarque` y `EmbarquesClient.facturar`: 2 archivos, 45 pruebas.
- No se corrió `pnpm verify` completo en esta preparación (no solicitado).

### Validación previa de la rama (antes de la fusión con main)

- PASÓ `pnpm vitest run` de `catalogo-ficha`, `catalogo-items-qbo.migration`,
  `catalogo-venta`, `catalogo-venta.migration`, `SelectorItem` y `rbac-actions-guard`
  (este último con el inventario actualizado a 95 archivos y 534 acciones).
- PASÓ `pnpm typecheck` y `pnpm eslint` de los archivos tocados.
- PASÓ `pnpm docs:check`, `pnpm sdd:check`, `pnpm governance:check`.
- `pnpm verify` completo: FALLÓ en dos pasos por carga de la máquina, sin relación con el
  cambio. `harness`: falló la prueba de tiempo `scripts/tests/verify-watchdog.node.mjs`
  («una salida que gotea sin terminar se corta por el límite total»); repetida sola dio
  15/15 PASÓ. `test`: timeouts en `oficina-despachador`, `oficina-paso3b`,
  `solo-superadmin-crea-admin`, `correo-comprobacion` y `cobro-manual-perfil`; repetidas
  solas dieron PASÓ. Quedó una de `crm-carga-kommo.migration.test.ts` que falla porque
  `bash` en esta máquina es el stub de WindowsApps (status 127), ajeno al cambio.
- Pasos de verify comprobados por separado: lint, rsc-boundary, typecheck, edge-functions,
  docs:check, numbering, feature-constants, components:check y governance:check PASÓ.
  `pending-migration-symbols` OK con la espera declarada en
  `pending-migration-symbol-declarations.json`. `migrations-applied` SKIP (sin credenciales
  en el worktree). `sql-tests` y `schema-rebuild` SKIP (Docker no disponible). `build` PASÓ.
  `e2e` y `/ui-check`: NO EJECUTADO en esta sesión (sin entorno e2e y skill no disponible).
- Producción: lecturas y los cinco INSERT verificados con su lectura de vuelta. QuickBooks
  sin cambios. Sin secretos en el repo ni en los archivos de trabajo (SQL en carpeta temporal).
