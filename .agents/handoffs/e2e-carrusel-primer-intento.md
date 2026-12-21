# Handoff — el carrusel de la home falla al primer intento

- Fecha: 2026-11-03. Task ID: `e2e-carrusel-primer-intento`.
- Owner: `local_vibrant-hertz-85293f` (Worker Claude Code). Encargo de la sesión de la PR #365, para el Director General.
- Worktree: `.claude/worktrees/vibrant-hertz-85293f`.
- Rama: `claude/vibrant-hertz-85293f`, sobre `claude/e2e-cta-registro-cronometro` (`d6369a677`), porque la #365 sigue sin integrar.
- SDD: no aplica. Cambia solo pruebas e2e; no toca producto, Studio ni base de datos.
- Estado de tarea: **en espera de turno**. Arreglo escrito y sin correr. Faltan las corridas con 8 workers.
- Permisos: rama propia y PR en borrador contra `main`, sin merge. Turno de máquina: el Director General avisa; no corro Playwright hasta entonces. Las corridas de propuesta quedan fuera de esta tarea.

## OBJETIVO ORIGINAL

Averiguar por qué `e2e/company-photo-carousel.spec.ts` falla al primer intento en chromium con los workers de `verify` y pasa al reintentar, midiendo si es hidratación o la recarga por `sync` de HMR. Arreglar el spec sin debilitarlo, con control rojo. Revisar si conviene proteger al resto de los specs, con un fixture común o calentando las rutas, y proponerlo con datos antes de hacerlo. Listo es: causa medida, spec en verde en dos corridas con los workers de `verify`, control rojo, handoff y PR en borrador contra `main`, sin mergear.

## CAUSA: LO MEDIDO Y LO QUE FALTA

La causa no está cerrada. El rojo de `8 de 8` no se ha instrumentado con 8 workers, porque esa corrida necesita turno.

**Medido en el reporte de la corrida en frío de la #365 (`r3-frio-arreglo.json`, 8 workers, sin instrumentar):**

| Prueba | Inicio | Falla | Línea | Error |
|---|---|---|---|---|
| Controles manuales | 128,4 s | 150,3 s | 19 | `8 de 8` no aparece en 5 s |
| Deslizar | 128,8 s | 150,2 s | 72 | `2 de 8` no aparece en 5 s |
| Evidencia visual | 129,1 s | 150,5 s | 103 | `#operacion video`: 1 de 2, con `5 × 0` y luego `8 × 1` |

- Los tres gestos caen entre 145,2 y 145,5 s, a 16-17 s del inicio de cada prueba. Se deduce restando los 5 s de la aserción a la hora de fallo.
- Por los `goto` de los specs anteriores en el orden de la corrida, este es el primero que pide `/`: los otros usan `/tarifas`, `/studio/login` y rutas parecidas. Que las tres pruebas esperen la misma compilación es inferencia.
- La prueba sin JavaScript, en el mismo tramo, pasa.
- En la corrida en caliente (`r4-caliente-arreglo.json`), las cuatro pasan al primer intento.
- En otra corrida en frío (`r1-frio.json`), las cuatro pasan al primer intento. No falla siempre.

**Medido con el censo, 1 worker, en frío, sobre `d6369a677`:**

- La recarga no hizo falta para este rojo: 0 recargas en los 4 intentos con JavaScript, y la prueba de evidencia visual falló en la línea 103 igual que con 8 workers (`0` y luego `12 × 1`, 1 de 2).
- De `load` a hidratar el carrusel pasan 249-995 ms, en 5 cargas, y las pruebas actúan casi en seguida. Los controles manuales pulsaron 70 ms después de hidratar el carrusel; deslizar mandó el `touchstart` 376 ms antes. La sonda mira cada 50 ms.
- Con la CPU del navegador a ×8, de `load` a hidratar pasan de 7,4 a 8,9 s. Esa corrida no sirve como control: las pruebas vencen a los 60 s por lentitud.

**Leído en el código:**

- `LazyVideo` monta el `<video>` con un `IntersectionObserver` creado en un `useEffect`, con margen de 300 px. El spec recorre los dos clips sin parar. Si termina antes de hidratar, el observador solo ve el último.
- Esa disposición explica la firma de la línea 103. El arreglo la cubre, pero falta forzarla para darla por probada.

**Inferencia, sin medir:**

- Las líneas 19 y 72 serían la misma carrera: el gesto llega antes de que React escuche. Coinciden en hora con la línea 103 y aparecen solo en frío.
- Un `touchstart` antes de hidratar no siempre se pierde: con la CPU a ×8 uno llegó 6 s antes y la prueba pasó. Parece depender de si `hydrateRoot` ya corrió. La sonda `raiz-escucha` lo mide en la próxima corrida.
- La recarga por `sync` no queda descartada en este spec con 8 workers. Solo el censo de la línea base lo dice.

## ARREGLO ESCRITO (SIN COMMIT Y SIN CORRER)

En `e2e/company-photo-carousel.spec.ts`:

- `abrirCarrusel(page)`: `goto`, llevar la galería a la vista y `esperarHidratado` sobre «Foto anterior». Lo usan las 3 pruebas que tocan el carrusel.
- `recorrerVideos(page)`: se detiene en cada clip hasta que monte su `<video>`. Después sigue exigiendo los 2 videos.

No se quita ni se relaja ninguna aserción, y la prueba sin JavaScript no cambia. `evitarRecargaDeHmr` no está puesto: entra solo si el censo mide recargas en estas pruebas.

## PLAN AL RECIBIR TURNO

Medir antes de cada corrida con `Get-WmiObject`, sin correr si hay un `verify` vivo.

1. **1 worker, control rojo.** Con `goto("/", { waitUntil: "commit" })` temporal, sin compilar en frío:
   - spec viejo: debe fallar en las líneas 19, 72 y 103, o decir que la hipótesis no se sostiene;
   - spec nuevo: debe pasar;
   - spec nuevo con mutantes de producto (`onClick` de «Foto anterior» vacío, umbral de deslizar imposible, `setShow` que no corre): cada uno debe dar rojo en su prueba.
2. **8 workers, 2 corridas en frío de línea base** con el spec viejo y el censo: causa medida y datos para la propuesta.
3. **8 workers, 2 corridas en frío con el arreglo:** criterio de «Listo».

## PROPUESTA PARA EL RESTO DE LOS SPECS (NO HECHA)

No es parte de esta tarea. Falta el dato que la decide: cuántas pruebas recargan en una corrida real. El censo de la línea base lo da sin corridas extra, porque cubre todos los specs por `--tsconfig`.

Lo que ya se sabe:

- Corridas en frío de la #365: `r1` da 1 rojo (los CTA, recarga medida) y `r3` da 3 flaky (este spec). En caliente, `r4` da 0.
- En `r1`, durante 20 s, una sola página vio cambiar el hash de `built` 2 o 3 veces por intento.
- La recarga y la hidratación son problemas distintos. Ninguna de las opciones de abajo arregla sola un gesto sobre un control sin hidratar.

| Opción | Qué hace | A favor | En contra |
|---|---|---|---|
| A. Fixture común | `test` propio con `context.routeWebSocket` que descarta el `sync` | Cierra la recarga en todas las pruebas, también en reintentos. Producción no tiene HMR | Cambia el import de los 16 specs que usan `@playwright/test`. No ayuda con la hidratación |
| B. Calentar rutas | `globalSetup` que visita cada ruta antes de los workers | Quita la compilación del primer pase, la raíz de las dos carreras | Hay que mantener la lista de rutas y suma tiempo al arranque, sin medir. `next dev` descarta páginas inactivas tras 60 s, con un búfer de 5 (`next/dist/server/config-shared.js:108-109`), así que puede volver a compilar y cambiar el hash |
| C. E2E contra `next start` | Probar el build, sin HMR ni compilación por ruta | Elimina las dos causas | Cambio mayor en `verify`: el build tendría que ir antes del e2e. Sin medir |

**Recomendación provisional:** A, si el censo mide recargas en más specs que los ya cubiertos. Si solo aparecen en pruebas con esperas largas, seguir por prueba con `evitarRecargaDeHmr`. B no la recomendaría sin medir antes si el calentamiento dura: por el descarte de páginas puede no durar. La decide el Director General.

## VALIDACIÓN

Corridas hechas, todas con 1 worker en chromium, sobre `d6369a677`, con el spec viejo y el censo:

| # | Horario | Alcance | Resultado |
|---|---|---|---|
| 1 | 04:37:35Z-04:39:18Z | Spec, en frío | **PASÓ** con 1 flaky: línea 103 al primer intento |
| 2 | 04:40:55Z-04:44:46Z | Spec, caliente, CPU ×8, sin reintentos | **FALLÓ**, 2 de 4 vencen a 60 s. Descartada como control |

| Comprobación | Resultado |
|---|---|
| Spec con 8 workers, dos corridas | **NO EJECUTADO**: sin turno |
| Control rojo | **NO EJECUTADO**: sin turno |
| `tsc` | **NO EJECUTADO** con la configuración del repo. Una corrida con `--skipLibCheck false` listó errores de `pglite` entre los primeros 5, sin ver este spec; no sirve como evidencia |
| `pnpm verify` | **NO EJECUTADO**: sin turno |

**Incidente:** la corrida 2 estaba viva cuando el Director General midió la máquina y le estorbó al `verify` de la #356. La lancé después de pedir turno y antes de su respuesta. Terminó sola a las 04:44:46Z; a las 04:47:34Z no quedaban procesos ni puertos.

## COMMITS

Ninguno propio todavía.

## PR / BRANCH

Rama `claude/vibrant-hertz-85293f`, sin publicar. La PR en borrador se abre con el arreglo probado.

## PENDIENTES DE ESTA TAREA

- Todo lo de **PLAN AL RECIBIR TURNO**.
- Quitar del árbol `e2e/_helpers/_censo-local.ts` y `tsconfig.censo-local.json`, que son temporales y no van en la PR.
- Completar la propuesta con el censo.
- Impacto documental: revisar `e2e/README.md` al cerrar. Sin más documentos canónicos afectados hasta ahora.

## FUERA DE ALCANCE DETECTADO

- **Otros specs pueden pulsar sin hidratar.** El censo lista por archivo cuántos gestos caen sobre controles sin hidratar. Solo reportarlos.
- **Aviso de hidratación en `/`,** ya anotado en el handoff de la #365. Sigue sin investigar.
- **`--maxWorkers=1` no existe en Playwright.** La opción es `--workers=1` o `E2E_WORKERS=1`.

## HANDOFF AL DIRECTOR

- **Siguiente acción:** avisarme cuando toque el turno: 2 corridas de línea base y 2 con el arreglo, más la tanda focal de control.
- **Depende de la #365:** esta rama la contiene. Hasta que se integre, la PR mostrará también sus commits.
