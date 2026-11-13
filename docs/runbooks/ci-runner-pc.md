# CI en la PC de Sam (runner `dtd-pc`)

Desde el 2026-11-11 el CI de GitHub Actions de `SoftAgentes/DTDCARGO` corre en la PC de Sam y no gasta minutos de
GitHub. Sam lo decidió el 2026-11-11: «vamos a hacer las pruebas en mi PC, no importa el uso que tenga». Ese día,
en 11 días, el repo había gastado más de 10.000 minutos con un cupo de ~2.000.

## Cómo está armado

| Pieza | Dónde | Detalle |
|---|---|---|
| Ubuntu 24.04 | WSL2, distro `Ubuntu-24.04` | systemd encendido (`/etc/wsl.conf`). Topes en `%USERPROFILE%\.wslconfig`: 20 GB de RAM, 16 hilos y 8 GB de swap. |
| Docker | Docker Engine oficial dentro de Ubuntu | **No** usa Docker Desktop. Docker Desktop puede seguir apagado. |
| Node | `/opt/node` (Node 24 de nodejs.org, verificado por sha256), corepack y pnpm | Los workflows instalan su propia versión con `pnpm/setup`. |
| Usuario `runner` | Ubuntu | Sin sudo, solo en el grupo `docker`. Ojo: estar en el grupo docker equivale a root dentro de Ubuntu, no en Windows. |
| Runner | `/home/runner/actions-runner`, servicio systemd `actions.runner.SoftAgentes-DTDCARGO.dtd-pc.service` | Es `actions/runner` linux-x64 oficial, con el sha256 verificado. Tiene las labels `self-hosted`, `Linux`, `X64` y `dtd-pc`. |
| Limpieza entre jobs | `/opt/dtd-runner/limpiar.sh`, ganchos `ACTIONS_RUNNER_HOOK_JOB_STARTED/COMPLETED` en `.env` | Al empezar y al terminar cada job borra todos los contenedores, volúmenes y redes de Docker. Al terminar borra también el workspace y los temporales del job. Las imágenes se conservan como caché y se podan a los 7 días sin uso. |
| Arranque | Tarea programada de Windows «DTD runner WSL» (al iniciar sesión) | Mantiene un `wsl.exe` oculto para que Ubuntu no se apague. |
| DNS | `/etc/resolv.conf` fijo con 1.1.1.1 y 8.8.8.8 | El DNS tunelizado de WSL no responde con NordVPN activo (medido el 2026-11-13). |

Los guiones de instalación están en `infra/ci-runner-pc/`: `01-base.sh`, `02-runner.sh` y `estado-runner.ps1`.

Workflows: todos los jobs dicen `runs-on: [self-hosted, dtd-pc]`, **salvo** `kommo-historial-cargador.yml`, que sigue
en `ubuntu-24.04` de GitHub. Sus pruebas usan `sudo` y crean unidades systemd en el host, y el runner de la PC no
tiene sudo a propósito. Solo corre cuando una PR toca `infra/ops/kommo-historial/**` o el compose de Chatwoot.

Como hay **un solo runner**, los jobs van uno detrás de otro. El cargador del portal (`portal-historial-cargador.yml`)
corre sus 3 jobs y las 4 partes de `deshacer` en serie, con `max-parallel: 1`. Los workflows de PR conservan
`concurrency` con `cancel-in-progress: true` por rama, así que un push nuevo cancela la corrida vieja de la misma PR.

## ¿Está trabajando?

```powershell
estado-runner
```

`estado-runner` está en `%USERPROFILE%\bin`, que está en el PATH del usuario, y además hay un acceso «Estado del
runner» en el escritorio. Tarda unos 5 s. Responde con alguna de estas:

- **LIBRE**: esperando trabajo. Puedes usar la PC sin cuidado.
- **OCUPADO** y el nombre del job: está corriendo una prueba. **No cierres** `VmmemWSL` ni `wsl.exe` en el
  Administrador de tareas.
- **DETENIDO**: Ubuntu está encendido pero el servicio no corre. Ver «Reiniciarlo».
- **APAGADO**: Ubuntu no corre y no hay CI. Los jobs quedan «Queued» en GitHub hasta que vuelva, hasta 24 h.

En el Administrador de tareas, el CI aparece como `VmmemWSL`, que es la memoria y la CPU de Ubuntu, y como uno o
más `wsl.exe`. **No los cierres.** Si los cierras con un job en curso, el job queda fallido o cancelado en GitHub y
hay que relanzarlo.

En GitHub: *Settings → Actions → Runners* muestra `dtd-pc` como Idle, Active u Offline. Desde la terminal:

```bash
gh api repos/SoftAgentes/DTDCARGO/actions/runners --jq '.runners[] | {name,status,busy}'
```

## Reiniciarlo

1. Primero `estado-runner`. Si dice OCUPADO, espera o acepta que ese job se pierde.
2. Para reiniciar solo el servicio:

   ```bash
   wsl -d Ubuntu-24.04 -u root -- systemctl restart actions.runner.SoftAgentes-DTDCARGO.dtd-pc.service
   ```

3. Si eso no basta, reinicia Ubuntu entero. Esto apaga todo WSL:

   ```bash
   wsl --shutdown
   ```

   ```bash
   wsl -d Ubuntu-24.04 --exec true
   ```

   El servicio arranca solo con systemd. Para que Ubuntu quede encendido sin una ventana abierta, cierra sesión en
   Windows y vuelve a entrar, o corre la tarea a mano:

   ```bash
   schtasks /run /tn "DTD runner WSL"
   ```

4. Los registros del runner:

   ```bash
   wsl -d Ubuntu-24.04 -u root -- journalctl -u 'actions.runner.*' -n 100 --no-pager
   ```

Con la PC apagada o en suspensión no hay CI. Los jobs esperan en cola hasta 24 h y después GitHub los cancela.

## Volver a GitHub

Si la PC no está disponible por mucho tiempo y hace falta el CI de GitHub, que cuesta minutos:

1. En una rama nueva, cambia en `.github/workflows/*.yml` cada `runs-on: [self-hosted, dtd-pc]` por
   `runs-on: ubuntu-24.04`, y en `scripts/__tests__/ci-workflow-contract.test.mjs` las dos aserciones de `runs-on`.
2. Opcional: quita el `max-parallel: 1` del cargador del portal para que las 4 partes vuelvan a correr en paralelo.
3. Abre la PR. Esa misma PR ya corre en GitHub, porque el workflow se lee desde la rama.

Para dar de baja el runner:

```bash
wsl -d Ubuntu-24.04 -u root -- bash -c 'cd /home/runner/actions-runner && ./svc.sh stop && ./svc.sh uninstall'
```

Después bórralo en *Settings → Actions → Runners*, o pide un token de baja y corre `config.sh remove` como `runner`.

## Reinstalar desde cero

```bash
wsl --install -d Ubuntu-24.04 --no-launch
```

Después, como root dentro de Ubuntu, corre `infra/ci-runner-pc/01-base.sh` y `02-runner.sh`, y copia `registrar.sh` a
`/opt/dtd-runner/`. Luego registra el runner como `runner`, con el token por tubería y **sin imprimirlo**. El guion
limpia el BOM y el CR que agrega PowerShell 5.1:

```powershell
gh api -X POST repos/SoftAgentes/DTDCARGO/actions/runners/registration-token --jq .token | wsl -d Ubuntu-24.04 -u runner -- bash /opt/dtd-runner/registrar.sh
```

Por último, como root, instala el servicio:

```bash
cd /home/runner/actions-runner && ./svc.sh install runner && ./svc.sh start
```

## Qué se pierde frente a GitHub

- **Aislamiento.** GitHub da una máquina virtual nueva por job. Aquí los jobs comparten Ubuntu, la caché de imágenes
  y el directorio `_work`. La limpieza entre jobs borra contenedores, volúmenes, redes y el workspace, pero un job
  malicioso de una rama del repo podría dejar algo en Ubuntu. El repo es privado, así que solo empujan
  colaboradores.
- **Disponibilidad.** Con la PC apagada, suspendida o sin sesión iniciada no hay CI.
- **Paralelismo.** Hay un solo runner, así que todo va en cola.
- **Imagen de la máquina.** GitHub trae muchas herramientas preinstaladas. Aquí solo hay lo que instalan `01-base.sh`
  y las actions de cada workflow. Si un paso pide una herramienta que falta, se agrega en `01-base.sh` y se instala.
- **La imagen de producción** (`build-image.yml`) y la etiqueta `:publicable` se construyen y se mueven desde la PC.
  Con la PC apagada, un merge a main no publica imagen hasta que la PC vuelva.

## Por qué no `--ephemeral`

Un runner efímero necesita un token de registro nuevo por job, y para pedirlo hace falta una credencial de admin del
repo guardada en la PC. Se prefirió un runner persistente con limpieza por ganchos, sin credenciales de GitHub
dentro de Ubuntu. Solo queda la del propio runner, que únicamente sirve para recibir jobs.
