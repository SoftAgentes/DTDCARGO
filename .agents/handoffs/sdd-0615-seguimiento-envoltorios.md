# Handoff · SDD-0615 · seguimiento de la #414 (envoltorios de la oficina)

- **Rama:** `claude/0615-seguimiento-envoltorios`, desde `origin/main` `ad50537f1` (2026-11-09).
- **Encargo:** el Subdirector, con autorización del DG, después de que el DG aprobó la #414
  (`b38c4f24e`) sobre su cabeza. La #414 todavía no está en `main`, y esta rama no trae nada de
  ella.
- **Estado:** commits locales sin publicar, hasta que avise el Subdirector.

## Los tres puntos de la revisión

1. **Respaldo de `dtd-motor` (README, paso 1 de «Instalar»).**
   - El paso 1 respalda ahora también `/usr/local/libexec/dtd-motor` y el `settings.json` de
     ALFRED.
   - El respaldo usa una carpeta de root con fecha, `cp -a` y un `SHA256SUMS` con huellas
     completas.
   - Los pasos para restaurar son: el orden de copia, `visudo -cf`, `sha256sum -c` y la prueba de
     humo.
2. **Nota de huellas completas (README, paso 9 nuevo).**
   - Al instalar se agrega una sección `## Instalado (…)` con:
     - el commit;
     - la autorización literal;
     - el respaldo;
     - `visudo` y las pruebas de humo;
     - las huellas sha256 de 64 caracteres de `dtd-claude`, `dtd-codex`, `dtd-motor`,
       `dtd-agente-run`, `91-agentes-run` y el `settings.json` de ALFRED.
   - Es la «nota de instalación» que cita
     `docs/organizacion/oficina-agentes/actualizacion-paperclip-hermes.md` (la #409, comprobación
     de los envoltorios, «valen las de su nota de instalación»).
3. **`-xC/tmp/x` y el rechazo de `-C` (`dtd-motor:120` en la #414): no es real. Se cierra con
   evidencia y sin cambiar código.**
   - **Cómo agrupa clap (4.5.58 en el `Cargo.lock` de `rust-v0.163.0`).** En un grupo como
     `-xC/tmp/x`, la `C` se lee como opción solo si cada letra anterior es una opción sin
     valor. Si una letra anterior toma valor, se queda con todo el resto del grupo como valor.
   - **Opciones cortas de Codex 0.163.0, leídas en el código fuente del tag:**
     - `codex-rs/utils/cli/src/shared_options.rs`: `-i`, `-m`, `-p`, `-s` y `-C`;
     - `codex-rs/utils/cli/src/config_override.rs`: `-c`;
     - `codex-rs/tui/src/cli.rs`: `-a`;
     - `codex-rs/exec/src/cli.rs`: `-o`.

     Todas toman valor. Las únicas opciones cortas sin valor son las automáticas `-h` y `-V`, y
     las dos terminan el proceso al leerse: imprimen la ayuda o la versión.
   - **Medido con el binario local, `codex-cli 0.165.0`.** Solo se analizan argumentos; no se
     abrió ninguna sesión.
     - `codex -hC/tmp/x` imprime la ayuda y `codex -VC/tmp/x` imprime la versión.
     - `codex -sC/tmp/x` responde `invalid value 'C/tmp/x' for '--sandbox'`, y `-aC/tmp/x` lo mismo
       para `--ask-for-approval`. `codex exec -sC/tmp/x` da igual. Esto confirma que la letra que
       toma valor se queda con `C/tmp/x`.
     - `codex --help`, `codex exec --help`, `codex exec resume --help` y `codex resume --help` no
       muestran ninguna opción corta sin valor aparte de `-h` y `-V`.
   - **Conclusión.** Con 0.163.0, ningún grupo corto puede terminar en `-C <dir>`. La regla
     `-C*|--cd|--cd=*` de la #414 alcanza.
   - **Qué hay que vigilar.** Si una versión futura de Codex agrega una opción corta booleana
     (por ejemplo, `-x`), `-xC<dir>` sí cambiaría la carpeta. Al subir Codex hay que repetir
     `codex --help | grep -E '^\s+-[A-Za-z],'` y revisar las que no llevan `<VALOR>`.
   - **Por qué no se endurece de una vez** rechazando todo grupo corto que contenga `C`. Daría
     falsos positivos con valores legítimos, como `-iCaptura.png` o `-mCodex-…`, y además el
     arreglo depende del código de la #414, que todavía no está en `main`.

## Pruebas y chequeos

Están en la sección de evidencia del commit, en el reporte al Subdirector. Este cambio es solo de
documentación:
- no hay código nuevo, así que no aplican mutantes de lo nuevo;
- `pnpm verify` NO APLICA;
- Docker no se usó.

## FUERA DE ALCANCE DETECTADO

- **El paso 1 respalda ahora más archivos.** La SDD-0615 (§ Orden de instalación) dice solo «con
  respaldo». La #414 cambia la spec; conviene que la próxima corrección de la spec, ya con la #414
  en `main`, cite el paso 1 del README en vez de repetir la lista.
- **Reinstalar en el VPS** requiere un OK nuevo de Sam, y lo pide el DG.
