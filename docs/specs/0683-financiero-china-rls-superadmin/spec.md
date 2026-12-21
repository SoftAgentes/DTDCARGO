---
sdd: "0683"
title: "Financiero China: RLS de las tablas del socio alineada con el candado de superadministrador"
status: done
author: "Worker (sesión Miguel-AI)"
created: 2026-12-20
updated: 2026-12-20
supersedes: null
superseded_by: null
related: ["0059", "0110", "0252", "0356", "0497", "0681"]
confidencialidad: interno
---

# SDD-0683 — Financiero China: candado de superadministrador en RLS

## Problema

El hallazgo de seguridad H-S1 reportado en SDD-0681 (fuera de Git, porque el
repositorio es público) dejó ver que el candado del módulo Financiero China
vivía solo en la aplicación. La matriz RBAC y `SUPERADMIN_ONLY_MODULES` reservan
`financiero-china` a administrador del tenant + superadministrador de plataforma
(`lib/studio/rbac.ts`, `lib/studio/rbac-guard.ts`), pero la RLS de sus tablas
solo comparaba `tenant_id` con `get_user_tenant_id()`.

Además, `authenticated` conservaba `DELETE` directo sobre esas tablas aunque el
borrado del dominio es lógico (`deleted_at`).

La medición de catálogo en producción (2026-12-20, solo `pg_policies` y
`has_table_privilege`) confirmó que las 7 tablas del Financiero China tenían:

- policy `"<tabla> by tenant"` `FOR ALL` a `authenticated` con
  `tenant_id = get_user_tenant_id()`;
- `SELECT`, `INSERT`, `UPDATE` y `DELETE` concedidos a `authenticated`.

Tablas: `supplier_charges`, `supplier_credit_notes`, `currency_conversions`,
`partner_ledger_entries`, `supplier_claim_offsets` (0114) y
`partner_statements`, `partner_statement_lines` (0115).

## Decisión

Nueva migración `0587_financiero_china_rls_superadmin.sql`:

- Reemplaza la policy `"<tabla> by tenant"` de las 7 tablas por
  `"<tabla> superadmin"`: `FOR ALL TO authenticated` con
  `tenant_id = public.get_user_tenant_id() AND public.is_tenant_admin() AND
  public.is_platform_admin()` en `USING` y `WITH CHECK`.
- Mantiene la policy de `service_role` existente.
- Revoca `DELETE` a `anon` y `authenticated` en las 7 tablas; el borrado sigue
  siendo lógico vía `UPDATE deleted_at`.
- Postflight en la propia migración: verifica que no quede la policy vieja,
  que esté la nueva y que `authenticated` no conserve `DELETE`.

No cambia grants de `SELECT`/`INSERT`/`UPDATE`, ni funciones `SECURITY DEFINER`,
ni las vistas/RPC del módulo. Las funciones `SECURITY DEFINER` existentes
(`charge_in_tenant`, `ledger_entry_in_tenant`, `statement_in_tenant`, las de
posting y las de gobierno de cruces) siguen su camino de servicio y validan
tenant/rol donde corresponde.

## Fuera de alcance

- Otros módulos con hallazgos anotados fuera de Git (se tratan por separado).
- Cambios de UI o de la app: el candado de vista/edición ya está en
  `financiero-china` y en SDD-0497.
- Endurecimiento de la API de lectura de Miguel (otra rama de SDD-0720).

## Aceptación

1. `0587_financiero_china_rls_superadmin.sql` aplicada en una base de prueba
   (PGlite): las 7 tablas quedan con policy `superadmin` y sin policy `by tenant`;
   `authenticated` no tiene `DELETE`.
2. En el contrato:
   - `support`, un `admin` del tenant sin `platform_admin`, un superadmin de otro
     tenant y un `platform_admin` sin rol admin no leen ni escriben ninguna de
     las 7 tablas (0 filas / RLS).
   - El `admin` del tenant que además es `platform_admin` lee, inserta y hace
     soft delete; `DELETE` directo sigue denegado.
   - `service_role` conserva acceso completo.
3. Pruebas focales, tipos, lint, build y gates aplicables en verde; CI de la PR
   en la cabeza exacta.
4. Aplicación en producción con OK nominal de Sam que nombre
   `0587_financiero_china_rls_superadmin` y el servidor, según
   `docs/runbooks/aplicar-migraciones-prod.md`, y cierre con
   `retirar-espera.mjs`.

## Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| SGE-00.05 · permisos server-side | cumplimiento | La RLS repite el candado de app y no depende solo de ocultar en UI |
| SGE-00 · separación tenant/rol | cumplimiento | `tenant_id` + admin activo + platform admin; `service_role` conserva su camino |
| SGE-00.02 · defaults seguros | cumplimiento | Rol sin superadmin recibe 0 filas y RLS rechaza escrituras |
| DATOS · minimización | no aplica | No se exponen ni copian datos; migración de seguridad |
| Políticas visuales | no aplica | Sin cambios de UI |

## Reparación de replay (0597, aplicada)

La revisión independiente señaló que el preflight operativo de 0587
(`platform_admins` no vacía) no debe impedir el replay de un branch efímero,
donde el bootstrap fijo de esa tabla se omite (0273/0282) y queda vacía, como
documenta 0388. Como 0587 ya está aplicada y sellada, no se edita: la migración
`0597_reparar_gate_0587_replay.sql` (sólo ledger, patrón 0388) baja ese único
`raise exception` a `raise notice` en la fila del ledger de 0587, sin sembrar
usuarios ni tocar la restricción de RLS. Aplicada en `dtd-cargo` el 2026-12-21
con OK nominal de Sam; su espera fue retirada y quedó sellada en
`supabase/migrations.lock.json` (md5 `55a0945d9d933afe9500e471d7636656`, 4977
bytes).

## Estado

Cumplida:

- PR #907 fusionada a `main` (`524eab93d7a3d0d344b2792fd8a362111aa7ab42`) con
  CI verde (Calidad local 29m26s, Contratos SQL, Carril).
- `0587_financiero_china_rls_superadmin` aplicada en producción (`dtd-cargo`)
  el 2026-12-21T01:00:44Z con OK nominal de Sam; md5
  `3efb292829d8183013f009d82249576b`, 5233 bytes; evidencia
  `/srv/ops/evidencias/apply-0587-dtd-cargo-20261221T010043Z`.
- Catálogo de producción verificado tras aplicar: las 7 tablas tienen policy
  `superadmin` (y `service_role all`), sin la vieja `by tenant`, y
  `authenticated` ya no tiene `DELETE`.
- Espera retirada y migración sellada en `supabase/migrations.lock.json`
  (sha256 `e920184ca1bd665aa3d0c6ba08722a5b9c5b9eee78adfc1f1ff6b787b625793a`).

La reparación de replay 0597 quedó aplicada en producción el 2026-12-21; espera retirada y
sello registrado en `supabase/migrations.lock.json`.
