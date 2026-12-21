---
sdd: "0720"
title: "API de solo lectura para Hermes / Miguel: cuenta de servicio viewer con llave dtd_ro_"
status: done
author: "Worker (sesión Miguel-AI)"
created: 2026-12-20
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0128", "0286", "0622", "0706"]
confidencialidad: interno
---

# SDD-0720 — API de solo lectura para Hermes / Miguel

## Problema

Sam pidió conectar a Hermes con un bot llamado Miguel para que vea DTD Studio en
solo lectura, con una cuenta de servicio exclusiva («Miguel – Supervisor»), sin
escritura, aprobación, administración, facturación, configuración ni
nómina/sueldos. Miguel pidió, preferentemente, una API con llave o OAuth,
scopes de lectura, límites, paginación y documentación OpenAPI.

Lo medido en `main` antes de este cambio:

- La única API del Studio (`app/api/studio/**`) exige sesión de Supabase por
  cookie (`requireStudioSession`). El servidor de Hermes no tiene navegador.
- `public.api_keys` (SDD-0128, migr 0193) modela la gestión de llaves, pero su
  consumo era un follow-up explícito: «sin consumidor, estas filas no autorizan
  ni disparan nada».
- No existe rol `viewer`/`read_only` en `user_tenants`; el rol `support` es
  solo lectura en la UI, pero no sirve para un servidor sin sesión web.
- La RLS de `api_keys` (0193) era `for all` por tenant: cualquier miembro
  autenticado del tenant podía leer o escribir llaves por PostgREST. Con un
  consumidor real eso sería una escalada de permisos.

## Decisión

API REST de solo lectura bajo `/api/v1`, autenticada con llave de API tipo
`Authorization: Bearer dtd_ro_<48 hex>` (no MCP, no OAuth en esta fase). La
llave se guarda solo como SHA-256 (`api_keys.key_hash`). La cuenta de servicio
es una fila de `public.api_keys` con `api_role = 'viewer'` (único valor
admitido), nombre visible y `api_scopes` de una lista cerrada.

### Scopes (lista cerrada, también en la migración 0586)

| Scope | Recurso | Qué expone |
|---|---|---|
| `shipments:read` | `GET /api/v1/shipments`, `GET /api/v1/shipments/:id` | Embarques vivos y eventos del timeline. Sin notas internas en la lista; el detalle incluye notas y motivo de cancelación. |
| `containers:read` | `GET /api/v1/containers` | Contenedores de consolidación (`consolidations`), número ISO y número DTD derivado de notas. |
| `clients:read` | `GET /api/v1/clients` | Clientes vivos: markbox, nombre, tier, canal y fechas. Sin correo, teléfono, dirección, RIF, contacto, verificación documental ni foto de cédula. |
| `preorders:read` | `GET /api/v1/preorders` | Pre-órdenes (`invoices.status = 'borrador'`): identidad y vínculo al embarque. **Sin montos, moneda, pagos ni líneas.** |
| `reports:read` | `GET /api/v1/reports` | Conteos operativos: embarques por estado/servicio, contenedores por estado, clientes y pre-órdenes. Sin dinero. |

`GET /api/v1/me` devuelve la identidad de la cuenta y sus scopes; es la prueba
de lectura. `/api/v1/admin/**` responde 403 a cualquier llave válida. Los
métodos POST/PUT/PATCH/DELETE de todas las rutas responden 403. No existen
endpoints de facturación, contabilidad, tesorería, nómina ni administración.

### Controles

- **Autenticación:** `lib/studio/api-lectura/auth.ts`. Formato estricto del
  token, búsqueda por hash, `revoked_at` nulo, `api_role = 'viewer'`, scopes
  filtrados contra la lista cerrada. Cualquier error falla cerrado (401/403/503).
- **Límite de uso:** ventana fija por minuto en `api_rate_windows` con función
  atómica `api_key_consume(uuid, integer)` (`SECURITY DEFINER`, solo
  `service_role`). Default 60 rpm; rango 1..600 por llave. Respuestas 429 con
  `Retry-After`; cabeceras `X-RateLimit-Limit/Remaining/Reset`.
- **Aislamiento:** todas las consultas usan el admin client y filtran
  explícitamente por `tenant_id` (que sale de la fila de la llave) y por
  `deleted_at is null`. Devuelven solo campos de lista blanca, nunca la fila
  cruda.
- **Paginación:** cursor opaco base64url `{c: created_at, i: id}`; orden
  `created_at desc, id desc`; `limit` 1..100 (default 50); `has_more` y
  `next_cursor`.
- **RLS de `api_keys`:** se reemplaza la policy por tenant por «solo admin
  activo del tenant». Las acciones de Administración siguen usando
  `audit_d1_execute` (SECURITY DEFINER).
- **Secretos:** el token en claro se genera en
  `scripts/provisionar-api-lectura.mjs`, nunca se guarda en la base ni se
  imprime; se escribe en un archivo `0600` fuera del repo (`.env` del perfil de
  Hermes o gestor de secretos). La entrega es por gestor de secretos, no por
  chat ni correo.
- **Endurecimiento (SDD-0720 adenda):** `/clients` minimiza PII (sin correo,
  teléfono, dirección, RIF ni contacto); cabeceras `no-store`, `nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, CORP same-origin y
  CSP `default-src 'none'`; allowlist opcional `DTD_API_ALLOWED_IPS`
  (IP/CIDR, lee solo la cabecera de `REQUEST_IP_HEADER` sin fallback; config
  inválida 503; cabecera ausente/vacía/inválida o IP fuera de lista 403 antes
  de consultar la base).

### Documentación y operación

- Guía: [`docs/runbooks/api-lectura-hermes.md`](../../runbooks/api-lectura-hermes.md).
- OpenAPI 3.1: [`docs/runbooks/assets/api-lectura-hermes/openapi.yaml`](../../runbooks/assets/api-lectura-hermes/openapi.yaml).
- Provisión: `scripts/provisionar-api-lectura.mjs` (`--en-seco`, `--rotar`).
- Prueba viva: `scripts/prueba-api-lectura.mjs` (GET 200, POST 403, `/admin`
  403, `/me` sin llave 401).
- Cambios recientes de Studio para Miguel:
  [`docs/operaciones/cambios-recientes-dtd-studio-2026-12-20.md`](../../operaciones/cambios-recientes-dtd-studio-2026-12-20.md).

## Migración 0586

`supabase/migrations/0586_api_lectura_servicio.sql`: columnas `api_role`,
`api_scopes`, `api_rate_limit_per_minute` en `api_keys` con checks; policy RLS solo admin; tabla
`api_rate_windows` con RLS y grants solo `service_role`; función
`api_key_consume` con `EXECUTE` revocado a `public`, `anon`, `authenticated`.
Aditiva e idempotente. Aplicada en producción (`dtd-cargo`) el
2026-12-20T21:35:44Z con OK nominal de Sam; ledger md5
`808586267e7eb22903a119e5111985ba` (7473 bytes), con evidencia de la aplicación
registrada en el servidor (fuera del repo), sellada en
`supabase/migrations.lock.json`.

## Fuera de alcance

- Usuario web humano con 2FA/TOTP (SDD-0706 sigue aprobada sin código) y
  exportación CSV/XLSX desde el navegador. Queda como alternativa documentada:
  con rol `support` y sesión web existirían `/api/studio/operativo/export` y
  `/api/studio/comercial/export`, pero Hermes no tiene navegador.
- MCP. Si más adelante se necesita, debe envolver esta misma API y heredar sus
  scopes; no se crea un servidor MCP ahora.
- Facturación, contabilidad, tesorería, nómina y administración por API.
- Allowlist de IP: opcional por `DTD_API_ALLOWED_IPS` (IP/CIDR, exige
  `REQUEST_IP_HEADER` confiable; sin configurar no filtra). También puede
  añadirse en proxy/red.
- La ficha de cliente se minimiza: sin datos de contacto ni documentos.
- Cambios en la UI de Administración para editar scopes de llaves.

## Criterios de aceptación

1. `GET /api/v1/me` con llave `dtd_ro_…` responde 200 con `rol: "viewer"` y
   scopes; sin llave responde 401.
2. `GET /api/v1/shipments`, `/containers`, `/clients`, `/preorders` y `/reports`
   responden 200 con la llave de Miguel (scopes de lectura) y 403 si falta el
   scope.
3. `POST/PUT/PATCH/DELETE` en toda ruta `/api/v1/**` y `GET /api/v1/admin/**`
   responden 403 con la misma llave.
4. La llave queda registrada como cuenta «Miguel – Supervisor», `api_role=viewer`,
   con límite y scopes de solo lectura; su token no aparece en base, repo,
   logs, chat ni correo.
5. La migración 0586 y la cuenta de servicio se aplican en producción solo con
   OK nominal de Sam y el runbook; la prueba viva pasa contra producción.

## Estado

Cumplida en producción el 2026-12-20:

- PR #905 fusionada a `main` (`0ebe49b01bfe5c97590041db9bd7746a3624acea`), CI
  verde y web publicada en el VPS con esa imagen (evidencia de la publicación
  registrada en el servidor, fuera del repo).
- Cuenta de servicio «Miguel – Supervisor» creada: `api_keys.id`
  `fb8e57b0-a195-46e9-a1f2-9b15a6ea5a22`, tenant
  `4ede88a0-b9c4-49ff-962b-e5a5014776e6`, rol viewer, cinco scopes, 60 rpm.
- Credencial en un archivo fuera del repo en el VPS de DTD (modo 0600, solo
  root); no se pegó en chat ni quedó en el repo.
- Prueba viva `scripts/prueba-api-lectura.mjs` contra
  `https://dtdcargo.com/api/v1`: 9 de 9 PASÓ (`/me` sin llave 401, `/me` 200
  viewer, cinco lecturas 200, `POST /shipments` 403, `GET /admin` 403).

Estado verificado el 2026-12-21:

- La web quedó publicada con `sha-541fc020911ae615c01c399173f8607fbfc85784`
  (publicada y saludable; prueba rápida 14/14), que incluye el endurecimiento de
  #908: `/clients` minimizado (sin contacto ni RIF), cabeceras de seguridad y
  allowlist estricta opcional disponible.
- `DTD_API_ALLOWED_IPS` no está definido (allowlist desactivada); la llave sigue
  con rol `viewer` y cinco scopes (probado: `/me` 200; cinco lecturas 200;
  `POST` y `/admin` 403).
- La credencial sigue en un archivo fuera del repo en el VPS de DTD (modo 0600,
  solo root) y falta cargarla en el perfil de Hermes/Miguel.
