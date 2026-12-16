# SDD-0688 F18 · candidato local migrate-first

Fecha 2026-12-03. Responsable de la extracción: Codex Worker, sesión
`orca_session_id:aeec77a9-577e-463a-8459-bc342965a7c5`, tarea
`task_b573ef102f38`, despacho `ctx_ed0cdfdf4f47`.
Estado: listo para revisión local. F18 sigue pendiente.

## OBJETIVO ORIGINAL

Extraer el SQL de paginación y conteos de Facturación, su contrato y su espera
para una primera revisión migrate-first. La etapa web depende de la aplicación
y del cierre acreditado de 0573.

## COMPLETADO

- Se copiaron los blobs de `d15acdb0cf6f917a6508ca717c1c661f041f87a8`. La
  consulta añade la función `public.studio_invoice_page`, de lectura,
  `SECURITY INVOKER` y con ejecución para `authenticated`. La base revisada
  carece de consumidores de ese símbolo, por lo que se preserva el flujo web
  actual. Compatibilidad revisada estáticamente.
- El delta del baseline añade únicamente `pendingBelowCutoff.0573_facturacion_pagina_y_conteos`
  con el orden migrate-first, requisito de OK nominal y catálogo y ledger
  **NO VERIFICADOS**. El delta total se limita a ambos SQL, el baseline y este
  handoff. La SDD ya identifica la dependencia de F18. El impacto documental de
  esta extracción queda registrado aquí.

## VALIDACIÓN

| Comprobación | Resultado |
| --- | --- |
| Comparación byte a byte y Git/MD5 con la fuente | PASÓ. Migración: blob `50c71b5381ed6ebcf96c71789bb683c1f8b99648`, MD5 `60e55d128cc2f5d2620a5e7855b64d53`, 7271 bytes. Contrato: blob `8b6987a9150706c9154ed7a0a4b68aacb350910b`, MD5 `110ff281e00d23a914aea069b56271d2`, 9256 bytes. |
| `git diff --check` y allowlist | PASÓ, delta contra base y cuatro rutas autorizadas. |
| `node scripts/check-pending-migration-symbols.mjs` | PASÓ, 0 ROJO y 0 AMARILLO. El candidato carece de llamadas web a la RPC y de declaraciones de excepción. |
| `node scripts/migrations-lock.mjs` | PASÓ, 557 selladas, una espera sin sellar (0573) y 0 nuevas sin sellar. Historia comparada con `9b5f3e445a9f`. |
| `node scripts/check-numbering.mjs` | PASÓ, comando de `sdd:check`, 698 specs y 558 migraciones. Se usó Node directamente porque el lanzador pnpm inició una instalación implícita que se interrumpió. |
| `infra/ops/migraciones/preparar.mjs` | PASÓ en la fuente. Paquete de revisión sobre el commit que contiene este documento en `%TEMP%/dtd-f18-0573-migrate-first-local`. |
| PostgreSQL, CSV y suite de producto | NO EJECUTADO en esta tarea. Se cotejó el recibo previo según el detalle siguiente. |
| Catálogo, ledger y lectura previa | NO EJECUTADO. Estado real de 0573: NO VERIFICADO. |

El recibo `%TEMP%/dtd-f18-pg17-native-d15acdb0/recibo-nativo.json` identifica
`d15acdb0cf6f917a6508ca717c1c661f041f87a8` y el SHA-256 de la migración
`5ce36f3de704a2fb6c932e9c3e0916e4d61aad77649b39a81d03fd80379f3590`, que
coincide con los bytes extraídos. Registra PostgreSQL nativo 17.12, clúster
local detenido, roles PostgreSQL y claims sintéticos y contrato aprobado con 201
y 1201 filas. El runner inserta el SQL de la migración en el contrato y ajusta
su manejo de transacción para conservar el fixture durante el contraste CSV.
El recibo reporta 0 filas pagadas en el CSV legado frente a 1 con la RPC, y
orden de CSV igual a página 2 de 50 filas sobre 201. El recibo tiene huella de
la migración y referencia el contrato vía SHA de fuente y runner. Acredita
el fixture y consumidores de esa fuente. El esquema vivo, el ledger de prueba
del §2, la previa y la corrida canónica de la PR quedan sin acreditar.

## COMMITS

Commit que contiene este documento: extracción fiel de los SQL y registro de espera.

## PR / BRANCH

- Base local comprobada: `9b5f3e445a9fbbb2746503bad5a8362d47c77f13` (merge #878).
- Rama `SoftAgentes/0688-f18-migrate-first-local`, worktree
  `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0688-f18-migrate-first-local`.
- Publicación y PR pendientes de autorización. El encargo terminaba localmente.

## PENDIENTES DE ESTA TAREA

Ninguno para entregar el candidato a revisión local.

## FUERA DE ALCANCE DETECTADO

El recibo nativo no aporta un MD5 de ledger del entorno de prueba. El preparador
avisa que la cabecera carece del literal «NO APLICADA A PRODUCCIÓN». La cabecera
existente indica que la aplicación real carece de autorización. Se preservó la
identidad del blob y se requiere comprobar estado real en catálogo y ledger.

## HANDOFF AL DIRECTOR

- **Antes de publicar la rama/PR:** confirmar el corte SQL primero y obtener la
  autorización de publicación correspondiente. El §2 es compatible con una
  PR de solo SQL y espera. El paquete aceptado y el gate en 0 ROJO y 0 AMARILLO
  permiten revisión local. El aviso de cabecera del preparador es informativo.
- **Antes de pedir el OK de aplicación:** validar CI verde y revisión previa
  sobre la cabeza exacta de la PR, regenerar desde esa cabeza, decidir si el
  ensayo formal en entorno de prueba aplica conforme al §2 y, si aplica,
  obtener evidencia de MD5 en su ledger. Coordinar la hora real y la lectura
  previa autorizada de catálogo y ledger. Si la previa muestra una 0573
  registrada o una función homónima, resolver el hallazgo antes de aplicar.
  El OK debe nombrar 0573, sus bytes/MD5, el servidor, la evidencia y la vuelta atrás.
- **Después de aplicar y verificar:** fusionar la PR SQL con autorización según
  §5, retirar la espera y sellar según §6 con el MD5 comprobado del ledger.
  Preparar la etapa web tras constancia del cierre. Release y publicación web
  tienen sus autorizaciones propias.
- Claim de escritura a liberar al terminar el commit y la verificación.

## Publicación de la PR SQL

Despacho `ctx_612d08a1b4de`, tarea `task_f6c420170f7a`, sesión
`orca_session_id:fb18e36b-10ec-4696-bb55-a3e931a8d845`. Autorizado publicar
esta rama y abrir la PR de solo SQL. Se incorporó `main` en
`6f02f645526e5032cedbb90d09fade1f669f2656` en la rama propia. El diff conserva
las cuatro rutas y ambos blobs SQL del candidato `202624d5a998e96bbd8d8ab588ab292707c30033`.
El bloqueo de migraciones, la numeración y el gate de símbolos pasaron contra
esa base. La espera de 0573 sigue sin sellar.

Se cotejó además `%TEMP%/dtd-f18-pg17-native-d15acdb0/recibo-paquete-nativo.json`.
El recibo registra previa y verificación del paquete anterior en PostgreSQL
17.12 desechable con un rol migrador sin superusuario. Registra 7271 bytes en
el ledger sintético y MD5 `60e55d128cc2f5d2620a5e7855b64d53`. Se conserva
como evidencia local complementaria. El ensayo formal en un entorno de prueba,
el catálogo y el ledger del servidor quedan pendientes de la etapa de aplicación.
La PR registra la identidad del paquete regenerado y sus comprobaciones de CI.

## Corrección solicitada en la PR #882

Tarea `task_e991187a07eb`, despacho `ctx_79e3fb78e54d`. Sobre
`d2fee7fad984bf80c4b477847181d5a79bb82ba7` se corrigió únicamente el
contrato SQL. La llamada identifica la factura sintética
`F-FICTICIO-000201`, que tiene la tasa sembrada, y exige su código y
los tres valores JSON completos mediante `IS DISTINCT FROM`.

| Contrato | Variante de RPC | PostgreSQL 17.12 desechable |
| --- | --- | --- |
| Original | Exacta | PASÓ |
| Original | Sin las tres claves | PASÓ, reproduce el falso verde |
| Corregido | Exacta | PASÓ |
| Corregido | Sin las tres claves | FALLÓ por la aserción de tasa, `P0001` |
| Corregido | Tres valores SQL NULL en la proyección | FALLÓ por la misma aserción, `P0001` |

El runner y el recibo están en
`%TEMP%/dtd-f18-pr882-task_e991187a07eb/{contrastar.cjs,recibo.json}`.
El ensayo usa un clúster nuevo en loopback, con rollback del fixture y
cierre comprobado. SHA-256 del contrato corregido
`4db8c2d5e70fb57b07a8551999bb828dca05af38b969069e5a5890553c5c5b3a`.
El blob de la migración sigue siendo
`50c71b5381ed6ebcf96c71789bb683c1f8b99648`; las variantes solo existieron
en el runner efímero. La nueva cabeza requiere CI y revisión independiente.

## F18 · aplicación de 0573 en producción · 2026-12-07

La migración `0573_facturacion_pagina_y_conteos` se confirmó en producción `dtd-cargo` a las 04:12:53 UTC. La verificación del servidor encontró una entrada con versión `20261207041253`, MD5 `60e55d128cc2f5d2620a5e7855b64d53` y 7271 bytes. El registro tenía 570 entradas en ese momento. El cuerpo de `studio_invoice_page` coincidió con el archivo. La función usa los permisos del invocador, con ejecución para `authenticated` y sin ejecución para `anon`.

A las 04:13:17 UTC se fusionó la [PR #882](https://github.com/SoftAgentes/DTDCARGO/pull/882) en `9efc6883d8876d1697ce9560da89b8936e5c8189`. El comprobante de la transacción y la verificación se conserva en `/srv/ops/evidencias/apply-0573-dtd-cargo-20261207T041253Z/`.

> Autorizo aplicar 0573 en producción dtd-cargo y fusionar la #882 después de verificarla.

Este cierre retira la espera de 0573 y sella sus huellas. La incorporación de la pantalla de Facturación y la publicación web son etapas posteriores.

La validación local del sello pasó las 23 pruebas del candado, sin omisiones. El control de símbolos registró cero rojos y cero amarillos. Pasaron la numeración, el índice documental, la gobernanza y la comprobación del diff. El SQL de la migración conserva el blob de la #882.
