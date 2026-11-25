# QA de tipos · Recepción CN

Owner 34876d20-c4e3-4976-b92e-f5dcc360d98d; tarea task_34af1d54e2fa.
Hija: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/cn-cierre-tipos-exact.
Rama SoftAgentes/cn-cierre-tipos-exact; base 9d4a48a8ccac58f2d0b023bb7adacbe224c808c7.

## OBJETIVO ORIGINAL
Reproducir TS2769 en NewReceiptDrawer.cierre.test.tsx 42/56/57/66/77 con tipos reales; corregir búsquedas sin perder coincidencia exacta, roles ni aserciones, correr suite completa de cierre y tsc con salida real. Producto y candidato congelado fuera de alcance.

## ALLOWLIST / COMPLETADO
Solo app/studio/(app)/cn/_components/NewReceiptDrawer.cierre.test.tsx y este handoff. Cinco opciones `exact: true` retiradas; se mantienen name como cadenas completas y todos los roles. No cambia ninguna expectativa, fixture, callback, scope de búsqueda o regex del menú.
Blob de base comprobado: ca9b36ffd599129d161baa9b005bbde3888d63ec.
Se revisaron los diez getByRole de esta prueba; eran los únicos cinco usos de exact. El regex de menuitem mantiene su prefijo original para admitir la descripción del menú; no se transforma en otra búsqueda.

## EVIDENCIA DE COINCIDENCIA EXACTA
@testing-library/dom 10.4.1, tipos reales types/queries.d.ts:69 y 127-130: ByRoleOptions admite name como cadena, regex o callback y no define exact. dist/queries/role.js:173-175 aplica matches al nombre accesible; dist/matches.js:31-44 compara la cadena con igualdad completa `normalizedText === String(matcher)`. Quitar la opción inválida no vuelve aproximada la coincidencia. No se usan casts, any, ts-ignore ni supresiones.

## VALIDACIÓN
Reproducción focal de tipos antes de editar: tsc --project TEMP/cn-cierre-tipos-focal.json --pretty false, exit 2; exactamente cinco TS2769 en 42/56/57/66/77. Config temporal extiende tsconfig.json real del checkout, incluye la prueba original, vitest.setup.ts y next-env.d.ts; no sustituye tipos ni librerías. Esa configuración focal inicial también reportó el CSS lateral del consumidor porque no incluía globales de Next (el tsc completo sí los recibe del grafo); se registra separado de los cinco TS2769, sin tocar producto. Log TEMP/cn-cierre-tipos-antes.txt.
Dependencias compatibles existentes enlazadas por junction propio a rebrand-validacion-conjunta; TypeScript 6.0.3, Vitest 5.1.0, Testing Library DOM 10.4.1; sin instalación ni env.
PASÓ: suite completa de cierre, 1 archivo / 18 pruebas, Vitest 5.1.0, maxWorkers=1, exit real 0 (TEMP/cn-cierre-tipos-suite.txt). PASÓ: ESLint focal, exit 0; git diff --check, exit 0. FALLÓ: tsc COMPLETO --noEmit --incremental false --pretty false, exit real 2. Único diagnóstico: scripts/fixtures/carga-modales.tsx(4,8) TS2882, Cannot find module or type declarations for side-effect import fixture:preflight. No quedan TS2769 ni diagnósticos de NewReceiptDrawer.cierre.test.tsx. Log TEMP/cn-cierre-tipos-despues.txt. No se corrige Carga por estar fuera del alcance.

## COMMITS / PR / BRANCH
Commit que contiene este documento: cinco opciones de prueba retiradas y handoff; no push, PR, merge, build ni mutación del candidato congelado.

## PENDIENTES DE ESTA TAREA
Corrección de los cinco TS2769 completa. El tsc general requiere que el dueño de Carga atienda fixture:preflight antes de compilar limpio; fue notificado con msg_3113ab38dc50. No se declara validación general verde.

## FUERA DE ALCANCE DETECTADO
Pull --ff-only de dtd-cerebro sigue rechazado por divergencia; no se cambia historia ajena.

## HANDOFF AL DIRECTOR
Corrección solo de tipos de prueba. No requiere navegador, no toca producto ni permisos y no altera aceptación previa. El integrador recibió 776ba57c28b9a1a8cfc47722c94ac9524ad3e255 con la suite verde tan pronto hubo SHA (msg_11c8ebc6e511), y después el exit general real con su único error fuera de esta prueba.
## CIERRE / COMMITS
Corrección: 776ba57c28b9a1a8cfc47722c94ac9524ad3e255 (solo cinco opciones y handoff). El commit que actualiza este documento únicamente agrega los resultados finales; el integrador puede tomar el SHA de corrección sin esperar documentación adicional.
Sin producto, navegador, servicios, build, push ni cambios al candidato congelado. Nota de aprendizaje local en dtd-cerebro/buzon/2026-11-24-codex-getbyrole-exact-tipos.md, sin commit/push por divergencia y alcance. Este seguimiento no altera SDD, marca o gobernanza del producto.
PASÓ: tsc focal después con el ambiente real de Next, exit 0; se añadió al include temporal node_modules/next/types/global.d.ts instalado, que declara los imports CSS laterales como lo hace el grafo completo. Sin shims creados, sin supresión de errores y sin editar tsconfig del repo. Log TEMP/cn-cierre-tipos-focal-despues-next.txt vacío con salida 0 observada. La primera focal después, antes de incluir esos globales, dio exit 2 solo por ./cn-paneles.css; no se confundió con un TS2769 ni se ocultó un error del producto. El resultado COMPLETO definitivo sigue siendo exit 2 únicamente por fixture:preflight de Carga.
