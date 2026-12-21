# Corrección C #871 — SDD-0719

## OBJETIVO ORIGINAL
Corregir exclusivamente los dos P2 del informe independiente sobre af9d5c8ef184a980a872729c5c7dfcac62053023: historial truncado a 500 y desaparición de mensajes de solo archivo ante error de metadatos.

Owner/sesión: 8640c73c-ddf8-43ad-b09e-cec158bda31d. Task task_24bb4501a539 / Dispatch ctx_1150d6089e15. Worktree `saneo-871-hilo-adjuntos`, rama `SoftAgentes/saneo-871-hilo-adjuntos`. Guard y claim comprobados antes de editar. Director confirmó exclusividad de la siguiente actualización de `codex/0719-c-portal`; la sesión anterior liberó su claim.

## COMPLETADO
- Reproducción previa local de ambos P2: 2/2 pruebas que afirman el defecto, `TEMP/fix-871/antes.log`. Informe original en TEMP del sistema `revision-871-af9d5c8/INFORME-871.md`.
- Lectura reciente acotada: 51 filas máximo (50 visibles y un testigo), orden descendente `sent_at,id` en consulta y cronológico en pantalla. Cursor estricto por ambos campos, validado antes de interpolar PostgREST, preservando microsegundos. Sin offsets que cambien al llegar respuestas nuevas.
- Navegación a anteriores y regreso a recientes; cada petición atraviesa de nuevo el listado autorizado de la sesión y el filtro tenant/hilo. Reintento por navegación completa para evitar reutilizar la caché del router en la misma URL.
- Error de metadatos conserva mensaje y texto: aviso recuperable sin presentar nombres, URLs ni archivos no consultados. Mensaje sin texto pendiente de registrar archivos conserva su lugar. Recuperación repone el archivo consultado y firmado.
- Spec real 0719 §4.7 actualizada. Todos los cambios están en la allowlist vigente, sin ampliaciones innecesarias. Sin RPC, esquema, cambios en D/E ni flags.

## VALIDACIÓN
- PASÓ: 263/263 pruebas en 14 archivos, `TEMP/fix-871/regresion.log`; incluye modo apagado, consultas anteriores, acciones, pantallas, archivos y contenido.
- PASÓ: 77/77 focales iniciales, `despues.log`, y 7/7 de navegación/estados, `ui-tests.log`.
- Casos nuevos: 0,1,49,50,51,500,501,1051 mensajes con marcas de tiempo empatadas; recorrido sin huecos/duplicados; respuesta nueva sin mover el cursor anterior; 501 de solo archivo; errores de mensajes/metadatos y recuperación; cursor malicioso; límite de enlaces en UI.
- PASÓ: typecheck directo, `types-final.log` (salida vacía), y typecheck del verify; lint focal sin errores (`lint-focal.log`, `lint-final.log`).
- PASÓ: docs:check, sdd:check (colisiones históricas explícitamente exceptuadas), governance:check, components:check y git diff --check.
- PASÓ: 20/20 pruebas finales después de los últimos cambios, `final-confirmado.log` (2 archivos).
- PASÓ: lint completo repetido, exit 0, 0 errores / 57 advertencias (`lint-repetido.log`). Primer intento falló ENOENT porque se retiró un temporal durante su inventario; queda corregido por esta repetición.
- PASÓ: pending-migration-symbols tras actualizar únicamente dos callSites desplazados: 0 ROJO / 1 AMARILLO declarado (`simbolos-final.log`). No se cambió el contrato ni el esquema.
- Verify general PARCIAL / INTERRUMPIDO: harness 396 pasaron y 5 SKIP; rsc-boundary, tipos y 4 Edge Functions pasaron. Se detuvo únicamente su árbol PID 40264 al abrir más de 20 procesos Vitest y dejar 1,4 GB libres; suite global, SQL, schema, e2e y ledger no completados. No hay recibo de verify verde ni se consultó producción.
- Build canónico: primer intento falló por junction de node_modules fuera de la raíz de Turbopack. Se retiró solo el enlace, se instaló pnpm con `--offline --frozen-lockfile` (814 paquetes reutilizados, lockfile intacto) y se repitió con dependencias propias: PASÓ (`build-local.log`). Una última corrida sobre el código final de iconos/foco también PASÓ, exit 0, con postbuild Norte y restauración de tsconfig: `build-final.log` (NODE_OPTIONS limita el heap a 6144 MB). Las advertencias de configuración pública sin credenciales durante prerender no se cuentan como validación de servicios reales.

## UI-CHECK Y GOBERNANZA
Aplicado al delta C con BRAND, Norte y rúbrica `.claude/commands/ui-check.md`. Cumplimiento: tokens existentes, texto de estado junto al mensaje, navegación nombrada, targets 44px, una columna y ajuste de enlaces; no se introduce formulario ni escritura. ERR-01/A11Y-01/LOD-01: fallo explícito y recuperación con enlaces; FRM/PRG/MP no cambian el formulario ni borrador. Sin nueva política ni excepción.

Navegador Orca sobre servidor HTTP local sintético `127.0.0.1:4319`, componentes reales `HistorialDelCaso`/`HiloDelCaso`, lecturas reales con base y depósito en memoria. Se observó navegación 452–501 → 402–451 → recientes, clic de recarga desde error → 0 avisos y 1 enlace PDF recuperado. Geometría móvil 390×844 sin desbordamiento horizontal; escritorio configurado 1440×900, captura inspeccionada. Capturas locales: `69389321-8ec4-43b1-b7ad-654e8f32e79f-screenshot.png` (error móvil), `3787f215-b56d-4caa-a112-779c25565048-screenshot.png` (historial escritorio), `2e0fe827-95c8-450b-9639-4fb19465ff32-screenshot.png` (mensaje 501 de solo archivo móvil), en TEMP/orca-browser-screenshots. Recibos de interacción en `TEMP/fix-871/ui-*.json`; fixture local conservado como `servidor.tsx.txt` para no entrar en lint/tests.

Capturas adicionales de la UI final: `461c99be-70c7-47c1-9c44-b06c8b8908df-screenshot.png` (error móvil con icono) y `3ae6fbe9-4ff8-4795-b52f-6a6646db6c72-screenshot.png` (escritorio). Recuperación final activada con foco + Enter, `ui-final-recuperacion.json`: 0 avisos y 1 enlace recuperado. Iconos/foco finales: 7/7 pruebas y lint focal sin errores (`a11y-tests.log`, `a11y-lint.log`).

Límites: fixture SSR sintético, sin sesión Next real, bases, Storage ni Chatwoot reales; no valida RLS efectiva, firma remota, navegación hidratada de Next, descarga de bytes, dispositivo físico ni aceptación humana. UI-check advisory: OK para commit, con esos límites.

## COMMITS
Este handoff forma parte del commit de corrección cuyo padre es af9d5c8ef184a980a872729c5c7dfcac62053023; el SHA final se remite al Director en el recibo de cierre y se comprueba contra la cabeza GitHub de #871.

## PR / BRANCH
Actualizar solo #871 `codex/0719-c-portal` con push fast-forward explícito, previa revalidación remota de af9d5c8. Sin merge ni despliegue.

## PENDIENTES DE ESTA TAREA
CI global y revisión independiente de la nueva cabeza; el recibo de cierre confirma publicación y SHA. No confundir corrección local, PR publicada, aprobación, integración y producción.

## FUERA DE ALCANCE DETECTADO
Dependencia B y comprobaciones de DB/Storage reales conservan sus gates previos. D/E no se modifican aquí.

## HANDOFF AL DIRECTOR
Revisar la cabeza nueva de C de forma independiente; propagar C a D y luego E en ese orden. Mantener soporte_casos apagado. No merge a main ni activar interruptores por este handoff.
