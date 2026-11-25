# F10 · Botones y mensajes del Portal · SDD-0688

Fecha: 2026-11-25. Base del hijo: `181e839bd4c9052bb5f042c4067e2eb7a5f4bee8`.

## Evidencia antes y alcance exacto

Dirección entregó `%LOCALAPPDATA%/DTD-rebrand-evidencia/0688-f10-portal-feedback/resultado.json`, sobre `60d2a7a14925731f7df15b242b6d98fda4b8ceb1`.
Cotejo `git rev-parse HEAD:<ruta>`: MarkLessonButton = `3a7124c16750cb786e9fe9fd6cab4de650a9594c`; CopyCodeButton = `7b6166fbbf8c29d5ea2d7d2f9341ddb663beac8d`. Ambos idénticos a los de Dirección aunque cambió la base.
Antes: resultado fallido revierte pero expone texto interno; promesa rechazada llega al borde sintético y pierde el componente; clipboard denegado no ofrece explicación. Dirección midió una llamada por gesto en espera.

Allowlist exacta (producto, pruebas y documentación):

- `app/portal/(app)/academia/_components/MarkLessonButton.tsx`
- `app/portal/(app)/perfil/CopyCodeButton.tsx`
- `app/portal/feedback-0688.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/f10-portal-feedback.md`
- `.agents/handoffs/task_e8d526227d72.md`

No fue necesario cambiar el padre de Perfil: el fallback recibe exactamente el mismo literal `markbox` que ya imprime `perfil/page.tsx`. No agrega lectura, formato ni transformación. El campo readonly permite selección, foco y teclado; no simula una escritura al clipboard.

## Inventario por regla 1–9

Inventario de código y pruebas existentes, no certificación visual de todo Portal. Las medidas 10–11 quedan fuera. No se migran otros consumidores.

| Regla | Antes / evidencia Portal | Después en el piloto | Clasificación y límite de pruebas |
|---|---|---|---|
| 1 verbo + sustantivo | MarkLesson: «Marcar como completada»; CopyCode: «Copiar código». El estado «Lección completada» describe el resultado y el botón permite deshacer | Se conservan etiquetas; «Guardando…» y «Copiando…» solo mientras esperan | Cumplimiento del contexto por lectura; React verifica estados y deshacer. No auditoría léxica exhaustiva |
| 2 máximo tres por grupo | Un botón por cada piloto; otros grupos Portal no certificados | Un botón más un campo readonly de recuperación | Cumplimiento local por estructura. No aplica límite de fila de tabla al piloto |
| 3 tamaño único por grupo | Grupo unitario en ambos casos | Sin cambios de medidas | No aplica comparación entre botones en estos grupos; dimensiones de otros grupos NV |
| 4 destructivo con énfasis e identificación | Piloto guarda preferencia o copia código; no destruye | No se crean acciones destructivas | No aplica. `perfil/PortalAddresses.delete-state.test.tsx` cubre borrado en otro flujo, no demuestra sus tres énfasis |
| 5 icono fijo a la izquierda | IconCheck y CheckIcon preceden al texto | Se conserva ese orden | Cumplimiento por JSX; no prueba geométrica ni snapshot visual |
| 6 etiqueta sin cortar | Piloto sin truncate ni ellipsis; `ShareProviderButton.tsx` sí contiene truncate en un botón | No se añaden restricciones ni medidas | Piloto cumple por lectura; no conformidad detectada fuera de alcance en ShareProviderButton. Reflujo real a zoom NV |
| 7 tipos de aviso | MarkLesson usa alert local, CopyCode status; no había alerta para clipboard fallido | Error en línea con siguiente acción; éxito de copia por status tras resolución | Cumplimiento local. Tests montan React y consultan alert/status; no prueban lector real |
| 8 persistencia explícita | Error devuelto visible hasta nueva acción; rechazo escapaba. Copiado duraba 1,8 s sin nueva recuperación | Error persiste hasta reintento; copia manual permanece hasta reintentar o cambiar código. Éxito transitorio 1,8 s con literal disponible en Perfil | Cumplimiento local de error y recuperación probado. Expiración de 1,8 s por lectura, no medida por test; no se afirma conformidad global de toasts |
| 9 aviso sobre botones del pie | Error de lección estaba debajo; clipboard sin aviso | Alertas antes del botón de su propio contexto | Cumplimiento del lugar local por JSX; no hay formulario con pie en estos dos pilotos. Otros formularios Portal NV |

## Qué cubren ya las pruebas del Portal

Lectura de pruebas existentes, sin ejecutarlas en este turno:

- `app/portal/la-accion-lanza.test.tsx`: acciones que rechazan conservan formularios y contenido con dobles y borde sintético; no importaba estos dos pilotos.
- `app/portal/(app)/perfil/ProfileEditControls.test.tsx`: error conserva lo escrito y vuelve al primer paso; cupos y confirmación de edición. No valida copia ni reglas visuales 1–6.
- `app/portal/(app)/_simple/__tests__/BloqueProveedor.test.tsx`: clipboard en memoria en otro consumidor. No equivale a denegado/ausente de Perfil.
- `app/portal/(app)/reclamos/_components/PortalClaims.test.tsx`: icono y texto en estados; no ubicación de iconos de todos los botones.
- Tests tenant/RPC/SQL verifican fronteras y datos en sus ámbitos; no se ejecutaron ni se modificaron y no prueban simetría o anuncios accesibles.

## Después: contratos montados y salida

Único archivo focal `app/portal/feedback-0688.test.tsx`, siete casos, `--maxWorkers=1`, después de liberación expresa del turno Nómina por Dirección. Sin navegador, servicios, red, cuenta real ni clipboard del sistema. Acción mock y navigator.clipboard reemplazado en jsdom.

- Cuatro combinaciones de lección: inicial false/true × resultado fallido/promesa rechazada. En cada una: un llamado pese a dos eventos durante espera; rollback; alerta sin detalle interno; región de lección conservada; reintento exitoso (dos llamadas acumuladas); deshacer exitoso (tres llamadas acumuladas). Acción recibe curso/lección ficticios y el booleano correcto.
- Dos casos clipboard: denegado y ausente. Foco al input readonly, selección exacta de FICT-001, instrucción Ctrl+C, Tab y Enter al botón para reintentar. Denegado: una llamada fallida y una exitosa tras reset del espía; ausente: ninguna llamada inicial y una al habilitar el doble para reintentar. La fase posterior al reset exige exactamente una llamada con FICT-001.
- Un caso clipboard diferido: una llamada durante espera pese a eventos repetidos; no anuncia éxito temprano; cambia FICT-001 a FICT-002 durante espera y la resolución vieja no contamina el componente nuevo; una llamada posterior con FICT-002 y éxito solo al resolver.

Manejadores: `toggle` usa ref para bloqueo inmediato y try/catch/finally dentro de transición; `copy` bloquea con ref, espera writeText y captura rechazo/ausencia; effect enfoca/selecciona manual y limpia timer al desmontar; key por markbox reinicia el estado ante cambio de código. No se exponen errores originales.

PASÓ: focal final 7/7, un archivo, Vitest exit 0, 3,05 s. Salida local `focal-despues.txt` junto al resultado original. Primera corrida 6/7: doble ausente conservaba rechazo configurado para caso denegado; corregido el doble con reset antes del reintento. Una aserción añadida de conteo esperaba accidentalmente FICT-001 en el caso de sincronización; corregida a FICT-002 y repetido solo el mismo archivo. No se amplió la suite.

Limitación del entorno: no había node_modules propio; junction local a dependencias del checkout principal, sin copiar .env ni instalar. `pnpm exec` intentó auto-install y abortó antes de tests (`ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`); se usó `node node_modules/vitest/vitest.mjs` directamente. Runtime efectivo Vitest 4.1.12 frente a package.json ^5.1.0: pendiente confirmar con dependencias canónicas en integración. Warning Vite CommonJS conservado en salida.

NO EJECUTADO por encargo: verify global, build, suite completa, navegador y QA visual/lector real. No se anuncia aceptación visual ni release. Monitor/lector intactos. Sin push, merge ni producción.
