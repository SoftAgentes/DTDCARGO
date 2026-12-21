# Handoff · SDD-0688 corte 13 · Proveedores, CRM, Dashboard y Club

Rama `SoftAgentes/0688-proveedores-crm-club-desde-main`, desde `8d9e834f7` + merge de `27d762aea`. Origen: punta `5227e7bb2` (base `fc36b40c5`). Allowlist real: adenda §19 de la spec 0688.

## Hecho
- Paneles con `tamano`, formularios y rejillas adaptables, tabla de packing con región desplazable, encabezado del CRM con `EncabezadoPagina`, rastro de fila del Club por URL.
- Conflicto de `tokens.css` resuelto con el bloque de #817 (`--panel-sm/md/lg`, sin duplicar).

## Validación
NO EJECUTADO: install, verify, build ni vitest (PC con poca memoria, sin turno). Validación pendiente en el CI de la PR.

## Pendientes de esta tarea
- Abrir PR cuando #822 y #817 estén fusionadas (o apilada sobre ellas).

## FUERA DE ALCANCE DETECTADO
- `proveedores/actions.ts` + protocolo de guardado incierto en `SupplierDrawer` y sus pruebas `borrador`/`transporte` (tocan escritura): corte propio con revisión previa.
- `DrawerFooter` con `primaryAction` en `ProviderLinkDrawer` y `ScorecardTab`: requiere esa prop en `DrawerShell`.
- Cifras 0687 en CRM (`formatAnnualUsd(…, "es-VE")`, `billingStatus(…, fmtNumeroPantalla)`) y pruebas `annual-billing`: van con el corte del núcleo de cifras.
- `loading.tsx` de CRM y Dashboard: junto al envoltorio de `PresentacionCarga` en el layout.
- `dashboard-enlaces-existen.test.ts` y la ruta comodín: no se tocan.

## Impacto documental
Adenda §19 de la spec 0688. Sin cambios en índice de specs.
