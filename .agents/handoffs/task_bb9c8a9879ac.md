# Director/Worker · Directorio temporal del fixture de Tracking

## OBJETIVO ORIGINAL

Corregir el único fallo del contrato de entorno registrado en [la matriz conjunta](task_461468190159.md): `TEMP` figuraba como configuración de la aplicación porque el fixture del banco Datos y Plan lo leía para el `outdir` de esbuild. Encargo instrumental asociado a SDD-0688. La aceptación de producto se mantiene en su revisión independiente.

- Task `task_bb9c8a9879ac`, Dispatch `ctx_5d1dbee55a4a`, sesión y claim `ead511c6-5a28-41fd-b4ba-cfab37a712d8`.
- Worktree `tracking-tmpdir-fixture-0688`, rama `SoftAgentes/tracking-tmpdir-fixture-0688`, base `d68f97c26a4a4eb424d0e2540b36165aee700a29`.
- Allowlist exacta `scripts/fixtures/tracking-edicion-producto-build.mjs` y este handoff. Los recibos de comprobación se guardaron fuera del repositorio. El contrato y la documentación canónica ya cubren el comportamiento y no necesitan cambios.

## COMPLETADO

El fixture obtiene el directorio temporal del sistema con `tmpdir()` de Node. Conserva el sufijo `tracking-producto-bundle`, el modo `write: false` de esbuild y la ruta de evidencia bajo `LOCALAPPDATA`. La entrada, opciones del banco, CLI y formato de los recibos conservan sus definiciones.

## VALIDACIÓN

Node 24.22.1 y dependencias del lock existente `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`, mediante junction al proveedor `rebrand-qa-gate-reparado`.

| Comprobación | Resultado |
| --- | --- |
| Contrato completo `scripts/__tests__/env-example-contract.test.ts`, una corrida serial | **PASÓ** 42/42, exit 0. Incluye el inventario de todas las raíces del contrato y sus negativos por nombre y ruta. |
| Equivalencia de base y candidato con `TEMP` presente y ausente | **PASÓ**, exit 0. Con el valor ficticio presente, ambos usan la misma ruta. Si falta, la base falla con `ERR_INVALID_ARG_TYPE` y el candidato usa el directorio alternativo que entrega el doble de `node:os`. |
| Salida y recibos | **PASÓ**. El fixture real ejecutado con dobles usa la misma entrada versionada y `write: false` en las dos variantes. Se compararon byte por byte los dos HTML, los dos manifiestos y las líneas de salida entre las tres ejecuciones que completaron. La prueba sustituyó esbuild y el entorno en memoria. |
| ESLint focal con `--max-warnings 0` | **PASÓ**, exit 0. |
| Bundle real, navegador, matrices de producto y `pnpm verify` | **NO EJECUTADO**. El doble verifica la resolución de la ruta y los recibos, con los mismos módulos de entrada para todas las comparaciones. |

La base histórica del inventario conserva su resultado documentado de 277/278. El 42/42 del candidato corresponde exclusivamente al contrato de entorno. Los 124 y 127 casos de producto se conservan como evidencia previa.

## COMMITS

Commit local de este handoff y el fixture. Blobs Git del fixture: base `ec1fe273aaf45fce1ebecf9adec617e52580e103` y candidato `ee7d85287035a06a964a007066493ca99f8ee30c`.

| Evidencia | SHA-256 |
| --- | --- |
| Fixture base | `14fcc378f75fe63d31c9208cbee5e872208f67a749f2e53360694cb96b4253f8` |
| Fixture candidato | `63596741e133bea7ca29e9401dc5cbc0772dfc488f64b0fefb21d1bf90f4fcdb` |
| `entorno.log` | `8d21549731dbd165b6a07a20c8aa738bb5382e168bf9951dd9e574f86b33b335` |
| `equivalencia.mjs` | `055c1dcafe9de1d7ef9517c1968d71d602b09f298afb09b5d41fa99f4ca68006` |
| `equivalencia.json` | `55ba7da7ce0b4efbc3653d644f7e3d0bdd66c70e5ce16cb1b65a1f20800a8b4c` |

## PR / BRANCH

`SoftAgentes/tracking-tmpdir-fixture-0688`, entrega local sin push ni PR.

## PENDIENTES DE ESTA TAREA

Revisión de Dirección del commit y el recibo.

## FUERA DE ALCANCE DETECTADO

Los bloqueos de lint global y los demás hallazgos de la matriz conjunta conservan sus encargos propios.

## HANDOFF AL DIRECTOR

Evidencia en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_bb9c8a9879ac/`. `entrega.json` registra el commit, la base y los hashes de los comprobantes. Se verificó el cierre de los procesos del banco y se cedió la ventana ligera a `ctx_adbd9b93b16f` con recibo Orca `msg_c9f24d8ccfac`. Dirección recibió la copia `msg_5aad1c39d160`.
