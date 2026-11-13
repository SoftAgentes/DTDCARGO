# Handoff — CI en un runner self-hosted en la PC de Sam (`dtd-pc`)

- **Owner:** Worker `ci-runner-pc-51a180`. La encargó el DG (`local_25e2dded`) el 2026-11-11 y se ejecutó el 2026-11-13.
- **Rama/worktree:** `claude/ci-runner-pc-51a180`, en `.claude/worktrees/ci-runner-pc-51a180`.
- **SDD:** no aplica. Es un cambio de harness de CI, sin comportamiento de producto ni de Studio.
- **Objetivo:** que el CI de `SoftAgentes/DTDCARGO` corra en la PC de Sam y deje de gastar minutos de GitHub, por decisión
  de Sam del 2026-11-11.

## COMPLETADO (en la PC, fuera de Git)

- WSL2 `Ubuntu-24.04` con systemd. El `%USERPROFILE%\.wslconfig` (20 GB, 16 hilos, 8 GB de swap y
  `autoMemoryReclaim=gradual`) lo aprobó el DG.
- Docker Engine oficial 29.9.3 y Node v24.22.3 de nodejs.org, verificado por sha. Usuario `runner` sin sudo, solo en el
  grupo `docker`.
- DNS: con NordVPN activo, el DNS que tuneliza WSL no responde. Se fijaron 1.1.1.1 y 8.8.8.8 en systemd-resolved,
  dentro de Ubuntu.
- `actions/runner` v2.338.2, con el sha256 `baebf204…7c40` comparado contra el digest del release y contra sus notas.
  Quedó registrado como `dtd-pc` (labels `self-hosted, Linux, X64, dtd-pc`) y corre como servicio systemd
  `actions.runner.SoftAgentes-DTDCARGO.dtd-pc.service`.
- No es efímero, con aprobación del DG. Los ganchos `/opt/dtd-runner/limpiar.sh` limpian entre jobs.
- Tarea programada de Windows «DTD runner WSL», al iniciar sesión: `conhost --headless wsl.exe … sleep infinity`, sin
  límite de tiempo.
- `estado-runner` en `%USERPROFILE%\bin`, agregado al PATH del usuario, y acceso «Estado del runner» en el escritorio.
- Prueba mínima: run 43454159703, verde en `dtd-pc`, 29 s, `billable={}`. La rama temporal ya está borrada.

## COMPLETADO (en Git, esta rama)

- `runs-on: [self-hosted, dtd-pc]` en 8 workflows. `kommo-historial-cargador.yml` se queda en `ubuntu-24.04` porque
  usa `sudo` y systemd del host.
- `max-parallel: 1` en las 4 partes de `deshacer` del cargador del portal.
- Contrato `scripts/__tests__/ci-workflow-contract.test.mjs` actualizado.
- Runbook `docs/runbooks/ci-runner-pc.md`, y guiones en `infra/ci-runner-pc/`.

## VALIDACIÓN

- PASÓ: `vitest run scripts/__tests__/ci-workflow-contract.test.mjs`, 85/85.
- PASÓ: `pnpm docs:check` y `pnpm governance:check`.
- PASÓ: `estado-runner` responde LIBRE en unos 5 s.
- PASÓ: la prueba mínima en GitHub.
- NO EJECUTADO: `pnpm verify`. No aplica a un cambio de harness, y la PR corre la Calidad completa en el runner.
- PENDIENTE: la primera Calidad real en `dtd-pc`, que corre con el push de la PR. El DG pidió esperar su aviso. Puede
  aparecer alguna herramienta que trae la imagen de GitHub y aquí falta; en ese caso se agrega en `01-base.sh`.

## BLOQUEO (2026-11-13)

- Antes del push medí que `SoftAgentes/DTDCARGO` es **público**: `private=false`, `visibility=public` y PublicEvent
  del 2026-05-22. La política para PR de forks es `approval_policy=first_time_contributors`.
- En un repo público, una PR desde un fork puede apuntar su propio workflow a `[self-hosted, dtd-pc]` y ejecutar código
  en la PC de Sam. Además, en un repo público los runners estándar de GitHub no gastan cupo.
- Hice `systemctl disable --now` del servicio del runner: `dtd-pc` queda offline y registrado. Para revertir:
  `systemctl enable --now actions.runner.SoftAgentes-DTDCARGO.dtd-pc.service`.
- El DG (2026-11-13) ordenó dejar el runner deshabilitado y la rama sin push hasta que Sam decida la visibilidad del
  repo. No se toca ningún ajuste del repo.

## DECISIÓN Y DESMONTAJE (2026-11-13)

Sam decidió, vía el DG, que el repo siga **público**. El CI se queda en los runners de GitHub, que son gratis en repos
públicos, y se desmonta el runner. Esta rama **no se publica**: queda local como registro.

Estado final, medido:

- El registro se quitó con `config.sh remove` y un token de baja por tubería, sin imprimirlo
  (`infra/ci-runner-pc/dar-de-baja.sh`). `gh api repos/SoftAgentes/DTDCARGO/actions/runners` da `total_count=0`.
- El servicio se quitó con `svc.sh uninstall`. No queda ninguna unidad `actions.runner*` en
  `/etc/systemd/system` ni en `list-unit-files`.
- La tarea programada «DTD runner WSL» está **Disabled**. Cerré los dos `wsl.exe … sleep infinity` que había lanzado.
- Corrí `wsl --shutdown`, porque solo corría Ubuntu-24.04 y docker-desktop estaba detenido. No quedan distros
  corriendo ni VmmemWSL.

Lo que queda en la PC y decide Sam, sin borrarlo:

- La distro `Ubuntu-24.04`, con Docker, Node, el usuario `runner` y `/home/runner/actions-runner` sin credenciales.
- `%USERPROFILE%\.wslconfig`, que aplica a cualquier distro WSL, Docker Desktop incluido.
- `%USERPROFILE%\bin\estado-runner.*`, la entrada de `%USERPROFILE%\bin` en el PATH del usuario y el acceso «Estado del
  runner» del escritorio. Ahora dirían APAGADO o DETENIDO.
- La tarea programada deshabilitada, que no se borró.

## PENDIENTES DE ESTA TAREA

- Push y PR cuando el DG avise.
- Leer la primera corrida de cada workflow en `dtd-pc`.

## FUERA DE ALCANCE DETECTADO

- `kommo-historial-cargador.yml` sigue gastando minutos de GitHub cuando una PR toca Kommo o el compose de Chatwoot.
  Para moverlo habría que darle sudo al runner o reescribir esas pruebas para que no usen el systemd del host.
- La imagen de producción (`build-image.yml`) y `:publicable` ahora dependen de que la PC esté encendida. Lo debe
  decidir el DG.

## Impacto documental

- Runbook nuevo: `docs/runbooks/ci-runner-pc.md`.
- Graphify/Archify: no se regeneraron en el worktree. Queda pendiente para el DG al integrar.
