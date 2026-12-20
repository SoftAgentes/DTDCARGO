# Handoff · SDD-0720 — API de solo lectura para Hermes / Miguel

- **Owner:** Worker «Miguel-AI» · **Sesión:** `ses_d6b0063b3ffeLiCH0888JED39q`
- **Ruta / rama:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\Miguel-AI` · `SoftAgentes/Miguel-AI` (base `main` `2736249ee`).
- **Objetivo:** dar a Hermes (bot Miguel) acceso de solo lectura a DTD Studio con cuenta de servicio exclusiva «Miguel – Supervisor» (role viewer), sin escritura, administración, facturación, configuración ni nómina/sueldos; documentar endpoints, credenciales y los cambios recientes de Studio.
- **SDD:** `docs/specs/0720-api-lectura-hermes/spec.md` (in-progress: código listo, producción pendiente).
- **Alcance:** API `/api/v1` + migración 0586 + scripts de provisión y prueba viva + OpenAPI/runbook + lista de cambios recientes.

## Decisión de diseño

API REST de solo lectura (no MCP, no OAuth en esta fase), con llave
`Authorization: Bearer dtd_ro_<48 hex>` hasheada SHA-256 en `api_keys`.
La cuenta de servicio es una fila de `api_keys` con `role='viewer'` y scopes
cerrados. El servidor de Hermes no tiene navegador; la alternativa web con rol
`support` + CSV/XLSX queda documentada pero no resuelve la consulta automática.

## Hecho

- **Migración 0586** (`0586_api_lectura_servicio.sql`):
  - `api_keys.api_role` (solo `viewer`), `api_keys.api_scopes` (lista cerrada:
    `shipments:read`, `containers:read`, `clients:read`, `preorders:read`,
    `reports:read`), `api_keys.api_rate_limit_per_minute` (1..600, default 60).
  - RLS de `api_keys`: de `for all` por tenant a solo admin activo del tenant
    (`is_tenant_admin()`); las acciones admin siguen por `audit_d1_execute`.
  - `api_rate_windows` (RLS, grants solo `service_role`) y
    `api_key_consume(uuid, integer)` (SECURITY DEFINER, EXECUTE solo
    `service_role`), que además actualiza `last_used_at`.
  - Declarada en `migrations-baseline.json > pendingBelowCutoff` (pendiente de
    OK nominal de Sam y runbook de producción).
- **Librería** `lib/studio/api-lectura/`:
  - `types.ts` (scopes, rol viewer, límites),
  - `pagination.ts` (cursor opaco, límite 1..100, filtro tupla),
  - `auth.ts` (Bearer, hash, revocada/rol/scopes, RPC de límite, fail-closed),
  - `respond.ts` (headers no-store/rate, 403 escritura, `ErrorConsulta`),
  - `queries.ts` (consultas con filtro explícito `tenant_id` y `deleted_at is
    null`, lista blanca de columnas; pre-órdenes sin dinero; reportes solo
    conteos operativos).
- **Rutas** `app/api/v1/`: `me`, `shipments`, `shipments/[id]`, `containers`,
  `clients`, `preorders`, `reports`, `admin/[[...rest]]`. GET solamente; los
  demás métodos exportados responden 403; admin responde 403 con llave válida.
- **Scripts**:
  - `scripts/provisionar-api-lectura.mjs`: crea/rota la cuenta (nombre «Miguel –
    Supervisor», role viewer, scopes), escribe `.env` 0600 fuera del repo y
    nunca imprime el token. Soporta `--en-seco`, `--rotar`, `--tenant`.
  - `scripts/prueba-api-lectura.mjs`: prueba viva (GET 200 con llave, 401 sin
    llave, POST 403, `/admin` 403); nunca imprime la llave.
- **Documentación para Miguel**:
  - `docs/runbooks/api-lectura-hermes.md` (URL, auth, scopes, límites,
    paginación, endpoints, credenciales, allowlist de IP, alternativa web).
  - `docs/runbooks/assets/api-lectura-hermes/openapi.yaml` (OpenAPI 3.1).
  - `docs/operaciones/cambios-recientes-dtd-studio-2026-12-20.md` (lista de
    cambios de Studio 2026-11-20 a 2026-12-20).
- **Copia UI admin**: aviso de `ApiIntegrationSection` y docblock de tipos
  actualizados para distinguir `dtd_live_` (sin consumidor) de `dtd_ro_`
  (API de lectura SDD-0720).
- **Pruebas**: paginación, auth (hash, revocada, rol, scopes, 429, fallo
  cerrado), consultas (tenant, listas blancas, sin dinero), rutas (GET, scopes,
  403 de escritura/admin), migración 0586 en PGlite (checks, RPC, privilegios,
  RLS) y scripts (provisión y prueba viva).

## Qué necesita Miguel para quedar con acceso

1. OK nominal de Sam para aplicar `0586_api_lectura_servicio` y el runbook
   `docs/runbooks/aplicar-migraciones-prod.md`.
2. Fusionar/publicar la web con esta rama (las rutas `/api/v1` van en `web`).
3. Ejecutar en el servidor `scripts/provisionar-api-lectura.mjs` con
   `--salida` fuera del repo; entregar el archivo por gestor de secretos o
   `.env` del perfil de Hermes (nunca por chat/correo).
4. `node scripts/prueba-api-lectura.mjs` contra `https://dtdcargo.com/api/v1`.

No se creó ninguna cuenta ni se aplicó nada en producción desde esta sesión.

## Fuera de alcance detectado

- Usuario web humano con 2FA/TOTP (SDD-0706 aprobada sin código).
- Endpoints de facturación/contabilidad/tesorería/nómina (excluidos por
  requisito) y MCP.
- Allowlist de IP: la app no la exige; si se quiere, va en proxy/red.
- Editar scopes de llaves `dtd_ro_` desde la UI de Administración.
- La tabla `api_keys` antigua permitía a cualquier miembro del tenant escribir
  llaves por PostgREST; se corrige en la misma migración 0586 (pendiente de
  aplicar en prod).

## Validación

| Comprobación | Resultado |
|---|---|
| Vitest focal de SDD-0720 (paginación, auth, consultas, rutas `/api/v1`, provisión, prueba viva, migración 0586 en PGlite): 7 archivos, 50 casos | **PASÓ** |
| Contratos transversales (`sin-origen-de-la-peticion`, `sin-git-desde-la-app`, `proxy-matcher-contract`, `rbac-api-guard`): 4 archivos, 81 casos | **PASÓ** |
| UI de Administración (`ApiIntegrationSection.test.tsx`) + auth + rutas: 3 archivos, 19 casos | **PASÓ** |
| `pnpm exec tsc --noEmit` | **PASÓ** |
| ESLint sobre lo tocado (0 errores, 0 avisos) | **PASÓ** |
| `pnpm lint` completo (0 errores; 57 avisos preexistentes ajenos al diff) | **PASÓ** |
| `node scripts/check-build.mjs` (next build + postbuild; tsconfig restaurado) | **PASÓ** |
| `pnpm docs:check`, `check-numbering`, `governance:check`, `components:check`, `skills:check`, `rsc-boundary`, `feature-constants` | **PASÓ** |
| `node scripts/check-pending-migration-symbols.mjs` | **PASÓ**: 0 ROJO, 3 AMARILLO declarados (0574, 0584, 0586) |
| `pnpm verify` completo, `sql-tests`, `schema-rebuild`, `e2e`, `migrations-applied` | **NO EJECUTADO** (sin Docker/Playwright/credenciales de prod en este worktree; se corrieron las pruebas focales equivalentes) |
| Prueba viva `scripts/prueba-api-lectura.mjs` contra producción | **NO EJECUTADO**: la 0586 no está aplicada, la web no tiene `/api/v1` (medido: `GET https://dtdcargo.com/api/v1/me` → 404; `/api/studio/kpis` → 401) y no existe llave hasta crear la cuenta |
| Aplicar migración 0586 / crear cuenta / publicar | **NO EJECUTADO**: requiere OK nominal de Sam y el runbook; no se tocó producción |

## Pendientes de esta tarea

1. OK nominal de Sam nombrando `0586_api_lectura_servicio` + servidor, y aplicar con `docs/runbooks/aplicar-migraciones-prod.md`.
2. Publicar la rama/PR y la web (sin push ni merge desde esta sesión).
3. Crear la cuenta de servicio con `scripts/provisionar-api-lectura.mjs` y guardar
   la credencial fuera del repo (0600 / gestor de secretos).
4. Correr `scripts/prueba-api-lectura.mjs` contra producción y adjuntar la salida
   (sin llave) al handoff.
