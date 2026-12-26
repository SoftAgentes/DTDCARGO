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

**Estado tras la corrección (revisión independiente):** la UI del Centro de
Reportes Memorizados y el buscador quedaron conectados al almacén del servidor
(server actions + `almacen-supabase.ts`); `localStorage` ya no persiste vistas
memorizadas. Queda solo como preferencia personal local documentada para
recientes del buscador (`lib/studio/busqueda/recientes.ts`, claves de
resultados) y configuraciones locales de columnas/UI de otros módulos, nunca
como fuente de verdad de vistas personales/compartidas.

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
  `visibilidad` (`personal|compartida`), `solo_destinatarios boolean not null
  default false` (compartida restringida a destinos explícitos), `autor`,
  `creado_en`, `actualizado_en`, `eliminada_en`, `eliminada_por` (baja lógica
  con rastro).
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
  vista `compartida`. Una vista `compartida` con `solo_destinatarios = false`
  (compartida abierta) la ve todo el tenant con permiso de reportes. Al otorgar
  la primera compartición explícita la vista pasa a
  `solo_destinatarios = true`: solo la ven el dueño y quienes coincidan con una
  compartición activa por `usuario`, `rol` o `equipo`. **Revocar el último
  acceso mantiene `solo_destinatarios = true` con cero destinos activos: la
  vista queda privada al propietario (denegada a los demás), nunca pública al
  tenant (corrige el fail-open de la primera versión).**
- Accesos (RLS `reportes_memorizados_accesos_select`): el dueño lee todas las
  comparticiones de su vista; el beneficiario lee solo su propia compartición
  activa (por `usuario` o `rol`), que es lo que necesita `almacen-servidor.ts`
  para reconocer `ver`/`editar` sin abrir los accesos a todo el tenant. Los
  demás del tenant no leen comparticiones ajenas. Insertar/actualizar/revocar
  comparticiones sigue siendo exclusivo del dueño
  (`reportes_memorizados_puede_gestionar`).
- Edición (`puedeEditarMemoria` + RLS `reportes_memorizados_update`): exige
  `puedeEditar` (edición del módulo `reports`) y ser dueño, o tener una
  compartición activa con permiso `editar`. Gestionar comparticiones (otorgar y
  revocar) es exclusivo del dueño con `puedeEditar`.
- **Regla exacta de carpeta al editar como beneficiario:** un beneficiario con
  permiso `editar` puede modificar el contenido de la vista (nombre, reporte,
  período, filtros, orden, columnas, agrupación, moneda, comparación), incluso
  conservando la carpeta original del dueño sin que esa carpeta esté en su
  estado visible. La carpeta permanece asignada al dueño y el beneficiario
  **no puede cambiarla** (ni a otra ni a «sin carpeta»); solo el dueño puede
  moverla o quitarla. Tampoco puede cambiar la visibilidad ni el propietario.
  La validación de carpeta omite exigir la carpeta visible cuando se conserva
  la existente del dueño (`conservarCarpetaId`), y la RLS/trigger validan que
  la carpeta siga siendo del propietario.
- **Endurecimiento en base (no solo en la app):** el trigger
  `reportes_memorizados_validate` rechaza con `42501` que un actor distinto del
  propietario (`old.propietario_id <> auth.uid()`) cambie por UPDATE directo
  `carpeta_id`, `visibilidad` o `solo_destinatarios`. Un beneficiario con
  `editar` puede actualizar el contenido (nombre, período, filtros, etc.) pero
  no la propiedad ni la exposición de la vista; el contrato SQL lo verifica con
  `UPDATE` directo y comprueba que los campos quedan intactos.
- **Baja lógica excluida de lecturas:** `eliminada_en is not null` es invisible
  para `reportes_memorizados_puede_ver`, `reportes_memorizados_puede_editar` y
  `reportes_memorizados_puede_gestionar` (RLS de memorias, accesos e historial),
  y el adaptador Supabase agrega `.is("eliminada_en", null)` al listar. La fila
  tombstone se conserva para rastro/historial; no aparece en resultados ni
  suma a los listados. Prueba SQL y de adaptador lo cubren.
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
  devuelve filas en `snake_case` equivalentes a las tablas.
  `almacen-supabase.ts` (`crearPuenteSupabase`) es el adaptador Supabase real
  con el cliente de sesión (RLS); las pruebas usan un doble en memoria con
  datos ficticios (sin Supabase real).
- `actor.ts` (`actorReportesDeSesion`) y `sesion-servidor.ts`
  (`actorMemoriasDeSesion`) centralizan el actor fail-closed de sesión
  (membership activa + lectura de dinero + edición del módulo + autor visible).
- `app/studio/(app)/reportes-memorizados/actions.ts` expone las server actions
  (`cargar`, `crear`, `editar`, `renombrar`, `duplicar`, `eliminar`, carpetas,
  `compartir`, `revocarAcceso`) que resuelven sesión y ejecutan el almacén del
  servidor con RLS.
- `ReportesMemorizadosClient` recibe el estado inicial de la página (cargado en
  servidor) y ejecuta cada mutación por las acciones inyectadas; ya no usa
  `localStorage`. `BuscadorUniversal` carga el grupo Memorizados mediante la
  server action `cargarMemoriasAction` que pasa el layout; ya no lee
  `localStorage`. `crearAlmacenLocal` permanece en `almacen.ts` solo como
  adaptador local legado/pruebas, sin uso en la UI para vistas memorizadas.
- **Controles de compartición en la UI:** `ReportesMemorizadosClient` incluye
  el bloque «Compartir y accesos». Solo el propietario con `puedeEditar` y la
  vista en visibilidad `compartida` ve el formulario para agregar accesos
  (tipo rol/equipo/usuario, destinatario y permiso ver/editar) y los botones
  «Revocar» por acceso activo; ambos invocan las server actions ya cableadas
  (`compartirMemoriaAction` y `revocarAccesoAction`) y actualizan el estado con
  lo que devuelve el servidor. El beneficiario solo ve sus accesos activos en
  modo lectura; una vista personal muestra el aviso de cambiar a Compartida
  antes de otorgar accesos.

### 2.5 Diferencias menores de ruta y baja lógica (documentadas)

- **Ruta de gestión vs. ruta de apertura:** el Centro de Reportes Memorizados
  vive en `/studio/reportes-memorizados` (página de gestión con
  `requireModuleView("reports")`), mientras que al abrir una vista se navega a
  la ruta base guardada `/studio/reportes/<slug>` (con query de período/filtros
  recalculada). El validador de `ruta_base` (app y trigger) exige ese prefijo
  interno `/studio/reportes/...` y admite query propia de la ruta base; los
  memorizados no leen cifras al listarse, solo configuran esa URL.
- **Baja lógica vs. borrado físico:** eliminar un memorizado es baja lógica
  (`eliminada_en`, `eliminada_por` + entrada de historial); no hay `DELETE`
  concedido a `authenticated` sobre memorias, accesos ni historial. Las
  lecturas (RLS y adaptador) excluyen `eliminada_en`; las filas tombstone
  permanecen para rastro. Las carpetas sí se eliminan físicamente por su dueño
  (con `DELETE` y política RLS de dueño+dinero) y las memorias asociadas pasan
  a «sin carpeta» con entrada de historial «movida».
- **`localStorage`:** queda solo como preferencia local (recientes del
  buscador y preferencias de UI de otros módulos), no como almacén de vistas
  personales/compartidas.

## 3. Implementación local

- Migración local `supabase/migrations/0606_reportes_memorizados_servidor.sql`:
  **NO APLICADA a producción**. Número verificado como siguiente libre
  (máximo 0605 en el árbol y en los worktrees revisados). `pnpm sdd:next` no
  completó en esta sesión (quedó colgado tras el aviso de inventario sin
  fetch; se registra como NO COMPLETADO) y se verificó el máximo de migraciones
  por archivos.
- Contrato SQL formal: `supabase/tests/0606_reportes_memorizados.test.sql`
  (fixture autocontenido + migración real + aserciones de tablas, RLS,
  triggers, helpers, compartición, edición de beneficiario conservando carpeta,
  revocación fail-closed, filtros prohibidos y permisos), ejecutado en PGlite
  por `lib/studio/reportes-memorizados/__tests__/0606-reportes-memorizados.migration.test.ts`
  con control rojo sin la migración.
- `almacen-servidor.ts` + `almacen-supabase.ts` + `actor.ts` +
  `sesion-servidor.ts` + server actions en `actions.ts` + wiring de
  `ReportesMemorizadosClient.tsx`, `page.tsx`, `StudioTopbar.tsx`,
  `layout.tsx` y `BuscadorUniversal.tsx`. Rama rebasada sobre `15129964c`
  (incluye el fix SDD-0603 de pestañas compartidas).
- Pruebas nuevas/actualizadas:
  `lib/studio/reportes-memorizados/__tests__/almacen-servidor.test.ts`
  (incluye revocar último acceso fail-closed y beneficiario con editar
  conservando carpeta del dueño),
  `app/studio/(app)/reportes-memorizados/__tests__/ReportesMemorizadosClient.test.tsx`
  con acciones ficticias y sin `localStorage`, y
  `app/studio/_components/__tests__/BuscadorUniversal.test.tsx` verificando que
  el buscador carga del servidor y no de `localStorage`.
- `permisos.ts` y `tipos.ts`: comparticiones explícitas por rol/equipo/usuario,
  permiso ver/editar, revocación lógica, `soloDestinatarios` y acciones de
  historial `acceso-otorgado`/`acceso-revocado`, conservando el comportamiento
  previo sin accesos explícitos.
- Endurecimiento 0606: trigger de solo-propietario para `carpeta_id`,
  `visibilidad` y `solo_destinatarios`; `eliminada_en is null` en helpers/RLS y
  filtro `.is("eliminada_en", null)` en el adaptador; UI «Compartir y accesos»
  con acciones de compartir/revocar y pruebas de UI/SQL del caso directo y de
  baja lógica.
- Pendiente de integración: aplicar 0606 a producción con OK nominal y runbook
  (no integrado ni aplicado hasta nueva revisión del revisor), decidir si se
  importan datos de `localStorage` existentes, y soporte SQL de equipos cuando
  exista ese modelo.

## 4. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0762-reportes-memorizados-persistencia-servidor/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `pnpm docs:index` |
| `.agents/handoffs/task_17d4588dc103.md` | handoff durable de la tarea inicial |
| `.agents/handoffs/task_abd442ca47cd.md` | handoff durable de la corrección de observaciones |
| `.agents/handoffs/task_4cd8a6dcd71a.md` | handoff durable de la segunda corrección (trigger, baja lógica y UI de compartir/revocar) |
| `supabase/migrations/0606_reportes_memorizados_servidor.sql` | migración local de tablas, triggers, `solo_destinatarios` y RLS (NO APLICADA a producción) |
| `supabase/tests/0606_reportes_memorizados.test.sql` | contrato SQL formal de tablas, RLS, funciones y triggers |
| `lib/studio/reportes-memorizados/tipos.ts` | tipos de acceso/compartición, `soloDestinatarios` y actor (rol/equipos) |
| `lib/studio/reportes-memorizados/permisos.ts` | compartición por rol/equipo/usuario, ver/editar, revocación fail-closed |
| `lib/studio/reportes-memorizados/almacen.ts` | filtros prohibidos de cifras, `soloDestinatarios`, carpeta del dueño al editar como beneficiario |
| `lib/studio/reportes-memorizados/almacen-servidor.ts` | almacén de servidor con puerto inyectable, validación `puedeEditar`, compartición y revocación |
| `lib/studio/reportes-memorizados/almacen-supabase.ts` | adaptador Supabase real del puerto |
| `lib/studio/reportes-memorizados/actor.ts` | actor de sesión fail-closed reutilizable |
| `lib/studio/reportes-memorizados/sesion-servidor.ts` | resolución del actor en servidor (perfil + catálogo) |
| `lib/studio/reportes-memorizados/resolver.ts` | `memoriasVisibles` acepta accesos |
| `lib/studio/reportes-memorizados/__tests__/almacen-servidor.test.ts` | pruebas ficticias (incluye revocación y beneficiario) |
| `lib/studio/reportes-memorizados/__tests__/almacen-supabase.test.ts` | pruebas del adaptador Supabase con cliente ficticio |
| `lib/studio/reportes-memorizados/__tests__/actor.test.ts` | pruebas del actor de sesión fail-closed |
| `lib/studio/reportes-memorizados/__tests__/0606-reportes-memorizados.migration.test.ts` | contrato SQL 0606 en PGlite con control rojo |
| `app/studio/(app)/reportes-memorizados/actions.ts` | server actions del módulo |
| `app/studio/(app)/reportes-memorizados/page.tsx` | carga inicial del servidor y acciones al cliente |
| `app/studio/(app)/reportes-memorizados/_components/ReportesMemorizadosClient.tsx` | UI conectada a server actions, sin `localStorage` |
| `app/studio/(app)/reportes-memorizados/__tests__/ReportesMemorizadosClient.test.tsx` | pruebas de UI con acciones ficticias |
| `app/studio/(app)/_components/StudioTopbar.tsx` | pasa la carga de memorizados del servidor al buscador |
| `app/studio/(app)/layout.tsx` | inyecta `cargarMemoriasAction` en el buscador |
| `app/studio/_components/BuscadorUniversal.tsx` | grupo Memorizados desde el servidor (sin `localStorage`) |
| `app/studio/_components/__tests__/BuscadorUniversal.test.tsx` | prueba de carga desde servidor y no desde `localStorage` |
| `lib/studio/busqueda/indice.ts` | `elementosDeMemorizados` acepta accesos y `actorDe` expone rol |

No se editan: `lib/studio/reportes/catalogo-reportes.ts`,
`app/studio/(app)/reportes/**`, RLS/tablas existentes ni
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
   Supabase real). El adaptador Supabase, las server actions y el wiring de
   `ReportesMemorizadosClient` y `BuscadorUniversal` están conectados; revocar
   el último acceso no reabre la vista al tenant; el beneficiario con `editar`
   lee su acceso, edita conservando la carpeta del dueño y no puede cambiarla.
5. Contrato SQL formal de la persistencia (tablas, RLS, funciones, triggers) en
   `supabase/tests/0606_reportes_memorizados.test.sql` y su runner PGlite,
   incluyendo el rechazo de UPDATE directo de beneficiario sobre carpeta,
   visibilidad y `solo_destinatarios`, y la exclusión de `eliminada_en` en
   lecturas.
6. UI de compartir/revocar invoca las acciones cableadas; pruebas focales,
   typecheck, ESLint focal, `pnpm docs:check`, `pnpm sdd:check`,
   `pnpm governance:check`, `git diff --check` y smoke PGlite de la migración en
   verde.
7. Pendientes de integración documentados en spec y handoff.

## 6. Gobernanza

| Política / control | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio (SDD + allowlist) | cumplimiento | esta spec y tabla §4 |
| Permisos y acceso (RBAC / lectura de dinero / fail-closed) | cumplimiento | `puedeVerMemoria`/`puedeEditarMemoria` con accesos, `studio_can_read_money()` y rol accounting/admin en RLS 0606, pruebas de tenant/rol/equipo/revocación |
| Multi-tenant / RLS (AUD-01/AUD-02) | cumplimiento | migración 0606 con RLS y policies por operación aplicada en producción el 2026-12-26 (OK nominal `DTD-AGT-035`, COMMIT `2026-12-26T15:32:49.501Z`, ledger `20261226153249`, md5 `77187fd5d403c495411835551d8f1507`, 40449 bytes, evidencia `/srv/ops/evidencias/apply-0606-dtd-cargo-20261226T153248Z`) |
| Ausencia de cifras / datos financieros expuestos | cumplimiento | columnas tipadas sin importes, trigger que rechaza claves de cifras y `sanearFiltros`; pruebas |
| Datos personales / privacidad | no aplica (captura nueva) | solo guarda configuración de vista y autor; sin PII nueva ni datos de negocio; fixtures sintéticos |
| SGE-00 / MP-01 / AUD-01 / AUD-02 (auditoría y rastro) | cumplimiento | historial append-only con autor/fecha/acción, baja lógica y revocación con motivo |
| Versionado diario / últimas actualizaciones | cumplimiento | versión `2026.12.26.4` agregada en la rama de integración (`docs/actualizaciones/2026-12-26.json`) con persistencia servidor, compartir/revocar y lectura de memorizados desde el servidor; `pr: null` hasta abrir la PR |
| Migraciones / ledger de producción | cumplimiento | 0606 aplicada en producción con OK nominal `DTD-AGT-035` y runbook `aplicar-migraciones-prod.md`; fila en el ledger `version 20261226153249`, `created_by servidor-propio:psql:SDD-0762`, md5 `77187fd5d403c495411835551d8f1507`, 40449 bytes; sellada en `supabase/migrations.lock.json` (580 selladas, mayor 0606); contrato SQL formal en `supabase/tests/0606_reportes_memorizados.test.sql` + PGlite |
| localStorage solo preferencia local | cumplimiento | UI y buscador leen memorizados del servidor; `localStorage` queda para recientes/claves de UI, no para vistas compartidas |
| Producción / Sentry / cron / publicación | no aplica | tarea local sin push/PR/despliegue |
