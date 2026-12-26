---
sdd: "0762"
title: "Reportes Memorizados: auditoría de brecha y persistencia en servidor"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-26
updated: 2026-12-26
supersedes: null
superseded_by: null
related: ["0761", "0760", "0738"]
confidencialidad: interno
---

# SDD-0762 — Reportes Memorizados: auditoría de brecha y persistencia en servidor

Audita la brecha de la implementación de Reportes Memorizados de SDD-0761
(`docs/specs/0761-buscador-universal-y-memorizados/spec.md`) frente al requisito
aprobado de vistas personales y compartidas reales entre usuarios y equipos, y
propone e implementa localmente el contrato de persistencia en servidor. La
migración `0606_reportes_memorizados_servidor.sql` queda en el repositorio
**NO APLICADA A PRODUCCIÓN**; sin push, PR, merge, despliegue, Sentry ni cron
real.

## 1. Auditoría de brecha: `localStorage` frente al requisito

La rama de integración `SoftAgentes/integracion-0760-0761` (base de esta rama)
persiste en `localStorage` por tenant (`crearAlmacenLocal` en
`lib/studio/reportes-memorizados/almacen.ts`, clave
`dtd-reportes-memorizados-v1:<tenantId>`), sin migración ni tabla de servidor.

| Requisito aprobado | Estado con `localStorage` | Evidencia |
|---|---|---|
| Vista personal real (solo su dueño) | **Cumple solo en el mismo navegador/dispositivo.** El modelo y `puedeVerMemoria` filtran por `propietarioId`, pero el aislamiento real es el navegador local; otro dispositivo del mismo usuario no la ve. | `permisos.ts`, `almacen.ts` (`crearAlmacenLocal`), spec 0761 §1.2 |
| Vista compartida real entre usuarios del tenant | **No cumple.** La marca `visibilidad: "compartida"` solo es una regla de modelo/pruebas; dos personas del mismo tenant con navegadores distintos no comparten almacén. | spec 0761 §1.2 («la sincronización entre dispositivos/usuarios queda pendiente»), `almacen.ts` |
| Vista compartida real entre equipos/áreas | **No cumple.** No existe dimensión de equipo ni destinatario; solo la bandera personal/compartida. | `tipos.ts` (sin sujeto de compartición), `permisos.ts` |
| Compartir por rol y/o equipo con permiso ver/editar | **No cumple.** No hay destinatarios ni permisos por compartición. | `permisos.ts` |
| Revocación de acceso | **No cumple.** No hay acceso explícito que revocar; cambiar visibilidad no deja rastro específico de revocación. | `tipos.ts` |
| Multi-dispositivo / multi-usuario | **No cumple.** El almacén vive en el navegador; se pierde al limpiar datos o cambiar de equipo. | `almacen.ts` |
| Ausencia de cifras expuestas | **Cumple parcialmente.** Se guarda solo configuración y se sanea al leer (`parsearEstadoMemorias`), pero los filtros aceptaban claves arbitrarias (p. ej. `cifras`) que no se descartaban. | `almacen.ts`, `memorizados.test.ts` |
| Recalcular período relativo al abrir | **Cumple.** `construirUrlMemoria` recalcula con la fecha de hoy; nunca guarda fechas resueltas de período relativo. | `resolver.ts`, `periodo.ts` |
| Permisos de edición (`puedeEditar`) | **Cumple en modelo/UI local.** La validación del almacén y la UI usan la misma función. | `permisos.ts`, `almacen.ts` |
| Regla de dinero fail-closed (`moduloReports && leeDinero`) | **Cumple en UI/página/buscador.** `actorDe`/página derivan `puedeVerReportes = moduloReports && leeDinero` (accounting/admin). | `app/studio/(app)/reportes-memorizados/page.tsx`, `permisos.ts` |
| RLS y permisos por tenant | **No aplica (sin DB).** No hay tabla ni RLS; el «tenant» local es solo una clave de localStorage. | spec 0761 §5 («sin migración») |
| Historial, autor, fechas, carpetas | **Cumple localmente.** Historial en el JSON local, sin append-only ni auditoría de servidor. | `almacen.ts` |

Conclusión: `localStorage` satisface el flujo de un solo navegador y la
configuración sin cifras, pero **no cumple** las vistas compartidas reales
(usuarios/equipos), la revocación, la sincronización multi-dispositivo ni la
frontera de RLS. Por eso se propone el contrato de servidor siguiente.

## 2. Contrato de persistencia en servidor

### 2.1 Tablas (migración `0606_reportes_memorizados_servidor.sql`, NO APLICADA)

- `public.reportes_memorizados_carpetas`: `id text`, `tenant_id uuid`,
  `propietario_id uuid`, `nombre text` (único por tenant+dueño sin distinguir
  mayúsculas), `creado_en`, `actualizado_en`.
- `public.reportes_memorizados`: `id text`, `tenant_id uuid`,
  `propietario_id uuid` (dueño, `user_id`), `nombre`, `reporte_id`, `ruta_base`
  (ruta interna `/studio/reportes/...`), `periodo jsonb` (solo
  `{tipo:'fijo',desde,hasta}` o `{tipo:'relativo',preset}`), `filtros jsonb`,
  `orden jsonb`, `columnas text[]`, `agrupacion`, `moneda` (`USD|VES|CNY`),
  `comparacion boolean`, `carpeta_id` (misma carpeta del dueño y tenant),
  `visibilidad` (`personal|compartida`), `autor`, `creado_en`,
  `actualizado_en`, `eliminada_en`, `eliminada_por` (baja lógica con rastro).
- `public.reportes_memorizados_accesos`: `id text`, `tenant_id`,
  `memoria_id`, `sujeto_tipo` (`rol|equipo|usuario`), `sujeto_id`, `permiso`
  (`ver|editar`), `otorgado_por`, `otorgado_en`, `revocado_en`, `revocado_por`,
  `motivo_revocacion`. Índice único parcial por destinatario activo
  (`revocado_en is null`); la revocación es lógica y conserva rastro.
- `public.reportes_memorizados_historial`: `id` identity, `tenant_id`,
  `memoria_id`, `fecha`, `autor`, `accion` (incluye `acceso-otorgado` y
  `acceso-revocado`), `detalle`. Append-only: `authenticated` solo tiene
  `SELECT`/`INSERT` y un trigger rechaza `UPDATE`/`DELETE`.

### 2.2 Regla «solo configuración, nunca cifras»

- Las columnas son tipadas y no existe ninguna columna de importes, filas o
  resultados calculados.
- El trigger `reportes_memorizados_validate` valida forma de período, orden,
  columnas, ruta interna y filtros (claves y valores de texto), y **rechaza**
  claves de filtro `cifras`, `filas`, `resultados`, `totales`, `valores`,
  `datos`, `montos`, `importes`, `favorito(s)`.
- `sanearFiltros` en `almacen.ts` descarta esas mismas claves al sanitizar.
- Al abrir, `construirUrlMemoria` recalcula el período relativo con la fecha
  vigente y el motor del reporte vuelve a calcular con datos actualizados.

### 2.3 Permisos, compartición y revocación

- Visibilidad efectiva (`puedeVerMemoria` + RLS `reportes_memorizados_select`):
  tenant del actor, lectura de dinero fail-closed
  (`studio_can_read_money()` = Contabilidad/Administración) y dueño **o**
  vista `compartida`. Si la vista compartida no tiene destinos activos, la ve
  todo el tenant con permiso de reportes; si tiene destinos activos, solo la
  ven quienes coincidan con una compartición activa por `usuario`, `rol` o
  `equipo`.
- Edición (`puedeEditarMemoria` + RLS `reportes_memorizados_update`): exige
  `puedeEditar` (edición del módulo `reports`) y ser dueño, o tener una
  compartición activa con permiso `editar`. Gestionar comparticiones (otorgar y
  revocar) es exclusivo del dueño con `puedeEditar`.
- «Equipo»: el esquema actual no tiene tabla de equipos; el contrato reserva
  `sujeto_tipo='equipo'` y lo resuelve el `ActorMemoria.equipos` en la capa de
  aplicación (fail-closed). En SQL, hasta que exista resolución de equipos, la
  RLS solo concede por `usuario` y `rol`; un acceso `equipo` queda sin efecto en
  base (no abre nada) y se documenta como pendiente de modelo de equipos.
- La regla de dinero es la misma del catálogo real (`puedeVerReporte`):
  `moduloReports && leeDinero`; en base se repite con
  `studio_can_read_money()` y rol `accounting|admin` en escritura.

### 2.4 Interfaz de aplicación

- `lib/studio/reportes-memorizados/almacen-servidor.ts` expone
  `crearAlmacenServidor(puente)` con `cargar`, `crear`, `editar`, `renombrar`,
  `duplicar`, `eliminar`, `crearCarpeta`, `renombrarCarpeta`, `eliminarCarpeta`,
  `compartir` y `revocarAcceso`. Mantiene `ActorMemoria`, la validación
  `puedeEditar` y las operaciones puras de `almacen.ts`.
- El puerto `PuenteMemoriasServidor` recibe siempre el `tenantId` del actor y
  devuelve filas en `snake_case` equivalentes a las tablas; en producción lo
  implementa un adaptador Supabase y en pruebas un doble en memoria con datos
  ficticios (sin Supabase real).
- `crearAlmacenLocal` permanece como adaptador local legado mientras la UI del
  Centro de Reportes Memorizados y el buscador se conectan a las acciones del
  servidor.

## 3. Implementación local

- Migración local `supabase/migrations/0606_reportes_memorizados_servidor.sql`:
  **NO APLICADA a producción**. Número verificado como siguiente libre
  (máximo 0605 en el árbol y en los worktrees revisados). `pnpm sdd:next` no
  completó en esta sesión (quedó colgado tras el aviso de inventario sin
  fetch; se registra como NO COMPLETADO) y se verificó el máximo de migraciones
  por archivos.
- `almacen-servidor.ts` + pruebas nuevas
  `lib/studio/reportes-memorizados/__tests__/almacen-servidor.test.ts` con
  puente ficticio en memoria.
- `permisos.ts` y `tipos.ts`: comparticiones explícitas por rol/equipo/usuario,
  permiso ver/editar, revocación lógica y acciones de historial
  `acceso-otorgado`/`acceso-revocado`, conservando el comportamiento previo sin
  accesos explícitos.
- Pendiente de integración (no hecho en esta pasada): adaptador Supabase del
  puente, server actions del módulo, wiring async de
  `ReportesMemorizadosClient.tsx` y `BuscadorUniversal.tsx` para leer del
  servidor, migración de datos locales existentes (si se desea) y aplicar la
  migración 0606 a producción con OK nominal y runbook.

## 4. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0762-reportes-memorizados-persistencia-servidor/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_17d4588dc103.md` | handoff durable de la tarea |
| `supabase/migrations/0606_reportes_memorizados_servidor.sql` | migración local de tablas, triggers y RLS (NO APLICADA a producción) |
| `lib/studio/reportes-memorizados/tipos.ts` | tipos de acceso/compartición y actor (rol/equipos) |
| `lib/studio/reportes-memorizados/permisos.ts` | compartición por rol/equipo/usuario, ver/editar y revocación |
| `lib/studio/reportes-memorizados/almacen.ts` | filtros prohibidos de cifras, helpers exportados y `accesos` opcional en operaciones puras |
| `lib/studio/reportes-memorizados/almacen-servidor.ts` | almacén de servidor con puerto inyectable y validación `puedeEditar` |
| `lib/studio/reportes-memorizados/__tests__/almacen-servidor.test.ts` | pruebas con datos ficticios y puente en memoria |

No se editan: `lib/studio/reportes/catalogo-reportes.ts`,
`app/studio/(app)/reportes/**`, `app/studio/(app)/reportes-memorizados/**`,
`app/studio/_components/BuscadorUniversal.tsx`, RLS/tablas existentes ni
`supabase/migrations-baseline.json`.

## 5. Criterios de aceptación

1. Auditoría de brecha documentada con lo que cumple y lo que no cumple
   `localStorage` (tabla §1).
2. Contrato de servidor completo (§2): tablas, propietario, tenant, visibilidad,
   compartición por rol/equipo, permisos ver/editar, revocación, RLS por tenant
   y lectura de dinero fail-closed, y regla de solo configuración sin cifras.
3. Migración 0606 versionada e idempotente, con preflight/postflight, **NO
   aplicada** a producción.
4. `almacen-servidor.ts` implementa el contrato manteniendo `ActorMemoria` y
   `puedeEditar`, con pruebas focales usando datos ficticios (mocks, sin
   Supabase real).
5. Pruebas focales, typecheck, ESLint focal, `pnpm docs:check`,
   `pnpm sdd:check`, `pnpm governance:check` y `git diff --check` en verde.
6. Pendientes de integración documentados en spec y handoff.

## 6. Gobernanza

| Política / control | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio (SDD + allowlist) | cumplimiento | esta spec y tabla §4 |
| Permisos y acceso (RBAC / lectura de dinero / fail-closed) | cumplimiento | `puedeVerMemoria`/`puedeEditarMemoria` con accesos, `studio_can_read_money()` y rol accounting/admin en RLS 0606, pruebas de tenant/rol/equipo/revocación |
| Multi-tenant / RLS (AUD-01/AUD-02) | cumplimiento local; aplicación en producción **pendiente de OK nominal** | migración 0606 con RLS y policies por operación; no aplicada |
| Ausencia de cifras / datos financieros expuestos | cumplimiento | columnas tipadas sin importes, trigger que rechaza claves de cifras y `sanearFiltros`; pruebas |
| Datos personales / privacidad | no aplica (captura nueva) | solo guarda configuración de vista y autor; sin PII nueva ni datos de negocio; fixtures sintéticos |
| SGE-00 / MP-01 / AUD-01 / AUD-02 (auditoría y rastro) | cumplimiento | historial append-only con autor/fecha/acción, baja lógica y revocación con motivo |
| Versionado diario / últimas actualizaciones | no aplica | cambio de persistencia sin cambio visible en UI en esta pasada |
| Migraciones / ledger de producción | no conformidad controlada (esperada) | 0606 no aplicada; el ledger de producción queda pendiente hasta OK nominal y runbook |
| Producción / Sentry / cron / publicación | no aplica | tarea local sin push/PR/despliegue |
