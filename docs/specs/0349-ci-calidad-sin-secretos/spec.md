---
sdd: 0349
title: Automatizar calidad local sin secretos en GitHub Actions
status: done
author: Codex
created: 2026-09-02
updated: 2026-09-05
supersedes: null
superseded_by: null
related:
  - SDD-0280
  - SDD-0320
  - SDD-0321
confidencialidad: interno
---

# SDD-0349 — CI de calidad sin secretos

## Estado real

El repositorio no tenia workflows de GitHub Actions. Vercel construia y
desplegaba, pero lint, TypeScript, unitarios, documentacion y gobernanza
dependian de que cada ventana ejecutara el gate local antes de publicar.

## Decision

1. Ejecutar CI en cada pull request y push a `main`, con disparo manual
   adicional.
2. Fijar Node 24 y pnpm 11.19.0 en el workflow, e
   instalar con lockfile congelado.
3. Instalar Deno 2 de forma explicita para que `edge:check` no pueda degradar a
   `SKIP` por falta del runtime.
4. Fijar cada action externa a un SHA completo, mantener permisos de solo
   lectura y no persistir credenciales de checkout.
5. Ejecutar gates locales sin secretos y terminar con el build de produccion y
   una comprobacion de arbol reproducible.
6. Fijar `NODE_OPTIONS` únicamente en TypeScript y build, con límite explícito
   por paso: `--max-old-space-size=4096` para el `tsc` aislado y
   `--max-old-space-size=6144` para el build (Next vuelve a comprobar tipos en
   su propio proceso; ver el ajuste del 2026-12-24). El primer runner alojado
   agotó el heap implícito de unos 2 GiB con exit 134 antes de terminar `tsc`;
   no fue un diagnóstico de tipos. El límite no reserva esa memoria y no se
   extiende a todos los procesos/workers del job.

## Gobernanza

- `cumplimiento`: el workflow no recibe secretos ni usa eventos privilegiados.
- `cumplimiento`: el lockfile es obligatorio y las actions quedan fijadas por
  SHA completo.
- `cumplimiento`: el build usa el wrapper aislado que restaura `tsconfig.json`.
- `no aplica`: UI, datos personales, migraciones, Cloud o Produccion.

## Allowlist exacta de esta extracción

- `.github/workflows/quality.yml`
- `scripts/__tests__/ci-workflow-contract.test.mjs`
- `docs/specs/0349-ci-calidad-sin-secretos/spec.md`
- `docs/specs/README.md` (generado)
- `.agents/handoffs/2026-09-05-ci-quality-extract.md`

## Aceptacion

- Pull requests y pushes a `main` disparan el mismo job de calidad.
- El token de GitHub queda limitado a `contents: read` y checkout no conserva
  credenciales.
- Las actions externas usan SHAs completos con la version humana documentada.
- ESLint, frontera RSC, TypeScript, Edge Functions, unitarios, docs, numeracion,
  constantes, componentes, gobernanza y build corren sin secretos.
- Una prueba de contrato falla si se elimina un gate, se agrega un secreto o se
  habilita un evento privilegiado.
- El contrato exige el heap explícito sólo en TypeScript/build, con el límite
  por paso (4096/6144), y rechaza `continue-on-error` o `ignoreBuildErrors`.

## Primer CI alojado y corrección de memoria

El [run 33659251763](https://github.com/hailuwaycom-sketch/DTDCARGO/actions/runs/33659251763)
del PR #21 instaló dependencias, pasó ESLint/frontera RSC y falló en TypeScript:
`JavaScript heap out of memory`, exit 134, cerca de 2.040 MiB. Los pasos
posteriores no se ejecutaron; no se presenta ese resultado como verde.

La regresión nueva falló antes del ajuste (1 fallo / 5 pases) y pasó después
(6/6). El arreglo mantiene todos los comandos, versiones, timeout y permisos.
`tsc --noEmit --incremental false --extendedDiagnostics`, con old-space 4096,
pasó: 3.889 archivos, 2.898.635 K de memoria y 48,84 s. El consumo excede el
límite implícito con el que falló CI. El build aislado con el mismo ajuste pasó
158 páginas y restauró `tsconfig.json`. Falta confirmar una nueva corrida real
del PR; no se transforma el pase local en evidencia alojada.

Referencias: [límite V8 en Node 24](https://r2.nodejs.org/dist/v24.8.0/docs/api/cli.html#--max-old-space-sizesize-in-mib)
y [runner estándar privado](https://docs.github.com/en/actions/reference/runners/github-hosted-runners#standard-github-hosted-runners-for-private-repositories).

## Ajuste de heap del build - 2026-12-24

El run 51477425550 (job 159088929421, «Calidad base y gates») volvió a fallar
con un OOM real, ahora en el paso **Build de produccion sin secretos**
(`node scripts/check-build.mjs`), no en lint ni en el `tsc` aislado:

- ESLint terminó con 0 errores (57 advertencias preexistentes).
- El paso TypeScript (`pnpm typecheck`, con `--max-old-space-size=4096`)
  terminó en verde (01:11:30 → 01:13:16 UTC).
- El build compiló con Turbopack en 21 s y luego, en su fase «Running
  TypeScript», el proceso Node agotó el heap de 4096 MiB: heap vivo ~4070 MiB
  con `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation
  failed - JavaScript heap out of memory` y `Failed to type check.` (exit 1).

Se mantiene todo el gate y se sube sólo el límite del paso build a
`NODE_OPTIONS="--max-old-space-size=6144"` (TypeScript sigue en 4096). No se
agrega `continue-on-error` ni `ignoreBuildErrors` y el contrato
`scripts/__tests__/ci-workflow-contract.test.mjs` fija el valor explícito de
cada paso (TypeScript 4096; build 6144) y rechaza cualquier omisión. La
evidencia de que el ajuste destraba la corrida real queda pendiente del CI de
la PR; localmente se revalidan focales, lint y typecheck.

## Fuera de alcance

- SQL/rebuild con Docker, Playwright E2E o consultas a Cloud.
- Deploy, branch protection o configuracion de required checks en GitHub.
- Aplicar migraciones o modificar datos/configuracion alojada.

## Extracción mínima sobre main — 2026-09-05

Owner: Worker 01a073a6-f21d-7483-9b74-4d9f3464c295.
Origen fijado: PR #21, commit ea9952a47f4adf14c48c91e6d0147597beb94aa7.
Base: main b8294664a1b4f9e25c423dd814f4813fa5b1be8f.
Rama local: codex/ci-quality-extract-20260905.

Solo se extraen workflow, contrato y esta spec; se genera el índice y se crea
un handoff propio. No se integra #21 ni sus arreglos de producto, manifests o
lockfile. Todos los scripts invocados existen en main; los wrappers de build,
Deno y demás gates de este workflow coinciden con el origen. Node 24.19.0 y
pnpm 11.19.0 se observaron localmente; main no declara el contrato devEngines
de #21, por eso el workflow conserva versiones explícitas sin importar su manifest.

El relato del primer CI alojado anterior pertenece a #21, no valida esta rama.
Extracción local terminada y validada; done describe implementación local,
no publicación ni aprobación de integración. El build pasó al repetir una
descarga de fuente fallida, sin cambiar producto ni omitir comprobaciones.
Resultados de esta extracción: [handoff local](../../../.agents/handoffs/2026-09-05-ci-quality-extract.md).
Autorización: implementación/pruebas/commits locales; sin push, PR, merge main ni
producción. No modificar protecciones, secretos ni producto para volver verde CI.

SDD-0444 podrá integrar esta unidad local y añadir `pnpm harness:test` explícito;
es un cambio posterior: main aún no tiene ese script y este CI mínimo no puede
invocar un comando inexistente. El CI combinado requiere su propia validación.

## Dependencia correctiva SDD-0360 — 2026-09-05

Tras publicar A como #34, el CI falló en la carrera de foco de DestinoCombobox
presente en main. Se incorpora selectivamente SDD-0360, producto ef99fca5,
para corregir esa conducta conservando las diez pruebas existentes y sumando
tres regresiones. No se modifica este workflow para eludir el fallo.
Allowlist adicional: los cinco paths de SDD-0360 y este spec/handoff de A solo
para dependencia/alcance. Se verifica la combinación final en B y se reutiliza
la evidencia de producto en A únicamente tras demostrar árboles equivalentes.
Foco/navegador y estado de gates se registran en el handoff de SDD-0360.
Push/actualización de #34 reservados al Director; esta sesión solo integra local.
