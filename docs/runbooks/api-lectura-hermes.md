# Runbook · API de solo lectura para Hermes / Miguel (SDD-0720)

**SDD:** [0720](../specs/0720-api-lectura-hermes/spec.md) · **Estado:** API viva en producción desde 2026-12-20 (migración 0586 aplicada y cuenta «Miguel – Supervisor» creada); credencial pendiente de cargar en el perfil de Hermes/Miguel; el endurecimiento de #908 está fusionado en `main` pero aún no publicado.
**OpenAPI 3.1:** [`assets/api-lectura-hermes/openapi.yaml`](assets/api-lectura-hermes/openapi.yaml)
**Dueño:** Director de ingeniería · **Actualizado:** 2026-12-21.

> **Qué existe hoy y qué falta (verificado 2026-12-21).** La migración 0586 está
> aplicada, la web publicada (imagen `sha-0ebe49b01…`), la cuenta de servicio
> creada con credencial en `/srv/secretos/hermes/miguel-api.env` (root, 0600) del
> VPS de DTD y la prueba viva pasó: `/me` responde 200 con rol `viewer` y los
> cinco scopes. Falta cargar `DTD_API_BASE_URL` y `DTD_API_KEY` en el entorno del
> perfil de Hermes/Miguel (nunca en chat, correo ni repo). La web publicada es la
> versión inicial de la API: el endurecimiento de #908 (`/clients` minimizado,
> cabeceras de seguridad y allowlist estricta) está fusionado en `main`
> (`333564c39c`) pero no se ha publicado porque `main` incluye #872/#873 sin
> autorización de despliegue. Mientras tanto, `/clients` devuelve campos de
> contacto; no lo uses con la llave de Miguel hasta publicar el endurecimiento.

## 1 · Por qué API y no MCP

Hermes consume HTTP JSON sin navegador. Una API REST de solo lectura resuelve
el caso con menos piezas que un servidor MCP, y concentra el control en un solo
lugar: llave hasheada, rol `viewer`, scopes cerrados, límite por minuto y una
prueba negativa de escritura/administración. Si más adelante hace falta MCP,
debe envolver esta misma API y heredar sus scopes; no se crea ahora.

## 2 · Entorno, URL y autenticación

| Dato | Valor |
|---|---|
| Entorno | Producción: `https://dtdcargo.com` |
| Base URL | `https://dtdcargo.com/api/v1` |
| Autenticación | `Authorization: Bearer <DTD_API_KEY>` (llave de API) |
| Formato de llave | `dtd_ro_` + 48 caracteres hexadecimales (solo se muestra una vez) |
| Hash en base | SHA-256 en `api_keys.key_hash`; el token en claro no se guarda |
| Cuenta de servicio | Nombre visible «Miguel – Supervisor», `api_role = viewer` |
| Staging | `https://staging.dtdcargo.com/api/v1` cuando el entorno de prueba tenga este código y la 0586 |

No se usa OAuth en esta fase: la llave es de larga duración y se rota/revoca
desde el script de provisión o por `api_keys.revoked_at`.

## 3 · Scopes de la cuenta de Miguel

Lista cerrada (la misma que valida la migración 0586):

- `shipments:read`
- `containers:read`
- `clients:read` (solo identidad operativa; sin contacto ni documentos)
- `preorders:read`
- `reports:read`

**Excluido por diseño:** escritura, aprobación, administración de usuarios,
configuración, facturación, contabilidad, tesorería, nómina y sueldos. Las
llaves con scopes fuera de la lista no se pueden insertar en la base; si se
piden, la API responde 403. Las pre-órdenes exponen solo identidad y vínculo al
embarque, **sin montos**.

## 4 · Límites y paginación

- **Límite:** 60 peticiones por minuto por llave (configurable 1..600 al crear
  la cuenta). Ventana fija por minuto; al exceder responde `429` con
  `Retry-After`. Cabeceras en cada respuesta autenticada:
  `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
- **Paginación:** parámetros `limit` (1..100, default 50) y `cursor` (opaco).
  Orden estable `created_at desc, id desc`. Respuesta:
  `{ "data": [...], "pagination": { "limit": 50, "has_more": true, "next_cursor": "…" } }`.
  Para la página siguiente repite la misma consulta con `cursor=<next_cursor>`.

## 5 · Endpoints

Todos son `GET`. Cualquier `POST`, `PUT`, `PATCH` o `DELETE` responde
`403 {"error":"Esta API es de solo lectura: solo admite GET."}`.

| Endpoint | Scope | Filtros | Devuelve |
|---|---|---|---|
| `GET /api/v1/me` | cualquiera válido | — | `ok`, `cuenta`, `rol`, `scopes` |
| `GET /api/v1/shipments` | `shipments:read` | `status`, `service`, `created_from`, `created_to`, `q`, `limit`, `cursor` | Embarques vivos |
| `GET /api/v1/shipments/{id}` | `shipments:read` | — | Embarque + últimos 100 eventos |
| `GET /api/v1/containers` | `containers:read` | `status`, `q`, `limit`, `cursor` | Contenedores (`consolidations`) |
| `GET /api/v1/clients` | `clients:read` | `tier`, `q` (markbox/nombre), `limit`, `cursor` | Clientes vivos, sin datos de contacto ni documentos |
| `GET /api/v1/preorders` | `preorders:read` | `client_markbox`, `q`, `limit`, `cursor` | Pre-órdenes en borrador, sin dinero |
| `GET /api/v1/reports` | `reports:read` | — | Conteos operativos por estado/servicio |
| `GET /api/v1/admin/**` | — | — | Siempre `403` (con llave válida) |

Códigos: `200` OK · `400` parámetro inválido · `401` sin llave / llave
inválida o revocada · `403` falta de scope, escritura o administración · `404`
recurso inexistente · `429` límite · `500/503` fallo interno (fail-closed).
Todas las respuestas llevan `Cache-Control: no-store`.

Ejemplo de prueba de lectura (la llave va en una variable de entorno; **nunca**
en el comando, el chat ni el repo):

```bash
export DTD_API_BASE_URL="https://dtdcargo.com/api/v1"
export DTD_API_KEY="<desde el gestor de secretos o el .env del perfil>"

curl -sS -H "Authorization: Bearer $DTD_API_KEY" \
  "$DTD_API_BASE_URL/me"

curl -sS -H "Authorization: Bearer $DTD_API_KEY" \
  "$DTD_API_BASE_URL/shipments?limit=2"

# Debe responder 403 (solo lectura)
curl -sS -o /dev/null -w '%{http_code}\n' -X POST \
  -H "Authorization: Bearer $DTD_API_KEY" \
  -H "Content-Type: application/json" -d '{}' \
  "$DTD_API_BASE_URL/shipments"

# Debe responder 403 (sin administración)
curl -sS -o /dev/null -w '%{http_code}\n' \
  -H "Authorization: Bearer $DTD_API_KEY" \
  "$DTD_API_BASE_URL/admin"
```

Prueba automática (imprime PASA/FALLA por caso y nunca la llave):

```bash
DTD_API_BASE_URL="https://dtdcargo.com/api/v1" \
DTD_API_KEY="<desde el entorno>" \
node scripts/prueba-api-lectura.mjs
```

## 6 · Credenciales: cómo se crean y se entregan

1. **Aplicar la migración 0586** con OK nominal de Sam que nombre
   `0586_api_lectura_servicio` y el servidor, según
   [aplicar-migraciones-prod.md](aplicar-migraciones-prod.md).
2. **Publicar la web** con este código (las rutas `/api/v1` viven en el
   contenedor `web`).
3. **Crear la cuenta** en el servidor, con las variables de servicio de
   Supabase solo en el entorno del comando:

   ```bash
   node scripts/provisionar-api-lectura.mjs \
     --nombre "Miguel – Supervisor" \
     --url https://dtdcargo.com \
     --salida /srv/secretos/hermes/miguel-api.env \
     --en-seco   # primero en seco: no toca la red ni escribe
   ```

   Sin `--en-seco`, el script inserta la fila en `api_keys` con
   `api_role=viewer`, los cinco scopes y `api_rate_limit_per_minute=60`, y escribe
   `/srv/secretos/hermes/miguel-api.env` con modo `0600` fuera del repo. Solo
   imprime el prefijo de la llave, nunca el token. Para rotar:

   ```bash
   node scripts/provisionar-api-lectura.mjs --nombre "Miguel – Supervisor" \
     --rotar --salida /srv/secretos/hermes/miguel-api.env
   ```

4. **Entregar por canal seguro:** copiar el archivo al `.env` del perfil de
   Hermes (0600) o cargarlo en el gestor de secretos. **Prohibido** pegar la
   llave en chat, correo, PR, issue, captura o log.
5. **Revocar:** poner `revoked_at` (el script con `--rotar` revoca la anterior
   del mismo nombre y crea otra) o desde Administración en Studio.

**Estado en producción (2026-12-21):** pasos 1 a 3 hechos; la credencial vive en
`/srv/secretos/hermes/miguel-api.env` (root, 0600) y todavía no está cargada en
el perfil de Hermes/Miguel (paso 4 pendiente).

### Allowlist de IP

La aplicación admite una allowlist opcional por variable de entorno
`DTD_API_ALLOWED_IPS` (IPs exactas o CIDR separadas por coma; IPv4 e IPv6).
Sin la variable, el control es solo la llave. Configurada:

- exige que `REQUEST_IP_HEADER` apunte a un header que el proxy pise en cada
  request (en producción el configurado, hoy `cf-connecting-ip`); lee
  exclusivamente esa cabecera, sin fallback a `x-forwarded-for` ni `x-real-ip`;
- si la variable está mal configurada (header ausente/inválido/`x-forwarded-for`,
  o cualquier entrada de la lista no es IP/CIDR válida), la API falla cerrada
  con 503;
- si la cabecera configurada falta, está vacía o no es una IP válida, o la IP
  no coincide, responde 403 `Origen no autorizado.` antes de tocar la base;
- el valor se carga en el `.env` del servidor y se recrea `web` para que lo vea.

No es requisito para emitir la llave; se recomienda cuando Hermes tenga una IP
de salida fija. También se puede restringir `/api/v1` en Traefik o firewall.

**Vigente en producción (2026-12-21):** la web publicada (`0ebe49b01`) aún no
trae el endurecimiento de #908; `DTD_API_ALLOWED_IPS` no está definido y
`REQUEST_IP_HEADER=cf-connecting-ip`. La allowlist empieza a aplicar cuando se
publique esa versión.

### Datos personales

En el código endurecido (#908), `/clients` devuelve solo identidad operativa del
cliente (`markbox`, nombre, tier, canal de registro y fechas); no expone correo,
teléfono, dirección, RIF ni nombre de contacto, ni verificación documental o foto
de cédula. **En la web publicada hoy (`0ebe49b01`) `/clients` todavía devuelve
esos campos de contacto** (correo, teléfono, dirección, nombre de contacto y
RIF): no consultes `/clients` con la llave de Miguel hasta publicar el
endurecimiento.

## 7 · Alternativa sin API (contexto)

Si no se quiere exponer la API, el Studio ya tiene el rol `support` (solo
lectura en la UI) y exportaciones con sesión de navegador:
`/api/studio/operativo/export?tipo=clientes|embarques` y
`/api/studio/comercial/export`. No sirven para el servidor de Hermes (no tiene
navegador) y no reemplazan la llave de API. El 2FA/TOTP del Studio (SDD-0706)
está aprobado pero sin implementar; para cuentas de servicio no aplica: se
autentican con su llave.

## 8 · Lista de cambios recientes de Studio

Para el análisis que pidió Miguel: [cambios recientes de DTD Studio
(2026-11-20 a 2026-12-20)](../operaciones/cambios-recientes-dtd-studio-2026-12-20.md).
