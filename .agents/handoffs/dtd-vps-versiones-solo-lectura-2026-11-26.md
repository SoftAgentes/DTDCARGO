# DTD Cargo · línea base de versiones del VPS

Fecha de preparación y consulta de releases **2026-11-26 17:44:38 UTC**. Estado del levantamiento en VPS **NO EJECUTADO**. Base Git `d26a2e7879d155a87ab3fb0ba9c2d90ea256d02c`. Encargo de inventario, sin cambio de infraestructura ni nuevo SDD.

## OBJETIVO ORIGINAL

Medir una vez las versiones del VPS de DTD Cargo autorizado por Sam. Compararlas con la referencia oficial y comprobar que la sesión no alteró el arranque ni el conjunto de unidades activas.

## COMPLETADO

Orca lista `codex-dtdcargo-vps` y `claude-dtdcargo-vps` bajo el inventario local. Identidad, conectividad y equivalencia de destinos sin medir. La comparación pública se verificó con `gh api repos/<organización>/<repositorio>/releases/latest`.

| Pieza | Pin del repo | Estable de referencia | Comando previsto en el VPS | Fecha/hora UTC en VPS | Estado |
| --- | --- | --- | --- | --- | --- |
| Traefik | `v3.7.14` en `infra/ops/traefik/compose.yml` | [v3.8.0](https://github.com/traefik/traefik/releases/tag/v3.8.0), 23 nov 14:41:37 UTC | `docker ps --format '{{.ID}} {{.Image}}'` y `docker exec <id> traefik version` si está accesible | — | NO EJECUTADO |
| Uptime Kuma | `2.5.5` en `infra/ops/uptime-kuma/compose.yml` | [2.5.12](https://github.com/louislam/uptime-kuma/releases/tag/2.5.12), 17 nov 15:26:08 UTC | Inventario de contenedores y `docker exec <id> node -p 'require("/app/package.json").version'` si está accesible | — | NO EJECUTADO |
| Docker | Sin pin de instalación del motor atribuido | [29.10.1, Moby](https://github.com/moby/moby/releases/tag/docker-v29.10.1), 24 nov 21:49:50 UTC | `docker version --format '{{.Client.Version}} {{.Server.Version}}'` | — | NO EJECUTADO |
| Docker Compose | Sin pin de instalación atribuido | [v5.8.0](https://github.com/docker/compose/releases/tag/v5.8.0), 17 nov 13:40:19 UTC | `docker compose version --short` | — | NO EJECUTADO |
| Chatwoot | `v4.20.1-ce` con digest en `infra/chatwoot/compose.yml` | [v4.20.1](https://github.com/chatwoot/chatwoot/releases/tag/v4.20.1), 20 nov 08:29:49 UTC | Inventario de contenedores/servicios y etiqueta de imagen activa; distinguir esa evidencia de versión de binario | — | NO EJECUTADO |
| Dokploy | Presencia por comprobar | [v0.31.4](https://github.com/Dokploy/dokploy/releases/tag/v0.31.4), 17 nov 07:33:38 UTC | Inventario de contenedores, `docker service ls --format '{{.Image}}'` si hay Swarm y estado filtrado de Dokploy | — | NO EJECUTADO |
| Host | — | — | `date -u`, `uname -r`, nombres de SO, `df -h /`, estado de reinicio y conteo de actualizaciones vía `apt list --upgradable` sin refrescar el índice | — | NO EJECUTADO |
| Otros binarios | — | Comparar los disponibles después de recoger la versión | `tailscale version`, `node --version`, `npm --version`, `pnpm --version`, `python3 --version`, `orca --version`, `codex --version`, `claude --version`, `opencode --version`, `hermes --version`, `paperclipai --version` | — | NO EJECUTADO |
| Control de invariantes | — | Igualdad de arranque y unidades activas | `uptime -s`, `uptime -p`, `systemctl list-units --type=service --state=running --no-legend` antes y después | — | NO EJECUTADO |

Los pins son evidencia del código, y las referencias públicas son evidencia de versiones publicadas. La tabla de versiones instaladas se llena solo desde la sesión autorizada. Una imagen de tag mutable, un digest sin versión y un binario inaccesible se informan con su límite; una consulta a Docker fallida deja Dokploy **NO DISPONIBLE**, sin concluir ausencia.

## VALIDACIÓN

Preparación local. Una sola conexión por destino que Sam nombre, con la sonda por stdin. La autentificación debe usar la identidad ya configurada, con verificación estricta de host y sin interacción:

~~~bash
ssh -T -o BatchMode=yes -o ConnectTimeout=10 -o ConnectionAttempts=1 \
  -o StrictHostKeyChecking=yes -o UpdateHostKeys=no <alias-autorizado> 'bash -s' < sonda.sh
~~~

Adaptar la sonda aportada para emitir por fila hora UTC, estado y versión filtrada. Nunca transmitir stderr crudo de comandos remotos, nombres de usuario, IP, argumentos, entorno, rutas privadas, catálogos de datos ni nombres de imágenes propias. Permitir solo nombres de productos conocidos y versiones validadas; representar una imagen propia con `propia:<sha>` únicamente si el SHA satisface el formato Git. Clasificar por el código nativo antes de cualquier filtro de salida. Mantener IDs de contenedores y huellas de unidades en memoria para comparar, exportando solo versiones, estados y el resultado de igualdad. La verificación de la ruta de trabajo se reduce a existencia y dominio del proyecto en el host, con salida sanitizada.

Capturar el mismo comando de inicio y fin. `uptime -s` debe ser idéntico. El tiempo transcurrido de `uptime -p` puede aumentar sin reinicio. Comparar por igualdad el conjunto normalizado de unidades activas y registrar cualquier diferencia. Si la sesión falla por acceso, host key, ufw o fail2ban, cerrar la tentativa y entregar el motivo filtrado. Nada de reconexiones ni cambios de permisos.

## COMMITS

El commit de este handoff contiene solo el documento de preparación. El corte observado en el VPS sigue pendiente.

## PR / BRANCH

Rama local `docs/dtd-vps-versiones-solo-lectura`. Sin PR.

## PENDIENTES

Autorización nominal de Sam en el chat de la sesión ejecutora. Incorporar el texto literal al recibo autorizado, identificar el VPS, ejecutar una vez, cotejar salida e invariantes y devolver la tabla. A esta fecha, SSH y comprobación de instalaciones **NO EJECUTADOS**.

## FUERA DE ALCANCE DETECTADO

VPS de la Oficina, cambios de firewall, instalaciones, lecturas de configuración/entorno, reinicios, despliegue y acceso a datos.

## HANDOFF AL DIRECTOR

OrKita recibe el estado de preparación y luego la tabla medida cuando exista. La línea base de la Oficina para Paperclip se mide en su propio encargo.
