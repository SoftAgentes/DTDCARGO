# Handoff · task_f8c1f5cb4644 · SDD-0761

- **Fecha:** 2026-12-26
- **Owner / sesión:** Worker Orca `orca_session_id:50f90b84-7bb7-4533-9ee2-b6b8fc459fef`
- **Repositorio / worktree / rama / base:** SoftAgentes/DTDCARGO · `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/brill` · `SoftAgentes/feat-sdd-0761-buscador` · base `af67bd59d3443b6a78e69b0fa9c797912cb002a1` (origin/main vigente al iniciar).
- **Objetivo:** Buscador universal Ctrl+K (patrón SMART-BUSCADOR-01 con permisos y datos de DTD) y Centro de Reportes Memorizados (configuración sin cifras, período relativo recalculado al abrir).
- **SDD:** `docs/specs/0761-buscador-universal-y-memorizados/spec.md` (asignada por Dirección; `pnpm sdd:next` / `node scripts/next-number.mjs` colgó inventariando worktrees y se detuvo sin salida — fallo conocido ENOENT por worktree colgado; se usó 0761 sin inventar otro número).
- **Estado de tarea:** lista-para-revision (local, sin push/PR/merge/despliegue).
- **Versión diaria:** `2026.12.26.3` en `docs/actualizaciones/2026-12-26.json`.
- **Conflicto esperado de versiones diarias (se resuelve en integración):** el día `2026-12-26` tiene `.1` del rótulo (ya en `main` por PR #958), `.2` del catálogo (SDD-0760/feat-0760) y `.3` de esta rama (SDD-0761). Esta rama conserva `.3` sin renumerar; al integrar se fusionan las tres versiones ordenadas `.1`, `.2`, `.3` en el archivo del día y se mantiene un solo import en `lib/studio/actualizaciones/registro.ts`.

## Completado

- Buscador universal en `app/studio/_components/BuscadorUniversal.tsx`: botón Buscar en cabecera, Ctrl/Cmd+K, `/` fuera de campos, Escape, flechas, Inicio/Fin, Enter; búsqueda por descarte, sin acentos, por alias/códigos y resaltado; grupos Navegación, Registros autorizados, Reportes, Memorizados, Acciones permitidas y Recientes; foco atrapado/restaurado, ARIA combobox/listbox y panel adaptable a móvil/tablet.
- Índice permission-aware en `lib/studio/busqueda/indice.ts` con la matriz RBAC, scope, flags, overrides y grants; facetas de registros filtradas en servidor y descartadas en cliente; acciones solo las de Acciones rápidas permitidas; destinos reales sin mutaciones.
- Centro de Reportes Memorizados en `lib/studio/reportes-memorizados/**` y `app/studio/(app)/reportes-memorizados/**`: nombre, reporte base, período fijo/relativo, filtros, orden, columnas, agrupación, moneda y comparación; URL de apertura con período recalculado; vistas personales/compartidas con permisos; editar, duplicar, renombrar, eliminar (baja lógica), carpetas e historial con autor/fecha; favoritos y recientes separados.
- Contrato con el catálogo en `lib/studio/busqueda/contrato-catalogo.ts` (proveedor inyectable, sin editar `lib/studio/reportes/catalogo-reportes.ts`). Puntos de integración documentados en la spec §2: `app/studio/(app)/layout.tsx` y `app/studio/(app)/reportes-memorizados/page.tsx` cambian `CATALOGO_VACIO` por `{ listarReportes }` del catálogo real.
- Spec, versión diaria e import del día en `lib/studio/actualizaciones/registro.ts` (obligatorio por AGENTS.md), índice de specs regenerado.

## Correcciones de revisión (task_6a65c2c6fa9c)

1. **Permisos de dinero fail-closed (crítico):** alineé `lib/studio/busqueda/contrato-catalogo.ts` y `lib/studio/busqueda/indice.ts` con el contrato real leído en solo lectura de `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/arowana/lib/studio/reportes/catalogo-reportes.ts` (SDD-0760): `ReporteDef` con `area`, `tipo`, `permisos` (`reports` | `reports.lectura-dinero`), `descripcion?`, `palabrasClave?` y `metodologia?`; regla exacta `moduloReports = canAccessModule(role, reports, overrides, grants)` y `leeDinero = role === accounting || admin`, exigiendo `leeDinero` cuando el reporte pide `reports.lectura-dinero`. Un rol con grant de vista a Reportes pero sin lectura de dinero no ve reportes ni memorizados ni contenido de dinero en el buscador (antes `some()` con ids de módulo lo dejaba pasar). Se indexan también `descripcion` y `palabrasClave`. No edité el archivo del otro constructor. Regla documentada en la spec §2 y pruebas nuevas en `indice.test.ts` y `BuscadorUniversal.test.tsx`.
2. **Conflicto de versiones diarias:** documentado arriba, en la spec §2.1 y en este handoff (`.1` rótulo en main por PR #958, `.2` catálogo, `.3` propia; se resuelve en integración sin renumerar).
3. **Menores:** `app/studio/(app)/reportes-memorizados/page.tsx` usa nombre visible del perfil (o correo sin dominio como respaldo) en vez del UUID crudo para `autorNombre`; `ActorMemoria` incorpora `puedeEditar` y `almacen.ts`/`permisos.ts` validan creación, edición, duplicado, eliminación y carpetas con `puedeEditar` (misma regla de la UI); `actorDe` y la página exigen lectura de dinero para ver/editar memorizados.

## Validación

- `pnpm test lib/studio/busqueda lib/studio/reportes-memorizados "app/studio/(app)/reportes-memorizados" app/studio/_components/__tests__/BuscadorUniversal.test.tsx lib/studio/actualizaciones "app/studio/(app)/_components/__tests__" "app/studio/(app)/__tests__/paginas-con-gate-de-vista.test.ts" "app/studio/(app)/__tests__/pantallas-muestran-la-denegacion.test.tsx" app/studio/_components/__tests__/fechas-contract.test.ts app/studio/_components/__tests__/avisos-contract.test.ts` — **PASÓ** (18 archivos, 205 pruebas; 3 pruebas nuevas del caso de dinero fail-closed y edición).
- `pnpm typecheck` — **PASÓ**.
- `pnpm exec eslint` focal (archivos nuevos y modificados) — **PASÓ** (0 errores, 0 advertencias).
- `pnpm docs:check` — **PASÓ** (índice sincronizado con 739 specs).
- `pnpm sdd:check` — **PASÓ** (sin números repetidos).
- `pnpm governance:check` — **PASÓ** (29 políticas aprobadas, cápsula vigente).
- `pnpm components:check` — **PASÓ** (CMP-01 válido).
- `git diff --check` — **PASÓ**.
- `pnpm sdd:next` / `node scripts/next-number.mjs` — **NO EJECUTADO / COLGADO**: el inventario quedó en espera más de 60 s sin salida (fallo conocido de worktree colgado); se detuvo el proceso propio y se usó el número 0761 asignado por Dirección. No se creó reserva nueva.
- `pnpm verify` completo, build, e2e y suite Vitest completa — **NO EJECUTADO**: la tarea pide validación focal/local y prohíbe publicación; la suite amplia corre en CI. No se ejecutó `pnpm lint` global ni build para no gastar ni tocar entornos ajenos.

## Commits

- `0d5383d99` — implementación inicial de SDD-0761 (buscador universal y reportes memorizados).
- Commit local siguiente en `SoftAgentes/feat-sdd-0761-buscador` que contiene este documento y las correcciones de la revisión `task_6a65c2c6fa9c` (sin push). Hash final reportado en `worker_done`.

## Pendientes de esta tarea / integración

- Integrar el catálogo real cuando se fusione la rama del constructor del catálogo (`lib/studio/reportes/catalogo-reportes.ts`) cambiando `CATALOGO_VACIO` en los dos puntos de integración.
- Persistencia compartida entre usuarios/dispositivos: hoy el almacén es local por tenant detrás de `AlmacenMemorias`; requiere tabla/migración y queda fuera de alcance (sin OK nominal ni migración en esta tarea).
- Revisión independiente y verificación por Dirección; sin push ni PR.

## Fuera de alcance detectado

- `pnpm sdd:next` / `node scripts/next-number.mjs` quedó colgado inventariando worktrees (fallo conocido); no se tocó. Worktrees ajenos `hawksbill` y `grampus` no se interrumpieron.
- El catálogo de Reportes y `app/studio/(app)/reportes/**` pertenecen al otro constructor; no se editaron.
- Recomendaciones adicionales de AKX (alerta de reporte desactualizado, panel contextual de documentos/adjuntos, privacidad visual de valores, menú compacto) quedan solo como evaluación de brechas, fuera de esta entrega.

## Handoff a Dirección

- Rama local `SoftAgentes/feat-sdd-0761-buscador` lista para revisión y verificación independiente; sin respaldo remoto (no se hizo push por instrucción).
- Ownership de la sesión trabajadora: el worktree `brill` queda con los commits locales de esta tarea.
