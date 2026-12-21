# Handoff · SDD-0720 adenda — endurecimiento de la API de lectura

- **Owner / sesión:** Miguel-AI · `ses_d6b0063b3ffeLiCH0888JED39q`
- **Ruta / rama:** `DTD-worktrees/api-lectura-hardening` · `codex/api-lectura-hardening` (base `origin/main` `b5c64861e`).
- **SDD:** `docs/specs/0720-api-lectura-hermes/spec.md` (adenda).
- **Objetivo:** reducir el impacto de una llave filtrada y cerrar los riesgos residuales señalados tras publicar la API.

## Hecho

- **Minimización de PII en `/api/v1/clients`:** la consulta y la respuesta ya no
  incluyen correo, teléfono, dirección, RIF ni nombre de contacto; quedan `id`,
  `markbox`, `name`, `tier`, `registration_channel`, `created_at`, `updated_at`.
  La búsqueda `q` solo consulta `markbox` y `name`.
- **Allowlist de IP opcional** `DTD_API_ALLOWED_IPS`: IPv4/IPv6 exactas o CIDR.
  Lee EXCLUSIVAMENTE la cabecera configurada en `REQUEST_IP_HEADER` (hoy
  `cf-connecting-ip`), sin fallback a `x-forwarded-for`/`x-real-ip`. Config
  inválida (header ausente/inválido/`x-forwarded-for` o cualquier entrada no
  IP/CIDR) falla cerrada con 503; cabecera ausente, vacía, con lista o IP fuera
  de la allowlist responde 403 antes de consultar la base. Sin la variable no
  cambia el comportamiento actual.
- **Revisión independiente de #908 atendida:** pruebas negativas de cabecera
  ausente, vacía, alternativa y configuración inválida, verificando que no hay
  llamada a la base; rama actualizada con `origin/main` tras #872.
- **Cabeceras de seguridad** en todas las respuestas de `/api/v1`:
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
  `Cross-Origin-Resource-Policy: same-origin`, CSP `default-src 'none';
  frame-ancestors 'none'` y `X-Content-Type-Options: nosniff`.
- **Pruebas:** nuevos casos de allowlist (v4/v6/CIDR, spoof de XFF, fallo
  cerrado), auth con allowlist, consulta de clientes sin PII, cabeceras en
  rutas y contrato de `.env.example`.
- **Docs:** runbook y OpenAPI actualizados (clients minimizado, allowlist,
  cabeceras); `.env.example` documenta `DTD_API_ALLOWED_IPS` como variable
  comentada del perfil de Hermes.

## Validación

- Vitest focal (paginación, auth, consultas, allowlist, rutas y contratos de
  `.env.example`): 7 archivos, 45 casos — PASÓ.
- Pendiente: eslint/typecheck/build/CI de la PR.

## Pendientes

1. Revisión/merge de la PR (toca API de lectura: carril con revisión previa).
2. Publicar la web con la nueva imagen; no requiere migración nueva.
3. Si se quiere activar la allowlist, cargar `DTD_API_ALLOWED_IPS` en
   `/srv/dtd-cargo/.env` con la IP fija de Hermes y recrear `web` (hoy queda
   desactivada; requiere decisión de Sam / IP de salida de Hermes).
4. Tras publicar, rotar la llave de Miguel con
   `provisionar-api-lectura.mjs --rotar` si se quiere estrenar llave limpia.

## Fuera de alcance

- Hallazgo H-S1 de Financiero China: va en `codex/financiero-china-rls` (PR #907).
- Auditoría de logs por petición y rate limit global por IP (no se agregaron).
