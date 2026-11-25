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
Reproducción focal de tipos antes de editar: tsc --project TEMP/cn-cierre-tipos-focal.json --pretty false, exit 2; exactamente cinco TS2769 en 42/56/57/66/77. Config temporal extiende tsconfig.json real del checkout, incluye la prueba original, vitest.setup.ts y next-env.d.ts; no sustituye tipos ni librerías. Log TEMP/cn-cierre-tipos-antes.txt.
Dependencias compatibles existentes enlazadas por junction propio a rebrand-validacion-conjunta; TypeScript 6.0.3, Vitest 5.1.0, Testing Library DOM 10.4.1; sin instalación ni env.
PASÓ: suite completa de cierre, 1 archivo / 18 pruebas, Vitest 5.1.0, maxWorkers=1, exit real 0 (TEMP/cn-cierre-tipos-suite.txt). PASÓ: ESLint focal, exit 0; git diff --check, exit 0. Tsc completo --noEmit --incremental false --pretty false sigue en ejecución; no se declara verde hasta observar su exit. Se comunica el SHA de corrección temprano para no bloquear al integrador.

## COMMITS / PR / BRANCH
Commit que contiene este documento: cinco opciones de prueba retiradas y handoff; no push, PR, merge, build ni mutación del candidato congelado.

## PENDIENTES DE ESTA TAREA
Completar comprobaciones, registrar salidas reales y entregar SHA al integrador.

## FUERA DE ALCANCE DETECTADO
Pull --ff-only de dtd-cerebro sigue rechazado por divergencia; no se cambia historia ajena.

## HANDOFF AL DIRECTOR
Corrección solo de tipos de prueba. No requiere navegador, no toca producto ni permisos y no altera aceptación previa. El integrador recibirá SHA y evidencia tan pronto estén listos.