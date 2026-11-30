# Handoff · SDD-0688 · Corte de Operación desde main (corte 14)

Fecha: 2026-11-30 · Worker (subagente) encargado por Dir_DTD · Estado: implementado, sin push ni PR.

- Worktree: `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a63a4705ee293d10b`
- Rama: `SoftAgentes/0688-operacion-desde-main`, creada desde `095d65206` (PR #828, base de paneles; contiene #822, #817 y #811-#813; no contiene #816).
- Fuente: cadena `5227e7bb2` (base `fc36b40c5`). Sin `fetch`.
- Spec: `docs/specs/0688-rebrand-simetria-pantallas/spec.md` §16.

## Hecho

Medido con `git diff --stat fc36b40c5 095d65206` sobre `embarques/`, `cn/`, `cola-qr/` y `despacho/`: **cero archivos cambiados por main**. La SDD-0713 (#811-#813) vive en `app/studio/practica/` y `lib/studio/practica/`; no hubo nada que conciliar en estos módulos. Dependencias compartidas comprobadas contra la base: `CopiarCodigo`, `EncabezadoPagina`, `TableFrame`, `SplitActionButton` idénticos a la punta; `DrawerShell` de la base es superconjunto (añade `initialFocusRef`; no trae la cesión de Escape a `shipping-mark`, que ningún archivo del corte usa); tokens `--panel-sm|md|lg` y `.studio-panel-medido` ya están.

Commits:
1. `fd3043cfb` Embarques: encabezado, «Copiar contenedor», grupos en `<table>` nativa, paneles `tamano="sm"` y `DrawerFooter`.
2. `ef88b3982` CN: `EncabezadoCn` con `EncabezadoPagina`; recepción `tamano="md"`, `DrawerFooter`, reflujo y cierre bloqueado durante el registro; tarifa `tamano="sm"`.
3. `9d04f4d6e` Cola QR y Despacho: nombres accesibles, estado mixto, `role="status"`, foco al limpiar, `Link` en enlaces internos.
4. (este commit) adenda §16 y handoff.

Ajustes a mano sobre la versión de la punta:
- Pruebas de Embarques `cajas-monto` y `facturar`: se trajo solo el cambio de estructura (`getByRole("table", { name: "Detalle por cliente" })` y casos nuevos); los montos vuelven a `$1,234.56` como en main.
- `embarques-grupos.css`: sin BOM. `cn-paneles.css`: una regla por línea.
- `NewReceiptDrawer.tsx`: se quitó `if (registroEnCurso.current) return;` (guarda de reentrada del envío); se conserva el bloqueo del cierre y `flushSync` del estado pendiente.
- `QrQueueClient.tsx`: solo los hunks de presentación (refs para foco, `aria-label`, `flexWrap`, `role="status"`, `selectAllRef`); `toggleSelectAll` usa `every()` para coincidir con la casilla de la tabla (solo selección, no ejecuta nada).
- `CreateOdDrawer.tsx`: solo `<a>` → `<Link prefetch={false}>`.

## Allowlist real

- `app/studio/(app)/embarques/_components/{EmbarquesClient.tsx, ShipmentDetailDrawer.tsx, AsistenteBorrado.tsx, embarques-grupos.css}`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.{abrir, adjuntos, contenedores, peso, cajas-monto, facturar, copia-contenedor, grupos-semantica}.test.tsx`
- `app/studio/(app)/cn/_components/{EncabezadoCn.tsx, NewReceiptDrawer.tsx, RateSnapshotDrawer.tsx, cn-paneles.css, NewReceiptDrawer.test.tsx, NewReceiptDrawer.cierre.test.tsx}`
- `app/studio/(app)/cola-qr/_components/{QrQueueTable.tsx, QrQueueClient.tsx}`
- `app/studio/(app)/despacho/page.tsx`, `app/studio/(app)/despacho/_components/{CreateOdDrawer.tsx, DispatchQueueTable.tsx}`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md` (§16) y este handoff

## Comprobaciones

| Comprobación | Estado |
|---|---|
| `pnpm install`, `pnpm verify`, build, vitest, lint, tipos | NO EJECUTADO (PC sin memoria y sin turno, por encargo; validación en CI) |
| `pnpm docs:check`, `pnpm sdd:check`, `pnpm governance:check` | NO EJECUTADO (misma razón) |
| Lectura de imports, props y mocks de cada archivo traído | PASÓ (revisión manual) |
| `main` no cambió los archivos del corte desde `fc36b40c5` | PASÓ (`git diff --stat`) |

## Pendientes de esta tarea

- Push y PR (no autorizados en el encargo). Carril: con revisión previa probable (toca paneles con envío y la barra por lote de Cola QR); lo decide `node scripts/carril.mjs`.
- CI verde en la cabeza.
- Riesgos para el CI: `NewReceiptDrawer.cierre.test.tsx` (18 casos con `SplitActionButton`, `DrawerShell` y `LocaleProvider` reales; sin la guarda de reentrada depende de que el split quede deshabilitado tras `flushSync`); `EmbarquesClient.encabezado-cliente.test.tsx` no se tocó y usa `getByRole("table")` dentro de la región (en la punta pasaba con el mismo código); contratos de conteo (`claridad-t5c`, `avisos-t4d`, `fechas`) no cambian sus cuentas según la lectura.
- Fichas CMP: `encabezado-pagina.json` y `copiar-codigo.json` no listan los nuevos consumidores (la lista no es exhaustiva; no se regeneró el registro).

## FUERA DE ALCANCE DETECTADO

- **Selección por lote acotada a lo visible** (cambia sobre qué filas corre la acción): `AlmacenCnClient.tsx` (`BulkBar`, selección por `scope`, resultado que sobrevive al filtro, guardas `busy`), `QrQueueClient.tsx` (alcance por filtros, cierre del panel sin selección), `DispatchClient.tsx` + `CreateOdDrawer.tsx` (la acción sube al cliente, valida el payload contra la selección, recorta cajas a `boxes_total`). Pruebas asociadas: `cn/_components/AlmacenCnClient.test.ts`, `cn/_components/__tests__/AlmacenCnClient.seleccion.test.tsx`, `cola-qr/_components/__tests__/seleccion-lote.test.tsx`, `despacho/_components/__tests__/DispatchClient.seleccion.test.tsx`. Merece corte propio con revisión previa.
- El «cajón móvil de Despacho» del encargo no aparece en la cadena como cambio de presentación: lo único del cajón es el resultado de la OD dentro y fuera de él, que va con el punto anterior.
- **SDD-0687:** `cn/_components/WarehouseKpis.tsx` (locale de `formatCbm`), montos con coma decimal en `EmbarquesClient.encabezado-cliente.test.tsx`, `RateSnapshotDrawer.test.tsx`, `ReceiptRateCell.test.tsx`, y `embarques/__tests__/facturar-exc0674-action.test.ts` (`total_original`, inexistente en la base).
- **Carga:** `embarques/loading.tsx`, `embarques/@ficha/loading.tsx`, `embarques/ficha-cliente/[markbox]/loading.tsx`, `cn/loading.tsx` (esperan a `PresentacionCarga` en el layout).
