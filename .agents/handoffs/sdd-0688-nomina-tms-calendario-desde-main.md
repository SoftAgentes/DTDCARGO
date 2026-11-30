# sdd-0688-nomina-tms-calendario-desde-main — corte 15 del rescate del rebrand

## OBJETIVO ORIGINAL
Encargo del Director (Dir_DTD), 2026-11-30: corte 15 «SDD-0688 · Nómina, TMS y Calendario», solo presentación de la 0688 (encabezados, `Campo`, `tamano`, reflujo), desde `095d65206` (#828). Frontera: Nómina mezcla 0688 y 0687; aquí solo la 0688.

- Worktree: `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a99589150cbac9784`.
- Rama: `SoftAgentes/0688-nomina-tms-calendario-desde-main`. Sin fetch, push ni PR.
- Método: parches por commit de la 0688 de la cadena (`17884a303`, `23f451a76`), el diff de la punta en `tms/_components` (`372b34c8b` y `681bd3741`) y en `calendario` (`c4db5c22e`); la base no cambió estos archivos desde `fc36b40c5`. Cada hunk restante contra la punta se clasificó a mano.

## COMPLETADO
Allowlist real en spec 0688 §16: Nómina (page + 16 paneles + prueba de tamaños/pies + fixture ficticio), TMS (page + 3 paneles + 2 pruebas), Calendario (6 componentes), prueba de encabezados y su fuente.

## VALIDACIÓN
- `pnpm install`, verify, build, vitest, lint, typecheck: NO EJECUTADO (PC con poca memoria, sin turno). La validación es el CI.
- `git apply --check` de cada parche: PASÓ. Diferencias restantes contra la punta en Nómina: solo 0687 y fase 11 (revisado hunk a hunk).
- Imports y props (`EncabezadoPagina`, `Campo`, `DrawerShell.tamano`, `DrawerFooter.primaryAction`, `submitKeepingDraft`, `--r-lg`, `--r-xs`): existen en la base.

## PENDIENTES DE ESTA TAREA
- CI y revisión independiente (carril con revisión previa: Nómina es dinero y datos personales).

## FUERA DE ALCANCE DETECTADO
- **0687 en Nómina:** `type="number"` a `text inputMode="decimal"`, ayuda decimal en `form-bits.tsx`, `max` de porcentajes y cambios de `actions.ts` (27 líneas); pruebas `entrada-humana*`, `ReglasDrawer.test`, `PrestamoDrawer.foco`, `conservar-lo-escrito`. Corte de la 0687.
- **Fase 11, aviso de cambios sin guardar:** `useNominaDraftGuard.tsx`, su uso en `FeriadoDrawer` y `PuestoDrawer`, `borradores-piloto.test.tsx`. Cambia cuándo se descarta un formulario: corte propio.
- **A revisar:** `submitKeepingDraft` en los tres paneles de TMS (viene del commit de `Campo` de TMS): conserva el borrador si la acción falla, igual que los paneles de Nómina de la base; no cambia qué se guarda.
- `loading.tsx`, handoffs, evidencia, PNG y bancos `scripts/*-fixture.mjs`.

## HANDOFF AL DIRECTOR
Riesgos para el CI: las pruebas `paneles-tamanos-pies`, `Campo.tms` y `nomina-tms-encabezados` nunca corrieron sobre esta base; `Campo.tms` asume el `Campo` de #822; `nomina-tms-encabezados` lee el JSX de `page.tsx` por texto. Impacto documental: spec 0688 §16.
