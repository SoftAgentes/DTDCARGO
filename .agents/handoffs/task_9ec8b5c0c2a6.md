# Diagnóstico QA: correo e inventarios

- Fecha: 2026-11-25. Task: task_9ec8b5c0c2a6; Dispatch: ctx_1b4f9de0887a.
- Owner/sesión: 638a68b2-1daa-4dfb-bc8c-5a6fb0e54266.
- Hijo Orca: `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/qa-diagnostico-correo-inventario`.
- Rama: `SoftAgentes/qa-diagnostico-correo-inventario`.
- Base verificada: `ab49993d8200c97b9eb706ae56526e9ca3ec7dfe`; limpio antes del diagnóstico.
- SDD existentes: 0636 y 0646; diagnóstico, sin cambios de comportamiento.

## OBJETIVO ORIGINAL

Localizar causa y recibo de tres fallos históricos, leer antes de repetir y ejecutar un único focal serial después de Nómina, sin ampliar timeout ni modificar autenticación, migraciones o producto.

## COMPLETADO

Leídos los índices `seguimiento-tres-sdd/60d2a7a14/vitest-dos-intentos.json` y `cruce-vitest-ab49993d8.json`, y los logs originales `task_14e9c0a5a154/vitest-intento1.log` y `vitest-intento2.log` bajo `%LOCALAPPDATA%/DTD-rebrand-evidencia`. Los tres tests no tienen diff entre 60d2a7a14 y la base candidata.

1. `correo-comprobado.migration.test.ts`: intento 1, líneas 859–874, el mutante revocar/reinvitar fue interceptado por una aserción anterior: `la dirección interna sale de un dato del cliente`, en vez del mensaje de revocación esperado. El SQL del contrato (líneas 305–307) exige forma hexadecimal y prohíbe la subcadena `8001`; la migración (línea 154) deriva la dirección de `extensions.gen_random_uuid()`, cuyo doble local del contrato delega en `gen_random_uuid()`. Inferencia sustentada: una dirección aleatoria legítima puede contener esa subcadena, de modo que esta aserción negativa no demuestra independencia respecto del dato del cliente. No constituye evidencia de defecto de autenticación o de producto. Se conserva el contrato original; no se cambia SQL ni se debilita la asercción objetivo.
2. `solo-superadmin-crea-admin.migration.test.ts`: intento 2, líneas 1044 en adelante, timeout de 20000 ms en `la app invita solo por audit_d1_execute`. Recorre sincrónicamente lib/app/components y lee cada fuente; no ejecuta autenticación ni consulta servicios. Contención de I/O es inferencia, no causa medida en los logs históricos.
3. `correo-comprobacion.test.ts`: índice del intento 2 identifica timeout de 20000 ms en el inventario de caminos que acuñan enlaces. El test recorre app/lib con readdir/stat y lee todas las fuentes con fs síncrono. Misma hipótesis de contención; no se confunde con falla funcional ni se aumenta timeout.

## VALIDACIÓN

Turno físico recibido de Nómina: mensaje `msg_77110f3cb4d0`, después de Tracking. Inicio del comando: `2026-11-25T02:03:07.7967529-04:00`.

Windows 11 Pro 10.0.26300, PowerShell, Node v24.22.1, Vitest 5.1.0. Junction local node_modules al árbol canónico `rebrand-qa-nomina-portal/node_modules`, usado en lectura, sin instalar ni copiar env. SHA256 de pnpm-lock.yaml local y canónico coincidente: `FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D`.

Comando único: `node_modules/.bin/vitest.cmd run lib/portal/__tests__/correo-comprobado.migration.test.ts lib/studio/__tests__/solo-superadmin-crea-admin.migration.test.ts lib/studio/portal/__tests__/correo-comprobacion.test.ts --maxWorkers=1 --no-file-parallelism --reporter=json --outputFile=<evidencia>/focal-original.json`.

Recibos locales: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_9ec8b5c0c2a6/focal-original.json` y `focal-original.log`. PASÓ: 93/93, cero fallidos y cero omitidos, exit 0; fin del comando `2026-11-25T02:03:40.9895643-04:00`, 33,19 s de pared incluyendo arranque y salida. El log conserva el aviso Vite sobre ESM/CommonJS del config y el wrapper NativeCommandError de PowerShell para ese stderr; no es un test fallido.

| Suite | Pasaron/total | Duración del archivo | Caso histórico: duración |
| --- | --- | --- | --- |
| correo-comprobado.migration | 28/28 | 13818,70 ms | revocar/reinvitar: 392,33 ms |
| solo-superadmin-crea-admin.migration | 36/36 | 14879,66 ms | inventario: 1373,84 ms |
| correo-comprobacion | 29/29 | 2176,56 ms | inventario: 2154,25 ms |

Los tres fallos históricos NO REPRODUCIDOS en este entorno y ventana serial. El control de revocación alcanza su mensaje objetivo en esta corrida; no descarta la coincidencia aleatoria anterior. El verde de inventarios bajo ventana serial es compatible con contención histórica, sin demostrar causalidad. Ningún test se modifica porque no se reprodujo un defecto que justificara la corrección autorizada.

Cesión física enviada a `ctx_91f939332ac1` en `msg_00f9d0306e1a`, sin procesos propios de pruebas, compilador, lint, navegador o servidor restantes. Margen físico al cierre: 7866692 KiB libres (7,50 GiB) de 32896324 KiB visibles (31,37 GiB); se comunica también directamente al receptor.

Verify general, producción, servicios externos, env reales y envíos: NO EJECUTADO, excluidos. Solo se usan PGlite embebido y los dobles locales existentes; no se crean credenciales, accesos o enlaces reales.

## COMMITS

Commit que contiene este documento; sin corrección de producto o SQL.

## PR / BRANCH

Rama local; no PR, push, integración ni despliegue autorizados.

## PENDIENTES DE ESTA TAREA

Ninguno del diagnóstico solicitado. Si se desea corregir el riesgo probabilístico o medir contención, requiere encargo separado con reproducción controlada y ventana propia.

## FUERA DE ALCANCE DETECTADO

La aserción probabilística del contrato merece una propuesta de QA separada si no reproduce en el focal autorizado. No se altera bajo un verde aislado. `dtd-cerebro pull --ff-only` continúa rechazado por ramas divergentes; historia ajena preservada.

## HANDOFF AL DIRECTOR

Distinguir diagnóstico por lectura de reproducción efectiva y el verde focal de cobertura bajo carga de verify general. Impacto documental: este handoff; no corresponde actualizar documentación de autenticación ni despliegue. Claim liberado al cerrar escritura; se conserva hijo y junction. Ningún archivo de producto, prueba, migración o autenticación modificado.
