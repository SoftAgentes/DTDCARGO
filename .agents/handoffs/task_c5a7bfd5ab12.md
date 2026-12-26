# Handoff — task_c5a7bfd5ab12 · Aplicación de 0606 en producción (SDD-0762)

- **Fecha:** 2026-12-26
- **Owner / sesión:** Worker Orca `orca_session_id:de1290e5-819f-4612-8551-6ebc4eed6b81`
- **Task / dispatch:** `task_c5a7bfd5ab12` / `ctx_7aa4225bdbbe`
- **Repositorio / worktree / rama:** `SoftAgentes/DTDCARGO` · `arowana` · `SoftAgentes/integracion-0760-0761` (base del paquete `d3358ca5095632ff717a9f824e4ffd93a5985449`)
- **SDD:** `0762` (`docs/specs/0762-reportes-memorizados-persistencia-servidor/spec.md`)
- **OK nominal:** `DTD-AGT-035` — «Sam dio el OK NOMINAL (DTD-AGT-035): aplicar la migracion 0606_reportes_memorizados_servidor en produccion (VPS Contabo dtd-cargo) con respaldo y rollback segun docs/runbooks/aplicar-migraciones-prod.md, ANTES de fusionar la PR #960 (migrate-first).»
- **Estado:** **APLICADA EN PRODUCCIÓN** · PR #960 NO fusionada ni publicada por este Worker; migración 0606 sellada localmente en el candado; sin push.

## Paquete preparado

- Comando: `node infra/ops/migraciones/preparar.mjs --sha d3358ca5095632ff717a9f824e4ffd93a5985449 --migracion 0606_reportes_memorizados_servidor --sdd 0762 --salida C:\Users\hailu\AppData\Local\Temp\opencode\paquete-0606-20261226-153120`
- `sha` = `d3358ca5095632ff717a9f824e4ffd93a5985449`
- `blob` = `a969b5ab7c65ba6979b39db440c19ba5eb8cde88`
- `blob_md5` = `77187fd5d403c495411835551d8f1507`
- `blob_bytes` = `40449`
- `created_by` = `servidor-propio:psql:SDD-0762`
- `aplicar_md5` = `731fd8e45ab65435eb9279906574301c`
- `espera_declarada=no` (`pendingBelowCutoff` del checkout ya venía vacío; por eso `retirar-espera.mjs` devolvió código 3 «no hay espera que retirar» y se selló con `scripts/migrations-lock.mjs sellar`).

## Aplicación y evidencia

- Lectura previa (`--paso previa`): PASÓ; evidencia remota
  `/srv/ops/evidencias/previa-0606-dtd-cargo-20261226T153215Z`.
- Aplicación (`aplicar-remoto.sh` con `MIGRACIONES_SSH`/`MIGRACIONES_SCP` de
  `C:\Windows\System32\OpenSSH`, `--autorizacion` con `DTD-AGT-035`): PASÓ
  (código 0). El servidor tenía `aplicar.sh 7a1665abc2d1…` y `migracion.sh
  18b7bbe4be03…`, iguales al checkout.
- **COMMIT:** `2026-12-26T15:32:49.501Z`.
- **Ledger de producción (`supabase_migrations.schema_migrations`):**
  - `version`: `20261226153249`
  - `name`: `0606_reportes_memorizados_servidor`
  - `created_by`: `servidor-propio:psql:SDD-0762`
  - `md5(statements[1])`: `77187fd5d403c495411835551d8f1507` (coincide con el blob)
  - `length(statements[1])`: `39574` caracteres; `blob_bytes` del archivo: `40449` bytes UTF-8; verificación reportó 40449 bytes y md5 del blob.
  - Conteo de filas del ledger en la verificación: `592`.
- **Verificación:** 8 funciones creadas/reemplazadas con cuerpo vivo igual al
  archivo; `SECURITY DEFINER`, `search_path=""`, `EXECUTE anon=false` en todas;
  `authenticated` solo en `reportes_memorizados_puede_ver/editar/gestionar`.
- **Evidencia remota:** `/srv/ops/evidencias/apply-0606-dtd-cargo-20261226T153248Z/`
  (`AUTORIZACION.txt`, `IDENTIDAD.txt`, `SHA256SUMS`, `previa.sql/.out/.err`,
  `aplicar.sql/.out/.err`, `verificar.sql/.out/.err`, `registro.txt`).
- **Rollback disponible (runbook §8):**
  - Fallo antes del COMMIT (códigos 5/6): la transacción se deshace entera;
    aquí no ocurrió.
  - Aplicada y web nueva falla: `publicar-web.sh volver` a la imagen anterior y
    `congelar`; la base nueva es aditiva y compatible con la web vieja.
  - Deshacer el cambio en la base: migración nueva numerada con su PR, pruebas y
    OK nominal (no se edita el ledger).
  - Último recurso: restaurar respaldo según `docs/runbooks/backup-restore-servidor.md`
    (dump diario cifrado `pg-dump-to-s3.sh`; restore solo con decisión de Sam).
  - No se tomó un dump adicional desde `aplicar.sh` (el runbook no lo pide);
    `0606` es aditiva, idempotente y el apply+ledger van en una sola transacción.

## Candado y cierre local

- `node infra/ops/migraciones/retirar-espera.mjs 0606_reportes_memorizados_servidor --md5 77187fd5d403c495411835551d8f1507`: código 3 (no estaba en `pendingBelowCutoff`, no hay espera que retirar).
- `node scripts/migrations-lock.mjs sellar 0606_reportes_memorizados_servidor --md5 77187fd5d403c495411835551d8f1507`: PASÓ; selló `sha256 66f665474fd7fd4074a0a6d48932fc6225ee2dc80531274663195649d2e1cc11`, `md5 77187fd5d403c495411835551d8f1507`, `bytes 40449`, `ledger {fecha: 2026-12-26, forma: exacta}`.
- `node scripts/migrations-lock.mjs`: PASÓ — 580 selladas (mayor 0606), 0 esperas sin sellar, 0 nuevas sin sellar, historia comparada contra `aef50e312ba1`.
- Cambio local en `supabase/migrations.lock.json` (y este handoff/spec) listo para el commit de cierre; sin push.

## Siguientes pasos para Dirección (PR #960)

1. La PR #960 fue preparada sobre la cabeza `d3358ca5095632ff717a9f824e4ffd93a5985449` (paquete aplicado). Fusionar con `--match-head-commit` según corresponda (si se publica antes el commit de cierre del candado, actualizar el SHA de cabeza y conservar el paquete aplicado).
2. Al fusionar a `main`, la publicación automática sigue el runbook: si está congelada, descongelar y lanzar `publicable.yml`; si no, `dtd-cargo-publicar.timer` publica en ~1 min. Confirmar que la puerta de migraciones vea `0606_reportes_memorizados_servidor` en el ledger (ya está).
3. Este Worker no fusionó ni publicó; no aplicó otra migración ni cambió CI.
