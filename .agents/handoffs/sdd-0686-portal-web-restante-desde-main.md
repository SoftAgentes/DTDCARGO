# SDD-0686 fase 4 · Portal y web restante (corte desde main)

- Encargo: Dir_DTD, 2026-11-30. Worker subagente.
- Worktree: `.claude/worktrees/agent-a1848fa519ff6235e`.
- Rama: `SoftAgentes/0686-portal-web-restante-desde-main`, desde `origin/main` `c985dabc7` (sin fetch).
- Commit de producto: `f6bcfe4d3`. Sin push ni PR (fuera del encargo).

## OBJETIVO ORIGINAL

Revisar cuatro ramas locales del rebrand (menú del Portal, foco de «Próximo arribo», fichas web, contraste de Noticias) y traer a un corte limpio solo el color/estilo de la 0686 que `main` no tiene.

## COMPLETADO

| Rama vieja | Qué tenía | Estado en `main` | Qué entra aquí |
|---|---|---|---|
| `rebrand-0686-menu-portal` `9595175d2` | selección blanca + tinta, alias, foco azul, barra en colapsado, `aria-label` colapsado, `PortalSidebar.test.tsx` | nada | solo colores de `SidebarLeaf` y tokens `portal-nav` |
| `rebrand-0686-foco-arribo` `08d897efb` | anillo `--hero-accent` → `--color-accion`, prueba de Tab, capturas | nada | la clase y la prueba de Tab |
| `rebrand-0686-fichas-web` `ab067f4d6` | `.f2chip`, chips, `.f2seal` reacomodado | color de chips ya entró con la #821 | nada (el `.f2seal` es maquetación) |
| `rebrand-0686-contraste-noticias` `7243f2054` | `MarkdownLite`, `Step3Article(.css)`, script QA | todo, con la #821 y el corte 16 de la 0688 | nada |

Archivos (6): `app/globals.css`, `app/portal/_components/PortalSidebar.tsx`, `app/portal/(app)/_components/PortalDashboardNorte.tsx`, `app/portal/(app)/_components/PortalDashboardNorte.test.tsx`, `app/studio/_components/__tests__/color-accion-fase4-portal-menu-contract.test.ts` (nuevo, seis mutantes), `docs/specs/0686-rebrand-color-accion-azul/spec.md` (adenda «Fase 4 · Portal y web restante»).

Diferencia con la rama vieja del menú: los alias no van en un selector nuevo `.portal-sys, .portal-sys [data-portal-theme]` sino dentro de `.portal-sys` y del bloque oscuro del menú. Motivo: `lib/studio/practica/__tests__/acceso.test.ts:86` corta `globals.css` desde el primer `.portal-sys,`, y un selector nuevo con ese texto le habría cambiado el recorte.

Correcciones de contraste añadidas en el activo (no estaban todas en la rama vieja): candado en tinta opaca (ámbar al 72 % sobre blanco: 2,20:1) y aro de tinta en el punto de aviso con etiquetas (rojo oscuro `#f6929a` sobre blanco: 2,21:1).

## VALIDACIÓN

- Contrastes calculados (WCAG sRGB, node): tinta sobre selección 16,49 / 19,41; foco del menú contra navy 4,61 / 5,37 (peor parada); anillo del arribo sobre papel 7,34 / 7,78 (antes 2,26 en claro).
- Contrato nuevo: ejecutado con un arnés mínimo de node fuera del repo (mismas funciones, `expect` simulado): 6/6 PASÓ. No es Vitest.
- `git diff --check`: PASÓ; finales de línea LF.
- `pnpm install`, verify, build, vitest, lint y tipos: NO EJECUTADO (PC sin turno, por instrucción). Validación: CI.

## PENDIENTES DE ESTA TAREA

- CI de la PR cuando el Director la publique; revisión independiente.
- Ver en pantalla el menú (claro/oscuro, abierto/colapsado, activo con candado y con aviso) y el foco del arribo.
- Decidir si entran después, en su propio corte: el `aria-label` del enlace colapsado con su prueba (`9595175d2`), la barra del activo en colapsado y el reacomodo de `.f2seal` (`ab067f4d6`).

## Riesgos para el CI

- `PortalDashboardNorte.test.tsx` usa `userEvent` y `toHaveStyle({ color: "var(--hero-accent)" })`; pasó 17/17 en la rama vieja sobre `fc36b40c5` y los archivos no cambiaron desde entonces en `main`.
- El contrato nuevo depende del texto «PORTAL · SHELL NAVY» y de que el bloque oscuro del menú sea el primer `[data-portal-theme="dark"] {` después de ese encabezado.
- Carril: toca `app/portal`; lo decide `scripts/carril.mjs`.

## FUERA DE ALCANCE DETECTADO

- Ninguno nuevo. Las cuatro ramas viejas: contraste-noticias y fichas-web quedan superadas en color; menú y foco quedan superadas salvo lo listado en pendientes.

## Impacto documental

Adenda en la spec 0686 con allowlist real, contrastes y lo que quedó fuera. Sin cambios en `BRAND.md` ni en el Norte (aplica BD-037/076 ya vigentes).
