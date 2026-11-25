# SDD-0687 · tipo de fixture:preflight

Owner/sesión d4c09a58-b40f-41c6-9022-bfbdb13083ec. Hijo `carga-preflight-tipos-0687`, rama SoftAgentes/carga-preflight-tipos-0687, base 776ba57c28b9a1a8cfc47722c94ac9524ad3e255. Guard/claim propio; árboles anteriores conservados.

## OBJETIVO ORIGINAL

Resolver TS2882 de scripts/fixtures/carga-modales.tsx:4 para el módulo virtual específico, conservando CSS real, strict y comprobaciones. Validar resolver/esbuild, tipos Windows focales y completos con exit, sin navegador duplicado ni build.

## CAMBIO

Única declaración ambiental exacta `declare module "fixture:preflight"` en d.ts adyacente. Import/resolver/CSS/tsconfig y demás módulos intactos; no wildcard, ts-ignore ni cambio de strict/skipLibCheck. La carga en ejecución sigue en el resolver existente hacia `tailwindcss/preflight.css`.

## VALIDACIÓN

- PASÓ tipos focales Windows: `node node_modules/typescript/bin/tsc --noEmit --project <TEMP>/carga-preflight-tipos-edfbb01b6754/tsconfig-focal.json --pretty false`, exit 0. Config temporal extiende tsconfig real e incluye fixture, declaración exacta y next-env; no cambia flags del proyecto ni excluye dependencias importadas.
- El primer intento focal FALLÓ por dos detalles del bootstrap: el worktree nuevo carecía de next-env.d.ts y el nombre inicial de declaración compartía base con carga-modales.tsx. Se cambió a carga-modales-virtual.d.ts y se generó next-env.d.ts ignorado con referencias oficiales `next` y `next/image-types/global`. No se agrega una declaración general de CSS propia ni se cambia skipLibCheck/strict.
- Tipos completos Windows en curso sobre el proyecto real con tsBuildInfoFile aislado en TEMP; no se usa transpile-only ni compilador remoto.
- Resolver/esbuild y control negativo pendientes, sin navegador duplicado. Recibos anteriores se conservan; no se reescribe evidencia visual.

## COMMITS / PR / BRANCH

Commit local separado sobre 776ba57c2; SHA al Director tras controles. Sin push, build ni publicación.

## HANDOFF AL DIRECTOR

Solo la declaración ambiental específica y documentación; fixture/resolver/preflight/producto permanecen intactos. Candidato tipado pendiente de cierre de comprobaciones.
