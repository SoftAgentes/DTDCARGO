# SDD-0688 · cinco resets duplicados de Tracking

## OBJETIVO ORIGINAL

Task task_692c80ed86fc / dispatch ctx_a74589a8966b. Owner/sesión 77a33571-621b-4552-a50a-17621f7c6d7e; Director 14b98827-b1e5-41f3-aee0-c72c837f96fc. Hijo exclusivo f9-tracking-resets-0688, rama SoftAgentes/f9-tracking-resets-0688, base exacta 9574c1770137e0d545fc72a58bfb859b892c9bd8. Guard y claim confirmados. Allowlist: cinco declaraciones de ShipmentEditing.module.css, adenda propia en spec y este handoff. Sin publicación ni integración.

## COMPLETADO

Retirados únicamente padding:0 y margin:0 de `.fields` y `.categories`, y padding:0 de `.categories legend`. `finalize.mjs` coteja el candidato contra sustituciones exactas del blob base; preserva todos los demás bytes. Git solo encuentra Datos y Plan como importadores del módulo. No se modifica TSX, reglas globales, acciones, permisos, lock, scanner, baseline, fixtures, obligaciones ni autoridad.

Evidencia externa `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_692c80ed86fc/`, sellada con evidencia.sha256. pipeline.json identifica hashes Git de layouts, globals.css, PostCSS, Studio, tokens y lock. Cadena cotejada: app/layout.tsx importa globals.css; su `@import "tailwindcss"` se expande mediante postcss.config.mjs (@tailwindcss/postcss); Studio layout importa studio.css que importa tokens.css; consumidores importan módulo. PostCSS 8.5.23 / Tailwind y plugin 4.3.5 del proveedor existente rebrand-qa-gate-reparado; lock idéntico faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d. Junction temporal retirada, sin instalación. globals.compiled.css SHA256 cbb9f431e8c58b40dbed2e776c6dcf9ff3f4b5084c640ac417f3907eeb4bcbfb. PostCSS no emitió warnings; esbuild advirtió una utilidad generada con interpolación literal ajena a estos selectores, sin pageerrors ni efecto observado en estos owners.

build.mjs deriva del histórico task_d3eb49cddcd7: resuelve fixture:preflight a la salida completa compilada de globals.css, sin copiar manualmente preflight. banco.tsx permanece idéntico al histórico. base-manifest y banco-manifest cotejan 83 entradas locales: solo difiere módulo CSS (`cotejo.json`). Builder base verifica todas contra Git; builder candidato exceptúa ese módulo y finalize verifica sus cinco sustituciones exactas. Font files locales, dobles explícitos de servidor, CSP sin conexiones/formularios externos. El banco reproduce la cascada relevante con módulos sin layer y global en sus layers; no reproduce el empaquetado Next completo. Los otros CSS públicos del root usan selectores de sus superficies; inspección dirigida no encontró reglas fieldset/legend de Tracking.

## VALIDACIÓN

`resultado.json`: 20 muestras base/candidato × Datos/Plan × 320/390/600/601/1280, 25 comparaciones exactas de estados. Mide owners/selectores, computed margin/padding por cuatro lados, rectángulos, scroll/client, bordes, leyenda/categorías y controles; edita notas largas, selecciona categoría, genera error ficticio y recorre Enter/Tab. Mantiene densidad compacta del banco histórico, tema claro y puntero fine; no acredita otras densidades/temas ni dispositivo físico. La comparación ignora únicamente nombre de clase owner (también registrado), no geometría o computed. Cero pageerrors y solicitudes externas.

Oráculos por sitio en `samples` candidato (`causal`): `.fields` padding/margin y `.categories` padding/margin quedan en 0px por lado. `.categories legend` padding queda 0px por lado y margin-bottom 4px por regla local con variable s-2. El selector universal compilado `*, ::after, ::before, ::backdrop, ::file-selector-button` gana desde `@layer base` tras retirar los literales. Contraste CSSOM reversible, sin editar producto: omitir margin/padding de ese reset expone fieldset margin 0/2/0/2px y padding 4.9/10.5/8.75/10.5px, y legend padding 0/2/0/2px; restaurar devuelve ceros. Cada muestra candidato registra regla, layer, reglas coincidentes y restauración. Plan carece de categories/legend: se registra ausencia por consumidor.

`pending.json`: 20 muestras adicionales en el mismo banco serial para espera disabled y error de ambos consumidores a los cinco anchos; paridad exacta. Los HTML *-pending solo demoran los dobles de guardado con promesa controlada, sin cambios de producto. `pending-instrumento-fallido.json` conserva intento inicial que localizó un input hidden de Plan; corregido a datetime-local y razón requerida, no es fallo de producto. Espera se midió con fieldset :disabled real y liberación a alerta real del componente. No se repiten familias táctiles de fila.50. No se acredita picker, lector de pantalla ni revisión visual integral; foco/teclado limitado a registros DOM y eventos reales Playwright del banco.

`scanner.json`, `gate.json`, `offsets.json`, `cotejo.json`: cinco bajas exactas, cero altas, restantes firmas/multiplicidades conservadas. F9 operativo 97/0/2 → 92/0/2; obligaciones globalsearch.dos-anclas y carga.srOnly siguen PENDIENTE/EVIDENCIA_REVISADA_AUSENTE. Sin crédito. Gate base se midió restaurando temporalmente CSS en try/finally, luego candidato comprobado. Fragmentos de reglas editadas cambian conforme a las bajas; resto de offsets/huellas se registra sin asumir identidad de fragmentos contextuales. Fila.50 mantiene firma 9725fe7161affb1cb9d33b8f y fragmentSha256 e49276eb5ad9b6d509eda550b742d9fffa7f01ed3ee447d798d547412d362903.

PASÓ: compilación CSS local, A/B, contraste causal restaurado, pending/error, scanner/gate, hashes de los cuatro recibos históricos (history.mjs), docs:check 697 specs, cápsula versionada 29 políticas y diff --check. Cumplimiento: allowlist y paridad focal. No aplica DB/permisos/componentes nuevos. NO EJECUTADO por encargo: verify, CI, instalación y servicios reales. Ningún generador sin modo check se usó como check.

## COMMITS

Commit selectivo local de producto y documentación; SHA comunicado por worker_done. Los SHA medidos y los hashes externos identifican candidato independientemente del commit documental.

## PR / BRANCH

SoftAgentes/f9-tracking-resets-0688, local. Sin PR, push, main, merge ni publicación.

## PENDIENTES DE ESTA TAREA

Revisión del Director. Alcance de aprobación: consumidores existentes y estilos de esta cabeza; otras rutas/estados no observados no reciben aprobación. No cierra F9/SDD. Turno exclusivo autorizado en msg_3f9d2341ab6a; contextos secuenciales efímeros cerrados en finally, browser.close confirmado y ausencia de sus PID verificada (`cierre.json`), sin servidor ni ventana visible. Junction retirada. Claim se libera tras commit y árbol limpio se comprueba al entregar.

## FUERA DE ALCANCE DETECTADO

Pull ff-only de dtd-cerebro abortó por divergencia; no se repara historia ni se publica nota por prohibición de push y alcance exclusivo de esta tarea. Fallos iniciales de resolución ESM/paquete antes del navegador se resolvieron con URL file y junction al proveedor cotejado. Warning de utilidad Tailwind ajena registrado, sin modificar producto para forzar medición.

## HANDOFF AL DIRECTOR

Revisar resultado.json, pending.json, pipeline.json, cotejo.json, gate.json y evidencia.sha256. Impacto documental limitado a adenda de spec y handoff propio. Los recibos previos conservan sus dictámenes y hashes; esta evidencia acredita exclusivamente las cinco bajas, sin nueva autoridad.
