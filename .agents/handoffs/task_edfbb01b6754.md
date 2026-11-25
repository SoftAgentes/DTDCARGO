# SDD-0687 · tipo de fixture:preflight

Owner/sesión d4c09a58-b40f-41c6-9022-bfbdb13083ec. Hijo `carga-preflight-tipos-0687`, rama SoftAgentes/carga-preflight-tipos-0687, base 776ba57c28b9a1a8cfc47722c94ac9524ad3e255. Guard/claim propio; árboles anteriores conservados.

## OBJETIVO ORIGINAL

Resolver TS2882 de scripts/fixtures/carga-modales.tsx:4 para el módulo virtual específico, conservando CSS real, strict y comprobaciones. Validar resolver/esbuild, tipos Windows focales y completos con exit, sin navegador duplicado ni build.

## CAMBIO

Única declaración ambiental exacta `declare module "fixture:preflight"` en d.ts adyacente. Import/resolver/CSS/tsconfig y demás módulos intactos; no wildcard, ts-ignore ni cambio de strict/skipLibCheck. La carga en ejecución sigue en el resolver existente hacia `tailwindcss/preflight.css`.

## VALIDACIÓN

- PASÓ tipos focales Windows: `node node_modules/typescript/bin/tsc --noEmit --project <TEMP>/carga-preflight-tipos-edfbb01b6754/tsconfig-focal.json --pretty false`, exit 0. Config temporal extiende tsconfig real e incluye fixture, declaración exacta y next-env; no cambia flags del proyecto ni excluye dependencias importadas.
- El primer intento focal FALLÓ por dos detalles del bootstrap: el worktree nuevo carecía de next-env.d.ts y el nombre inicial de declaración compartía base con carga-modales.tsx. Se cambió a carga-modales-virtual.d.ts y se generó next-env.d.ts ignorado con referencias oficiales `next` y `next/image-types/global`. No se agrega una declaración general de CSS propia ni se cambia skipLibCheck/strict.
- PASÓ tipos completos Windows: `node node_modules/typescript/bin/tsc --noEmit --pretty false --tsBuildInfoFile <TEMP>/carga-preflight-tipos-edfbb01b6754/completo.tsbuildinfo`, exit **0**, log sin diagnósticos. TypeScript 6.0.3 por Node Windows, opciones originales del proyecto; no transpile-only ni compilador remoto. Focal y completo ejecutados en serie, sin navegador ni build.
- PASÓ resolver y esbuild, exit **0**: se extrajo por AST el método resolveId del runner real y se ejecutó contra `fixture:preflight`; resolvió exactamente el archivo de `tailwindcss/preflight.css` 4.3.5 del cache existente. El bundle CSS de esbuild contiene el reset `box-sizing: border-box` y su metafile acredita el preflight real como input. SHA-256 de ese input: `ace8310eed6dc5568a56fc16e1d695cf58da7528d81d66d81649e93cce644df6`. Un primer control no encontró esbuild en raíz; se usó la dependencia transitiva de tsx existente, sin instalar ni cambiar lockfile.
- PASÓ control negativo de tipos: import conocido aceptado e import `fixture:preflight-no-declarado` produjo solo TS2882, exit **2 esperado**. Confirma que la declaración exacta no oculta módulos virtuales vecinos. No wildcard ni silenciamiento global.
- PASÓ comparación byte a byte de runner e importador contra 776ba57c2: intactos; CSS y resolver no se alteran. PASÓ docs:check y diff --check. No se repitió navegador ni se tocó evidencia visual anterior, verify o build.

Recibos nuevos: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0687-preflight-tipos/task_edfbb01b6754/recibo.json`, logs de todos los intentos y exits, manifiesto resolver/esbuild, CSS empaquetado, script del control y configs temporales. Hashes de declaración, runner, importador y tsconfig. TEMP original `carga-preflight-tipos-edfbb01b6754`; caches tsc aisladas allí. No se debilitaron flags; next-env es bootstrap ignorado y no se commitea.

## COMMITS / PR / BRANCH

Commit de código **d32959e9191e795a131a4e6e6ccf0261e2e497e0** sobre 776ba57c2, comunicado pronto al Director y confirmado tipado antes del único build. Commit posterior solo documental de este cierre. Sin push, build ni publicación.

## HANDOFF AL DIRECTOR

Solo la declaración ambiental específica y documentación; fixture/resolver/preflight/producto permanecen intactos. Candidato de código tipado listo; integración y único build son del Director. Árbol se entrega limpio y claim se libera; ningún pendiente de implementación local. Este corte no cierra SDD-0687 global ni revalida navegador/zoom nativo.
