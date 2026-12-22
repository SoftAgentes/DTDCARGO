# Handoff 0722 — Portal Soporte/Reclamos sin número de contenedor

- **Owner / sesión:** Worker (subagente) `ses_d66efcd8effdU5kTuQZTY30cgQ`.
- **Worktree / rama:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\portal-soporte-0722` · `codex/portal-soporte-0722`.
- **Base:** `origin/main` `9d35851e5c1d6c4028905058207112685f85688c` (verificado limpio y sincronizado antes de editar).
- **SDD:** `docs/specs/0722-portal-soporte-sin-contenedor/spec.md` (estado `in-progress`).
- **Estado de tarea:** lista-para-revision (PR abierta, pendiente CI + revisión del Director).

> **Nota de ownership:** el worktree fue pre-creado y reclamado por la sesión de
> orquestación `ses_d670f5f22ffesUBPvlwDCz9cTK` (del Director, que preparó el árbol
> y me asignó el encargo con esta rama/ruta exactas). No robé el claim: trabajé sobre
> el árbol prístino que el encargo me asigna y dejo el claim intacto para que el
> Director lo libere al integrar.

## Encargo del Director

- **Objetivo:** corregir la privacidad del Portal en Soporte/Reclamos para que el número de contenedor no llegue al navegador del cliente. SDD nueva 0722.
- **Aceptación:** `listMyClaims` deja de devolver `containerCode` (o lo sustituye por un identificador no sensible) sin romper Soporte/Reclamos; pruebas que verifiquen que la respuesta y las props no contienen `containerCode` ni otros campos sensibles (sello, buque, viaje, BL, booking, naviera); spec 0722 y handoff.
- **Alcance:** `lib/portal/portal-claims.ts` y sus pruebas; `PortalClaims.test.tsx`; spec/docs/handoff.
- **Permisos:** commits selectivos, push de la rama a sí misma y apertura de PR (concedidos). No fusionar, no migraciones, no producción.

## Cambios

- `lib/portal/portal-claims.ts`: quitó `container_code` del `.select(...)` y `containerCode` del tipo `PortalClaimRow` y del mapeo. Sin `containerCode`, el objeto que `soporte/page.tsx` pasa como props a `PortalClaims` ya no lo serializa.
- `lib/portal/__tests__/portal-claims-privacy.test.ts` (nuevo): siembra un reclamo con `container_code` y otros identificadores sensibles poblados y fija por whitelist que la respuesta sólo devuelve las 10 claves permitidas, que no existe `containerCode` y que la serialización no lleva los valores ni las claves sensibles.
- `app/portal/(app)/reclamos/_components/PortalClaims.test.tsx`: quita `containerCode` del fixture (el tipo ya no lo declara) y añade una prueba de render que el DOM no pinta número de contenedor ni identificadores sensibles (manteniendo visible el envío propio).

## OBJETIVO ORIGINAL

Que el número de contenedor (y ningún otro identificador sensible del embarque) deje de serializarse al navegador del cliente desde Soporte/Reclamos, sin romper la pantalla.

## COMPLETADO

- `listMyClaims` ya no selecciona `container_code` ni lo devuelve; `PortalClaimRow` ya no lo declara.
- Pruebas nuevas/ajustadas: respuesta (whitelist de claves + ausencia de valores/claves sensibles) y render (sin identificadores sensibles en el DOM).
- Spec `0722-portal-soporte-sin-contenedor` creada e índice de docs regenerado (703 specs).
- Handoff creado.

## VALIDACIÓN

- **PASÓ** `pnpm exec vitest run` focal: 3 archivos, 12 pruebas (portal-claims-privacy, portal-principal-tenant-reads, PortalClaims.test.tsx).
- **PASÓ** `pnpm exec eslint` focal sobre los 3 archivos modificados (código 0, sin errores ni advertencias).
- **PASÓ** `pnpm docs:check` (índice sincronizado, 703 specs).
- **PASÓ** `pnpm sdd:check` (703 specs · 573 migraciones, sin números repetidos; choques históricos declarados).
- **PASÓ** `git diff --check`.
- **PASÓ** `pnpm exec tsc --noEmit` (código 0, sin diagnósticos).

## COMMITS

- `f336d2954` `feat(DTD-0722): Soporte/Reclamos sin número de contenedor` — código + pruebas (3 archivos).
- `873201d43` `docs(DTD-0722): spec y handoff de privacidad del Portal` — spec + índice + handoff (3 archivos).
- Commit que contiene este documento: cierre de handoff con SHA y PR (si aplica al leerlo).

## PR / BRANCH

- Rama local `codex/portal-soporte-0722`; destino remoto autorizado `codex/portal-soporte-0722`; base `main`.
- PR #917: `https://github.com/SoftAgentes/DTDCARGO/pull/917`. Cabeza publicada: el commit que contiene este documento (ver COMMITS y el head de la PR).
- Worktree conservado: `C:\Users\hailu\Desktop\Developer\DTD-worktrees\portal-soporte-0722`.

## PENDIENTES DE ESTA TAREA

- CI verde (corrida `pull_request` de `quality.yml` sobre la cabeza exacta) y revisión del Director antes de fusionar. No se activa auto-merge.

## FUERA DE ALCANCE DETECTADO

- Ninguno. El hallazgo preexistente de `container_code` en Soporte/Reclamos (registrado como fuera de alcance en SDD-0721 y en el handoff 0721) es exactamente lo que esta tarea resuelve.

## HANDOFF AL DIRECTOR

Revisar el diff (2 commits pequeños y acotados), exigir CI verde sobre la cabeza publicada y fusionar según carril. No se fusionó, desplegó ni tocó producción. El claim del worktree lo conserva la sesión de orquestación `ses_d670f5f22ffesUBPvlwDCz9cTK`; liberarlo al integrar. Worktree y rama se conservan.
