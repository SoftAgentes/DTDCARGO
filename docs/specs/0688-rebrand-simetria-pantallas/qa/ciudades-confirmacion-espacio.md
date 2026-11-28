# SDD-0688 · Confirmación de ciudades: alcance y gap

Fecha: 2026-11-27. Tarea `task_a1b3c301ae73`; dispatch `ctx_dd792e432e34`; sesión `43791d96-d63b-45ad-9b17-5d06a3d54351`. Base exacta `4fabbba389b05c6f127cbe3230a04ce907e912b8`, rama `SoftAgentes/f9-ciudades-confirmacion-0688`. Guard y claim `task_a1b3c301ae73` adquiridos y verificados antes de escribir. Sin cambios de producto.

## Dictamen

La confirmación actual sí llega al DOM accesible mediante el DrawerFooter real. En editar con ciudad, Eliminar abre «¿Seguro?», «Sí, eliminar» y «No». No vuelve al estado anterior sin invocar servicios; confirmar mediante Enter invoca exclusivamente `delete:ciudad-ficticia`, una vez, y el doble permite observar espera y error. El negativo que conserva el prop y descarta su renderizado pierde Eliminar y, por tanto, la confirmación: el banco detecta la diferencia entre construir JSX y pintarlo.

La firma `3536972db087915fd0f5606d` aporta separación geométrica. Omitir exclusivamente `gap: 6` produce gap computado `normal` (cero efectivo): Sí se desplaza 6 px y No 12 px hacia la izquierda, sin alterar las acciones observadas. Restaurar reproduce la geometría base. No se demuestra una necesidad funcional del gap ni corresponde otorgarle crédito funcional o autorizar su retirada.

No se reproduce recorte de estos botones a 320/390 × 900 CSS px. El estilo vigente `.studio-panel-medido > footer { flex-wrap: wrap; }` permite dos filas. En escritorio 1280 × 900 las acciones caben en una fila. El límite histórico permanece: origen `3fe99e2b9cd60ccf4a7d34fc` en `60d2a7a14925731f7df15b242b6d98fda4b8ceb1` no fue sometido aquí a un recorrido equivalente de estados; esta observación actual no habilita el traslado rechazado.

## Banco y procedencia

Evidencia externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_a1b3c301ae73/`. `build.mjs` genera copias empaquetadas, sin mutar fuentes. Usa CityDrawer, DrawerShell/DrawerFooter, useDialogA11y, NumericInput y Aviso reales; tokens.css, studio.css y puente tipográfico real con Nunito Sans/Sora locales. Dobles de las tres acciones, router, toast, traducción y cierre del icono; sin credenciales, DB ni red de servicios. Solo HTTP en `127.0.0.1:4899`. El proveedor es `../rebrand-qa-gate-reparado/node_modules`, sin instalaciones ni junction.

`manifest.json` conserva rutas reales y versiones efectivas de React, React DOM y TypeScript, Node y hashes de fuentes. Lock Git de la base, pnpm-lock.yaml del proveedor y node_modules/.pnpm/lock.yaml coinciden en bytes y SHA-256 `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`. Esbuild utilizado: 0.28.1 dentro del proveedor. No se reutilizó la instalación con desajuste señalada en `cn-despacho-resultados-en-curso`.

Un primer diagnóstico omitía meta viewport y móvil tenía layout viewport 980: sus acciones/resultados se conservan con prefijo `diagnostico-sin-meta-` y no son aceptación. El generador corregido incluye meta viewport y los resultados aceptados verifican innerWidth 320, 390 o 1280.

## Contrastes y geometría

`run.mjs`, `actions.json` y `results.json` conservan comandos Orca, resultados y mediciones por estado. Se usa un único tab serial, con localización por rol/nombre accesible y refs de snapshot; no se llama directamente a handlers React. La medición registra rectángulos, intersección con viewport y ancestros con overflow, receptor central, foco, disabled, llamadas y gap computado.

| Variante | Ancho | Sí x/y | No x/y | Gap |
|---|---:|---:|---:|---:|
| Base | 320 | 91/800 | 193/800 | 6 |
| Sin gap | 320 | 85/800 | 181/800 | 0 |
| Restaurada | 320 | 91/800 | 193/800 | 6 |
| Base | 390 | 94/800 | 195/800 | 6 |
| Sin gap | 390 | 88/800 | 183/800 | 0 |
| Restaurada | 390 | 94/800 | 195/800 | 6 |
| Base | 1280 | 718/846 | 820/846 | 6 |
| Sin gap | 1280 | 712/846 | 808/846 | 0 |
| Restaurada | 1280 | 718/846 | 820/846 | 6 |

Coordenadas redondeadas; detalle decimal en JSON. Sí mide aproximadamente 96 × 36 y No 45 × 36. Ambos completos frente a ancestros y con receptores centrales distintos. Cancelar y Guardar cambios conservan su posición; en móvil aparecen en la fila inferior. Durante la espera ficticia Sí cambia a Eliminando y ambos botones de confirmación quedan deshabilitados; el error vuelve a Eliminar y muestra «Error ficticio eliminar». La separación cero tampoco solapa los rectángulos, aunque elimina el aire visual entre ellos.

El control de sensibilidad modifica únicamente gap a 60 en copia. El control adicional control-wrap explicita en el inline del footer la envoltura que ya aporta el CSS vigente. Ninguno cambia producto ni constituye una propuesta de parche.

Con gap 60, a 320 el botón No comienza en x=300,69 y deja de estar completamente visible; el receptor de su centro desaparece del viewport. A 390/1280 sigue completo. El control demuestra sensibilidad del oráculo frente al recorte; no es un defecto de la base.

`extra.mjs` y `extra-actions.json` añaden crear y editar sin confirmación, Cancelar y Escape en los tres anchos: ambos cierres desmontan el diálogo, registran solo close y no llaman acciones. Crear no ofrece Eliminar. El toque emulado `tap` acciona No y Sí en la base, con resultados distinguibles y una única llamada de eliminación. `touch.mjs` no resolvió refs y no ejecutó sus taps: se conserva como diagnóstico, no como aceptación. `touch2.mjs` sí ejecutó taps de No en sin-gap/restaurada a 320/390; sus pasos posteriores presentan receptores no resueltos y no acreditan confirmación táctil completa de esas variantes. Queda **NO VERIFICADA** esa cobertura adicional, aunque su confirmación por Enter y geometría sí están medidas. Las capturas se preservan en el expediente externo; no equivalen a hardware físico.

### Hallazgo de foco independiente del espaciado

Después de No activado con Enter, el botón se desmonta y `document.activeElement` pasa a BODY; también después del error de eliminación. Se observa en base/sin-gap/restaurada a los tres anchos, por lo que no es causalidad del gap ni un defecto exclusivo de pantalla estrecha. Los botones permanecen visibles y las acciones son correctas. El receptor esperado para continuidad de la decisión es Eliminar tras No, y el aviso de error o un control del diálogo tras el error; esta expectativa se declara como criterio de accesibilidad del dictamen, no como regla añadida al catálogo. No se modifica producto para resolverlo. El control externo reversible de foco explícito en `focus-control.json` confirma `focused:true` y receptor Eliminar. El intento anterior en `final-actions.json` no encontraba Eliminar y no se acredita como control positivo. Tab devuelve el foco a Cerrar en los registros de touch2-actions.json; eso no equivale a devolverlo a la decisión que se abandonó. Escape desde confirmación desmonta el diálogo sin llamada destructiva, registrado en final-actions.json.

## Cierre local y pendientes

Banco serial terminado; tab Orca cerrado con `closed:true`, servidor PID 11968 terminado y ausencia comprobada. `recursos.json` conserva hora y memoria disponible; se notificó directamente al worker que esperaba el turno. `cierre.json` conserva SHA final y huellas. Solo dos documentos versionados. Permanece pendiente la confirmación táctil completa de sin-gap/restaurada; no se amplía el banco ni se retiran reglas por esta evidencia parcial. Las pruebas de teclado, el negativo del footer y el dictamen geométrico sí terminaron. El hallazgo de foco es independiente y se entrega sin parche.

## Scanner, inventario y límites

`scanner-slot.json` conserva la extracción focal actual: propietario div, ramas edit+city y confirmDelete, con unsupported JsxAttribute/JsxAttributes/JsxSelfClosingElement. El catálogo vigente no contiene CityDrawer ni esta firma. `pins.json` conserva huellas del scanner, catálogo y baseline originales. No se modifican ni regeneran, ni se corren otros bancos F9. El negativo se rechaza por el oráculo runtime; no se atribuye al scanner una capacidad nueva de seguir slots.

Esta prueba es de componente real en host ficticio, con estilos vigentes y Chromium de Orca. No acredita autenticación, navegación de administración completa, hardware físico ni persistencia. No se ejecuta verify integral, DB, PR, push ni despliegue. Un resultado geométrico no da por aprobada gobernanza ni cambia el conteo F9.
