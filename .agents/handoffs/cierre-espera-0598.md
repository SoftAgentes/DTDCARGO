# Cierre de espera de 0598

- Fecha: 2026-12-21.
- Owner: Worker `ses_d68446662ffeSeQTYeM0JCegCd`.
- Worktree: `C:\Users\hailu\Desktop\Developer\DTD-worktrees\cierre-espera-0598`.
- Rama: `codex/cierre-espera-0598`.
- Base: `origin/main` en `fd52c040d4c3b74c961ddc5efe895b3d903eb98e` (merge de la PR #911).
- Estado de tarea: lista-para-revision.
- SDD relacionada: [0718-facturar-con-previsualizacion](../../docs/specs/0718-facturar-con-previsualizacion/spec.md); no se crea una SDD nueva para este cierre operativo.

## OBJETIVO ORIGINAL

Retirar del repositorio la espera de `0598_catalogo_productos_servicios`, ya aplicada y verificada en producción, sellar su hash con las herramientas del proyecto, adaptar las pruebas y dejar constancia documental del apply y de la publicación web.

## Aceptación

1. La espera y las declaraciones de símbolos de 0598 quedan retiradas por `retirar-espera.mjs`; el `.sql` permanece intacto.
2. `supabase/migrations.lock.json` contiene el sello MD5 verificado `183557c7d83171b45f30d84126b2ce78`.
3. Las pruebas que afirmaban la espera comprueban el estado aplicado/sellado.
4. La spec y el handoff de la PR registran apply y publicación con su evidencia.
5. Pasan las validaciones focales y los gates locales solicitados, o sus límites quedan registrados explícitamente.
6. La rama y la PR quedan publicadas para revisión, sin merge ni auto-merge.

## Alcance

- Salida generada por `infra/ops/migraciones/retirar-espera.mjs` para 0598.
- Pruebas de espera/degradación vinculadas con 0598, catálogo y facturación.
- `docs/specs/0718-facturar-con-previsualizacion/spec.md`.
- `.agents/handoffs/cambios-crm-operacion.md`, si existe en la base.
- Este handoff.

No se modifica `supabase/migrations/0598_catalogo_productos_servicios.sql`, no se ejecuta SQL, no se consulta ni escribe producción y no se tocan otros worktrees.

## Evidencia recibida del Director

- Apply: 2026-12-21T08:29:18Z, COMMIT con fila del ledger; una fila de `0598_catalogo_productos_servicios`, MD5 `183557c7d83171b45f30d84126b2ce78`, 3211 bytes y cuerpos vivos iguales al archivo.
- Evidencia del apply en el VPS: `/srv/ops/evidencias/apply-0598-dtd-cargo-20261221T082918Z`.
- Paquete preparado desde `802d56c17149ecb3bfeda6dc2bb75296f79e450e`; blob `c16ec34484cd2a22355cce659b8dc1cc539c2ad4`; MD5 de `aplicar.sql` `d73a36d6372f64ffa16ec007b3330549`.
- PostgREST recargado mediante SIGUSR1.
- Publicación web: 2026-12-21T08:31:45Z, `fd52c040d4c3b74c961ddc5efe895b3d903eb98e`; prueba rápida 14 PASÓ · 0 FALLÓ; evidencia `/srv/ops/evidencias/publicar-web-20261221T083145Z-publicar-fd52c040`.

Estos hechos son evidencia verificada y transmitida por el Director; este Worker no los vuelve a comprobar contra producción.

## Dependencias y permisos

- Depende de la PR #911 ya fusionada y del apply/publicación arriba descritos; ambos estaban completos al iniciar.
- Autorizados: commits selectivos, `git push -u origin codex/cierre-espera-0598` y apertura de la PR.
- No autorizados: merge, auto-merge, despliegue, apply de SQL ni acceso a producción.

## COMPLETADO

- `retirar-espera.mjs` retiró la espera del baseline y una declaración de símbolos; selló 0598 con MD5 `183557c7d83171b45f30d84126b2ce78`, SHA-256 `604c8250aaeeadc2b9d4ab89573d4445704e34c0212add886cb7442843ae5ac2` y 3211 bytes. `revisarAMano` quedó vacío.
- La búsqueda complementaria no encontró pruebas que afirmaran todavía la espera de 0598. Se amplió `lib/studio/__tests__/catalogo-venta.migration.test.ts` para comprobar el estado aplicado: sin espera ni degradación y con sello exacto.
- La spec 0718 y `.agents/handoffs/cambios-crm-operacion.md` registran merge, apply, recarga de PostgREST, publicación y evidencia.
- El SQL permanece intacto. Su identidad local medida coincide con la paquetería recibida: blob `c16ec34484cd2a22355cce659b8dc1cc539c2ad4`, MD5 y bytes verificados.

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| `pnpm install --frozen-lockfile` | **PASÓ** — lockfile sin cambios; 817 paquetes reutilizados |
| `node scripts/migrations-lock.mjs` | **PASÓ** — 572 selladas (la mayor: 0598), 0 esperas sin sellar, 0 nuevas sin sellar |
| `node scripts/check-pending-migration-symbols.mjs` | **PASÓ** — 0 ROJO · 0 AMARILLO declarado |
| `node scripts/build-docs-index.mjs --check` | **PASÓ** — índice sincronizado con 701 specs |
| `node scripts/check-numbering.mjs` | **PASÓ** — 701 specs y 572 migraciones; sin números repetidos; conserva avisos históricos ya aplicados |
| `git diff --check` | **PASÓ** |
| SQL intacto (`git diff --exit-code -- supabase/migrations/0598_catalogo_productos_servicios.sql`) | **PASÓ** — sin diff |
| Identidad local del SQL (blob, MD5, SHA-256 y bytes) | **PASÓ** — coincide con la evidencia recibida |
| `pnpm test lib/studio/__tests__/catalogo-venta.migration.test.ts` | **PASÓ** — 1 archivo, 2 pruebas |
| `pnpm exec eslint lib/studio/__tests__/catalogo-venta.migration.test.ts` | **PASÓ** — código de salida 0 |
| `node scripts/tests/migrations-lock.node.mjs` | **PASÓ** — 23 pass · 0 fail |
| `pnpm exec tsc --noEmit` | **PASÓ** — código de salida 0, sin diagnósticos |
| `pnpm verify` completo | **NO EJECUTADO** — el encargo pide validación focal de cierre; no hay cambios de producto ni de SQL y no se autorizó ninguna operación sobre producción |
| SQL en producción y publicación web | **NO EJECUTADO por este Worker** — el Director ya aportó la evidencia verificada; no se repitieron operaciones productivas |

## COMMITS

- Commit que contiene este documento: `chore(db): cerrar la espera de 0598 con sello verificado`.

## PR / BRANCH

- Rama: `codex/cierre-espera-0598`, base `main` en `fd52c040d4c3b74c961ddc5efe895b3d903eb98e`.
- Worktree: `C:\Users\hailu\Desktop\Developer\DTD-worktrees\cierre-espera-0598`.
- PR pendiente de apertura al momento del commit; la URL y la cabeza final se entregan al Director y quedan en el cuerpo de la PR.

## PENDIENTES DE ESTA TAREA

Revisión independiente, CI verde e integración por el Director. Este Worker no fusiona ni activa auto-merge. La escritura local queda completa; la publicación de la rama y la apertura de la PR se realizan inmediatamente después del commit que contiene este documento.

## FUERA DE ALCANCE DETECTADO

Ninguno. No se detectaron otras esperas ni degradaciones pendientes: ambos inventarios quedaron vacíos.

## HANDOFF AL DIRECTOR

Integrar la PR de cierre por el carril con revisión previa que corresponde a `supabase/` y facturación, con revisión independiente y CI verde sobre la cabeza exacta. La migración y la web de la PR #911 ya están en producción; este cambio solo cierra el inventario y la documentación. No requiere apply, recarga ni publicación adicional por sí mismo. Ownership todavía retenido por el Worker hasta terminar la entrega.
