# Entrega local de Contabilidad y Gastos

## OBJETIVO ORIGINAL

Preparar una rama de revisión desde `origin/main` `884b55288534cfc45f7fbaeafab848bc19821bff` con el código y las pruebas aceptados, en un worktree aislado.

## COMPLETADO

- «Por contabilizar» muestra gastos activos sin asiento vivo y los incluye en el CSV del mismo diagnóstico. El cruce conserva el alcance visible para la sesión y exige que el asiento corresponda al gasto y su tenant. El enlace abre Gastos con el código, mes de Caracas y alcance `shipment` o `external`.
- Se conservó la prueba de créditos y débitos de la tira de saldos. Los siete archivos de código y pruebas se trasladaron mediante un diff selectivo y conservan los bytes revisados. Este documento es el único handoff que se incorpora con el delta.

### Allowlist

- `app/studio/(app)/contabilidad/__tests__/conciliacion-saldos.test.tsx`
- `app/studio/(app)/contabilidad/__tests__/por-contabilizar.test.tsx`
- `app/studio/(app)/contabilidad/_components/PorContabilizarTab.tsx`
- `lib/studio/accounting/__tests__/libro-control-queries.test.ts`
- `lib/studio/accounting/__tests__/libro-control.test.ts`
- `lib/studio/accounting/libro-control-queries.ts`
- `lib/studio/accounting/libro-control.ts`
- `.agents/handoffs/contabilidad-gastos-revision.md`

## VALIDACIÓN

- **PASÓ** la instalación desde la caché local con lockfile congelado y sin red.
- **PASÓ** la suite focal, 290 casos en 8 archivos. Abarca el cruce, el CSV, el enlace de ambos alcances, la frontera del mes de Caracas y la cobertura previa de conciliación.
- **PASÓ** el contrato del servidor local `deny-only`, 14 casos. La prueba comprueba HTTP 503 para Auth y PostgREST. Los casos focales usan dobles y filas ficticias.
- **PASÓ** `typecheck`, lint focal, `docs:check` y `git diff --check`.
- **PASÓ** la comparación SHA-256 de los siete archivos entre worktrees y la comparación de blobs Git contra el delta revisado. El delta parte directamente de la base indicada. Los tres commits de trabajo anteriores carecen de relación de ancestro con la nueva cabeza.
- **NO VERIFICADO** el recorrido autenticado Contabilidad → Por contabilizar → Gastos. El arnés local encontrado solo ofrece el servidor `deny-only`. No se detectó Docker en Windows ni un Supabase escuchando en los puertos locales esperados. El recorrido requiere Supabase local con Auth y PostgREST, el esquema de Studio, una identidad ficticia con acceso a Contabilidad y Gastos y un gasto de prueba visible para esa identidad. [Arnés E2E](../../e2e/README.md) · [Servidor sintético](../../scripts/e2e/supabase-deny-server.mjs) · [Fixture autenticado de Gastos](../../e2e/gastos-expense-void.spec.ts#L4)

## COMMITS

Un commit local con los siete archivos revisados y este handoff. Su único padre es el SHA de base indicado.

## PR / BRANCH

`contabilidad-gastos-revision`, disponible en el worktree local del mismo nombre.

## PENDIENTES DE ESTA TAREA

El recorrido autenticado queda pendiente de una instancia local con los datos ficticios indicados.

## FUERA DE ALCANCE DETECTADO

Pruebas de RLS real, infraestructura externa y publicación.

## HANDOFF AL DIRECTOR

El punto de partida para revisar o integrar el delta es la rama local `contabilidad-gastos-revision`. La auditoría cubre el único commit nuevo y su conjunto exacto de rutas.
