# Handoff · SDD-0759 · Número de embarque como rótulo único del contenedor

Fecha: 2026-12-26 · Rama: `SoftAgentes/fix-rescate-rotulo-unificado` · Worktree: `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/hawksbill` · Base: `origin/main` (`af67bd59d`) · Estado: implementación local, sin PR ni publicación.

## Resultado

- Se agregó `rotuloDeContenedor` como regla compartida: servicios de embarques → modalidad de notas → ISO → `Contenedor sin número`; nunca cae a `DTD-CONSOL-NNNN` ni al UUID.
- Embarques, Tracking, Almacén China, Naviera, cobertura, Costing, Gastos, Tesorería, P&L y Aging usan el rótulo visible `DDP NN`, `FCL NN` o `Contenedor NN`.
- Se retiró la ref interna de cabeceras, selectores, confirmaciones, avisos, CSV, PDF, XLSX y nombres de archivo. `ref` e `id` se conservan solo para lógica, URL, filtros y relaciones.
- En los 6 archivos MIXTO se conservó lo vigente de `origin/main` (SDD-0748 a SDD-0757: reportes financieros, ventas, gastos, compras, saldos y unificación) y se agregó el rótulo; los módulos nuevos `compras.ts`, `gastos.ts` y `ventas.ts` ahora pasan los embarques al índice compartido y muestran el rótulo en sus opciones de filtro.
- No hubo migraciones, escrituras, cambios de permisos, fórmulas, montos ni asignaciones. No se leyeron filas productivas ni se copiaron secretos o datos reales.
- Allowlist exacta: [SDD-0759 §6](../../docs/specs/0759-rotulo-contenedor-unificado/spec.md#6-allowlist-exacta).
- Versión visible registrada: `2026.12.26.1` en `docs/actualizaciones/2026-12-26.json`, `pr: null` hasta que exista PR.

## Rescate y respaldo

- Checkout original `rotulo-contenedor-0748` preservado intacto en `a3c077076c2ef1943426356fa6440fb0dfe75c1d`, con sus 58 entradas (56 modificados + 2 untracked).
- Respaldo verificado en `C:/Users/hailu/AppData/Local/dtd-backups/rotulo-unificado-20261226/`: 58 archivos con estructura de rutas y SHA256 comprobado contra origen, `diff.patch` y `manifest.json` (`manifest.json` SHA256 `1131fc4968da98cb0240f405a8507f33c9bf28d305e5847e73e25917a09fa0f9`, `diff.patch` SHA256 `6db2f629e1ec898b541f2a7aa7d3c836672d7c86ad878745d8a7b2363e832e2c`).
- Número SDD obtenido con el inventario del repo: `node scripts/next-number.mjs` → `1277 refs + worktrees; spec siguiente: 0759; migración siguiente: 0606` (la 0758 está reservada en otra rama; no se inventó número). La corrida requirió crear temporalmente tres directorios de worktrees huérfanos que el inventario intenta leer y borrarlos de nuevo al terminar, sin tocar metadatos de git ni borrar worktrees.
- Se portaron los deltas sobre `af67bd59d`; solo 6 archivos tenían cambios de main desde la base y se resolvieron a mano o por parche parcial conservando el contenido vigente.

## Evidencia local

| Comprobación | Resultado | Evidencia observada |
|---|---|---|
| Respaldo previo | PASÓ | 58/58 archivos copiados con SHA256 igual al origen; `diff.patch` y `manifest.json` escritos. |
| Dependencias | PASÓ | `pnpm` instaló desde lockfile congelado: 817 paquetes reutilizados, lockfile sin cambios. |
| Número SDD | PASÓ | Inventario: spec siguiente `0759`, migración siguiente `0606`. |
| Pruebas focales (23 archivos) | PASÓ | 291 pruebas pasaron; incluye Embarques, Tracking, Almacén CN, Naviera, Cobertura, Costing, Gastos, Tesorería, contables y actualizaciones. |
| Reportes contables (completos) | PASÓ | 24 archivos, 274 pruebas. |
| TypeScript | PASÓ | `pnpm typecheck` sin errores. |
| ESLint focal | PASÓ | `pnpm exec eslint` sobre los archivos `.ts/.tsx` tocados, sin errores ni salida. |
| SDD | PASÓ | `pnpm sdd:check`: 739 specs, 579 migraciones, sin números repetidos (choques históricos en prod se conservan). |
| Índice documental | PASÓ | `pnpm docs:index` y `pnpm docs:check`: 739 specs sincronizadas. |
| Gobernanza | PASÓ | `pnpm governance:check`: 29 políticas, cápsula vigente. |
| Diff whitespace | PASÓ | `git diff --check` sin hallazgos. |
| `pnpm verify` completo | FALLÓ | Ver detalle abajo. Pasos OK: lint, rsc-boundary, typecheck, edge-functions, feature-constants, components:check, governance:check, numbering, docs:check, harness, e2e y build. El paso `test` falló en la primera corrida; el único fallo atribuible al cambio (asertión vieja en `EmbarquesClient.copia-contenedor.test.tsx`) se corrigió y pasó en la corrida focal posterior. Quedaron fallos por tiempos agotados/cuelgue de entorno en pruebas ajenas y 3 pasos críticos omitidos. |
| Pruebas de navegador sintéticas | PASÓ (vía verify) | Playwright e2e: 241 passed, 20 skipped, 6 flaky reintentadas y en verde; ningún spec apunta al rótulo de contenedor en Studio. |

Detalle de `pnpm verify`: paso `test` con timeout/cuelgue de fork en `infra/ops/tests/migraciones.test.mjs` (bash colgado; se cortó el proceso hijo para destrabar) y timeouts en pruebas ajenas por carga de la máquina (`PackingListProductsStep`, `crm-carga-kommo.migration`, `financiero-china-rls.migration`, `conservar-lo-escrito`, contratos de color/KPI, `cobro-manual-perfil`, `correo-comprobacion`, entre otras). Pasos críticos omitidos: `migrations-applied` (sin `.env.local`/credenciales Supabase), `sql-tests` y `schema-rebuild` (Docker no disponible). No se aplicaron migraciones ni se tocó producción. El build dejó cambios transitorios en `AGENTS.md` por aviso de Next.js; se revirtió `AGENTS.md` para no incluirlo.

Las pruebas usan fixtures sintéticos. No constituyen evidencia de navegador real, producción, RLS productiva ni datos del DDP 64/FCL 63 reales.

## Decisiones y límites

- `mixto` se presenta como DDP cuando no hay filas de servicios cargadas, porque el cargador lo usa para contenedores con carga puerta a puerta; con filas disponibles, la regla existente de SDD-0643 manda.
- La ausencia de número DTD no se reemplaza por el correlativo de consolidación: se usa ISO y, si tampoco existe, `Contenedor sin número`.
- La etiqueta corta del mapa ya no deriva números del final de `ref`.
- La palabra «consolidación» permanece cuando nombra el proceso o servicio logístico; no se hizo un reemplazo masivo de vocabulario comercial.
- No se crearon columnas persistentes `numero_dtd`/`modalidad`: la dependencia existente de las notas queda documentada como mejora futura.
- Los reportes nuevos de main (`compras.ts`, `gastos.ts`, `ventas.ts`) y sus pruebas se adaptaron al nuevo contrato de rótulo; `saldos-queries.test.ts` y `ventas.test.ts` se actualizaron solo por el rótulo esperado.

## Pendientes de esta tarea

- Revisión independiente de Dirección sobre el diff y la allowlist.
- Si se publica la rama y se crea la PR, completar `pr` en `docs/actualizaciones/2026-12-26.json` y en este handoff.

## FUERA DE ALCANCE DETECTADO

- Fallos intermitentes por timeout y cuelgue del runner de pruebas en pruebas ajenas al cambio; conviene correr la suite completa en una máquina con menos carga o en CI.
- `migrations-applied`, `sql-tests` y `schema-rebuild` quedaron sin medir por falta de credenciales Supabase y Docker en este entorno.
- La inferencia desde `consolidations.notes` sigue siendo frágil para contenedores creados manualmente sin modalidad/número; una columna estructurada requiere otra SDD y migración aprobada.
