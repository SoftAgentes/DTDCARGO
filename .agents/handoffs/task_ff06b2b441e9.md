# Proveedores: incertidumbre desde PostgREST hasta el cajón

- Task task_ff06b2b441e9 / dispatch ctx_2ab6a53d73bb.
- Owner/sesión 638a68b2-1daa-4dfb-bc8c-5a6fb0e54266.
- Rama `SoftAgentes/proveedores-transporte-accion`, hijo del mismo nombre, base `9b213a5e43c2e8df1877895e771dd457c4630b87`.
- Guard/claim adquiridos. SDD 0688, revisión local de resultado incierto.

## OBJETIVO ORIGINAL

Preservar clasificación explícita de incertidumbre desde la acción de alta/edición al cajón cuando el SDK convierte una pérdida de respuesta interna en error devuelto; conservar negativos inequívocos, validación y operaciones.

## COMPLETADO

Leídos `0688-proveedores-borrador-director/respuesta-interna.cjs` y `resultado-transporte-9b213a5e4.json`: SDK PostgREST 2.119.0 con fetch en memoria y acción/callback reales, dos filas con secuencias 1/2 tras pérdida de respuesta interna; la pérdida externa ya se bloqueaba. Se conserva como evidencia del Director, sin atribuir ejecución propia.

Allowlist:
- app/studio/(app)/proveedores/actions.ts (solo tipo y clasificación de respuesta)
- app/studio/(app)/proveedores/_components/SupplierDrawer.tsx
- app/studio/(app)/proveedores/_components/SupplierDrawer.borrador.test.tsx
- app/studio/(app)/proveedores/_components/SupplierDrawer.transporte.test.tsx
- docs/specs/0688-rebrand-simetria-pantallas/spec.md
- este handoff.

Implementado: señal `resultado: "incierto"` en StudioSupplierActionState, reconocida antes de error/fieldErrors por cajón. La acción inspecciona status y código ya recibidos del SDK: error HTTP >=400 con código SQLSTATE/PGRST estructurado conserva el negativo existente; fallo de fetch/parseo, proxy sin código y representación positiva de alta sin id esperado son inciertos. Edición positiva sin representación (204) sigue siendo éxito, porque el UPDATE actual no solicita fila. No se modifica RPC, insert/update, filtros, RLS, payload, validación ni llamadas de revalidación. La UI mantiene recuperación deliberada, no clasifica por texto del error y no ofrece éxito automático por homónimos.

El diff de servidor solo añade el campo de tipo, helpers de clasificación, destructuring del status y selección de respuesta; SQL/RPC/cadenas, argumentos, columnas y filtros permanecen iguales. SupplierDrawer añade cuatro líneas para reconocer la señal antes del negativo. El archivo de pruebas de borrador previo se ejecutó sin modificarlo; no es un archivo cambiado de esta entrega.

## VALIDACIÓN

Cesión efectiva de Despacho recibida en `msg_3dfc351ddd2f`. Único banco ligero serial con dependencias canónicas, inicio 2026-11-25T05:22:07.5904238-04:00; tipos/lint/gates cerrados 05:22:57.5725630-04:00. No se ejecutó ninguna carga antes de la cesión.

Entorno: Windows/PowerShell, Node v24.22.1, Vitest 5.1.0, TypeScript 6.0.3. Junction de dependencia canónica en lectura a `rebrand-qa-nomina-portal/node_modules`. Supabase SDK real resuelve PostgREST 2.119.0 desde su dependencia; fetch exclusivamente en memoria hacia `https://ejemplo.invalid`, clave ficticia, sin persistencia de sesión/autorefresh, y global fetch bloqueado en pruebas. No se leen env ni se accede a DB/servicio real. Lock SHA256 `FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D`.

Recibos `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_ff06b2b441e9/`:

- PASÓ `node node_modules/vitest/vitest.mjs run <SupplierDrawer.transporte.test.tsx> <SupplierDrawer.borrador.test.tsx> <SupplierDrawer.parecidos.test.tsx> --maxWorkers=1 --no-file-parallelism --reporter=json --outputFile=<focal.json>`: **83/83**, cero fallos/omitidos, exit 0. `focal.json` y `focal.log`: 16 casos nuevos de transporte (775 ms), 66 de borrador (4495 ms) y 1 vecino (217 ms).
- SDK real, acciones y validador reales, componentes reales DrawerShell/ConfirmDialog/a11y. Solo createClient de sesión apunta al SDK sintético y guard/Next/cache/toast/búsqueda se sustituyen en memoria. No se sustituye resultado de acción por un objeto prefabricado en el banco de transporte.
- Alta/edición aplicada antes de rechazo de fetch, JSON ilegible y proxy 502 sin código conservan señal explícita; una sola aplicación en memoria. Alta HTTP positiva con null o {} no cierra ni anuncia éxito. HTTP 409/23505 antes de aplicar conserva error negativo y reintento normal: cero aplicaciones antes, una después de confirmación real del SDK. La validación real de nombre vacío mantiene fieldErrors y no llega a fetch. Edición exitosa 204 y alta con id confirman normalmente.
- Dos cruces UI alta/edición con transporte interno real: primer intento se aplica, respuesta se pierde dentro del SDK; segundo/tercer submit quedan bloqueados (alta mantiene solo secuencia 1 y una fila). Literal con espacios conservado, revisión de lista no confirma por nombre. Habilitación deliberada existente conserva foco seguro y no envía por sí sola. Regresión completa de cuatro vías de cierre, foco, errores, selección/búsqueda y pendientes permanece en los 66 casos previos.
- PASÓ tipos semánticos focales `node <tipos.cjs>` con tsconfig real/setup de Vitest y la nueva prueba como root: **743 archivos, cero diagnósticos**, exit 0, `tipos.log`.
- PASÓ eslint de actions.ts y los dos TSX modificados con `--max-warnings=0`: cero avisos y exit 0, `lint.log`.
- PASÓ docs:check (697 specs), governance:check (29 políticas) y components:check canónicos; logs propios. git diff --check PASÓ.
- Aviso Vite ESM/CommonJS del config se conserva en log y PowerShell lo presenta como NativeCommandError de stderr; exit real de Vitest 0, no es fallo del banco.

FRM-01/ERR-01: cumplimiento local de señal inequívoca, conservación y recuperación observada; A11Y-01: regresión local de foco/teclado. Sin navegador/zoom/móvil, verify general duplicado, DB o servicios reales; no se declara release ni aceptación visual global.

Sucesor Club ctx_09963fa5409e recibió cesión física `msg_b9d43ce5d3f3`; copia a Dirección `msg_4716a4e066d4`. Sin procesos propios restantes de pruebas, compilador, lint, Next o navegador. RAM libre 7370532 KiB (7,03 GiB) de 32896324 KiB visibles.

## COMMITS

Commit que contiene este documento. Entrega externa `entrega.json` vincula SHA exacto, blobs y hashes de recibos; sin modificaciones de producto después del focal observado.

## PR / BRANCH

Sin push, PR, merge, producción, navegador o verify duplicado.

## PENDIENTES DE ESTA TAREA

Ninguno de implementación o banco local; revisión independiente/integración del Director pendientes.

## FUERA DE ALCANCE DETECTADO

No se añade idempotencia de servidor: un reintento humano deliberado sigue siendo decisión explícita y no garantía matemática de unicidad.

Pull de dtd-cerebro rechazado por ramas divergentes; historia compartida preservada, nota en buzón pendiente sin commit/push.

## HANDOFF AL DIRECTOR

Impacto documental: SDD/allowlist y recibo. Revisar señal desde SDK/acción/cajón en SHA exacto antes de integrar; sin push, PR, merge, deploy. Claim liberado al cerrar escritura; hijo y junction conservados. Alcance servidor limitado al tipo/clasificación autorizado, componentes canónicos sin cambios.
