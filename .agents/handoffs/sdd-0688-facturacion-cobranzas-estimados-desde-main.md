# Handoff · SDD-0688 · Facturación, Cobranzas y Estimados desde main

Fecha: 2026-11-30 · Encargo: Dir_DTD · Rama: `SoftAgentes/0688-facturacion-cobranzas-estimados-desde-main` desde `origin/main` `04fb54a58` (sin fetch).

## Qué entra

- `app/studio/(app)/facturacion/[code]/page.tsx`: `Migas` («Facturación / código») sustituye «Volver al listado» (F16, de `60c44a869`); `CopiarCodigo` del código de la factura y `overflowWrap: "anywhere"` en ese código (F17, neto de `4b4b59722` + `4a2ee7230`). Aplicado a mano: los hunks de la cadena venían sobre la versión 0687 del archivo.
- `app/studio/_components/__tests__/claridad-t5e-contract.test.ts`: el contrato de «volver» se adapta como en la cadena (miga de la factura y 44 px en `Migas.module.css`); Reportes conserva la comprobación anterior.
- Adenda §26 en `docs/specs/0688-rebrand-simetria-pantallas/spec.md`.

## Clasificación

Commits de la cadena (`fc36b40c5..5227e7bb2`) sobre los tres módulos: 26.
- Presentación 0688 traída: 3 (`60c44a869`, `4b4b59722`, `4a2ee7230`), solo la parte de Facturación.
- Ya en main: Estimados (`2f2a4a804`, `ca27a594b`, miga de `60c44a869`).
- SDD-0687 por rótulo: 12 commits. Rotulados 0688 pero de cifras: `ee5141c83`, `ba222c747`.
- Fase 18: `62b01c266`, `90f6b0109`, `6e10647eb`, y la prueba `c80cde253`.
- Carga: `28e43e459` (`loading.tsx`); `510011e6c` y `0c84e9dd8` se anulan entre sí en los `layout.tsx`.
- Cobranzas: nada que traer.

`main` no cambió Facturación ni Cobranzas después de `fc36b40c5`; solo `cotizador/[code]/page.tsx` (#826).

## Evidencia

- `pnpm verify`, vitest, build: NO EJECUTADO (PC sin turno, por encargo). Validación: CI.
- Revisión manual: `Migas` y `CopiarCodigo` usados con sus props reales de main (`padre`/`actual`; `codigo`/`tipo="factura"`). `Link` sigue en uso en la página. Los conteos de `claridad-t5e` (aviso/rol/vivo) no cambian: el `role="status"` vive dentro de `CopiarCodigo`, no en la página. El mutante de `kpi-cifra-en-tinta` no toca las líneas editadas.

## Pendientes de esta tarea

- Push y PR (no autorizados en el encargo). Carril: revisión previa (`facturacion/`).
- A11Y: recorrido visual claro/oscuro del detalle de factura.

## FUERA DE ALCANCE DETECTADO

- La cadena trae `detalle-cifras.test.tsx` y `cifras-humanas.test.tsx` rotuladas 0688: deben ir con el corte de la 0687.
- La spec en main termina en §24; el encargo pidió §26 (se asume §25 reservada en otra rama).
