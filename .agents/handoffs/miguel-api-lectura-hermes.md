# Handoff · SDD-0720 — API de solo lectura para Hermes / Miguel

- **Owner:** Worker «Miguel-AI» · **Sesión:** `ses_d6b0063b3ffeLiCH0888JED39q`
- **Ruta / rama:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\Miguel-AI` · `SoftAgentes/Miguel-AI` (base `main` `2736249ee`).
- **Objetivo:** dar a Hermes (bot Miguel) acceso de solo lectura a DTD Studio con cuenta de servicio exclusiva «Miguel – Supervisor» (role viewer), sin escritura, administración, facturación, configuración ni nómina/sueldos; documentar endpoints, credenciales y los cambios recientes de Studio.
- **SDD:** `docs/specs/0720-api-lectura-hermes/spec.md` (done: API viva en producción; credencial pendiente de cargar en Hermes/Miguel).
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

## Producción (hecho el 2026-12-20)

- **Migración 0586 aplicada** a las 21:35:44Z con OK nominal de Sam («Sí: aplico
  0586_api_lectura_servicio en dtd-cargo, publico y creo la cuenta»); ledger md5
  `808586267e7eb22903a119e5111985ba`, 7473 bytes; evidencia
  `/srv/ops/evidencias/apply-0586-dtd-cargo-20261220T213543Z`.
- **PR #905 fusionada** a `main` (`0ebe49b01bfe5c97590041db9bd7746a3624acea`)
  con CI verde en `709f90056` (Calidad local 34m27s, Contratos SQL y Carril).
- **Web publicada** con `publicar-web.sh publicar 0ebe49b0 --aunque-congelado`
  (la web estaba congelada desde 2026-11-01; publicar autorizado por Sam);
  prueba rápida 14/14 y evidencia
  `/srv/ops/evidencias/publicar-web-20261220T231927Z-publicar-0ebe49b0`.
- **Cuenta de servicio creada** con `scripts/provisionar-api-lectura.mjs` dentro
  del contenedor web: id `fb8e57b0-a195-46e9-a1f2-9b15a6ea5a22`, tenant
  `4ede88a0-b9c4-49ff-962b-e5a5014776e6`, nombre «Miguel – Supervisor», rol
  viewer, cinco scopes, 60 rpm. Credencial en
  `/srv/secretos/hermes/miguel-api.env` (root, 0600) del VPS de DTD; no se
  imprimió ni viajó por chat.
- **Prueba viva**: `scripts/prueba-api-lectura.mjs` contra
  `https://dtdcargo.com/api/v1` → 9 de 9 PASÓ (`/me` sin llave 401, `/me` 200
  viewer, shipments/containers/clients/preorders/reports 200, `POST
  /shipments` 403, `GET /admin` 403).
- **Cierre de espera** en rama `codex/cierre-0586`: `retirar-espera.mjs` quitó
  `pendingBelowCutoff` y declaraciones y selló la migración (sha256
  `9b081b06…`, md5 `808586267e7eb22903a119e5111985ba`).

## Estado vivo verificado el 2026-12-21 (solo lectura)

- **Web en producción:** contenedor `dtd-cargo-web-9` con imagen
  `sha-0ebe49b01bfe5c97590041db9bd7746a3624acea` (versión inicial de la API).
- **Credencial:** `/srv/secretos/hermes/miguel-api.env` (root, 0600) con
  `DTD_API_BASE_URL=https://dtdcargo.com/api/v1` y `DTD_API_KEY` (valor no
  impreso). Sigue sin cargarse en el perfil de Hermes/Miguel.
- **Prueba HTTP medida:** `/me` 200 (`cuenta: Miguel – Supervisor`,
  `rol: viewer`, los cinco scopes); `/shipments`, `/containers`, `/clients`,
  `/preorders` y `/reports` 200; `POST /shipments` 403; `/admin` 403.
- **Hallazgo de seguridad pendiente de publicación:** en la web publicada
  (`0ebe49b01`) `/clients` aún devuelve `address`, `contact_name`, `email`,
  `phone` y `rif`. El endurecimiento de #908 (minimización de `/clients`,
  cabeceras de seguridad y allowlist estricta solo con `REQUEST_IP_HEADER`)
  quedó fusionado en `main` (`333564c39c`) pero no se publicó porque `main`
  incluye #872/#873 sin autorización de despliegue. **Recomendación:** no usar
  `/clients` con la llave de Miguel hasta publicar el endurecimiento.
- **Allowlist:** `DTD_API_ALLOWED_IPS` no está definido en producción y
  `REQUEST_IP_HEADER=cf-connecting-ip`; el control aplica al publicar #908.
- **Hermes:** no hay contenedor ni servicio Hermes en el VPS de DTD; el Hermes
  local de Sam está detenido y sin el perfil de Miguel. Falta copiar las dos
  variables al `.env` del perfil (o gestor de secretos del host donde corra
  Miguel) sin pegar la llave en chat.

## Fuera de alcance detectado

- Usuario web humano con 2FA/TOTP (SDD-0706 aprobada sin código).
- Endpoints de facturación/contabilidad/tesorería/nómina (excluidos por
  requisito) y MCP.
- Allowlist de IP: implementada en #908 (opcional `DTD_API_ALLOWED_IPS`, lee
  solo `REQUEST_IP_HEADER`); pendiente de publicar con el endurecimiento.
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
| Prueba viva `scripts/prueba-api-lectura.mjs` contra producción | **PASÓ**: 9 de 9 (antes de publicar, `GET /api/v1/me` daba 404; tras publicar da 401 sin llave y 200 con llave) |
| Migración 0586 aplicada, web publicada y cuenta creada | **PASÓ** (evidencias en «Producción») |

## Pendientes de esta tarea

1. Cargar `DTD_API_BASE_URL` y `DTD_API_KEY` del archivo
   `/srv/secretos/hermes/miguel-api.env` en el perfil de Hermes/Miguel (o su
   gestor de secretos) antes de pasarle el prompt de conexión.
2. Publicar el endurecimiento de #908 cuando se autorice un despliegue que no
   incluya #872/#873; después evaluar `DTD_API_ALLOWED_IPS` con la IP de salida
   fija de Hermes (si la tiene).
3. La web sigue congelada (`CONGELADO` del 2026-11-01): la publicación se hizo
   con `--aunque-congelado`; no se tocó el congelamiento. Decidir con Sam si se
   descongela o se mantiene.
