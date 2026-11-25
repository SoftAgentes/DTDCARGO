# Tracking · propuesta local Datos / Plan

## OBJETIVO ORIGINAL

Muestra autónoma interactiva desde c80cde253c0b8dcd25fea045daf6d7c6ec9ae70a, envío DTD-FICTICIO de tracking-muestra-7e02504f.html, con consumidores reales. Un inicio de edición por sección, identidad seleccionable, etiquetas persistentes, Guardar/Cancelar, motivo del Plan, restauración/foco al cancelar, conservación tras error y anuncio de éxito. Capacidades/privacidad reales, consulta sin permiso y medidas en contenedor. Sam debe evaluar la muestra antes de aceptar patrón; no se promueve producto.

Owner/sesión d4c09a58-b40f-41c6-9022-bfbdb13083ec; hijo propio tracking-propuesta-datos-plan-0688, rama SoftAgentes/tracking-propuesta-datos-plan-0688. Guard/claim propios. Turnos ligero y físico concluidos conforme a las cesiones documentadas, sin desplazar reservas.

## ALLOWLIST

- scripts/fixtures/tracking-propuesta.tsx y tracking-propuesta.css: envoltorio local de propuesta y escenarios ficticios.
- scripts/fixtures/tracking-propuesta-build.mjs: bundle HTML autónomo con consumidores de esta cabeza, tokens/fuentes locales y fronteras de I/O sustituidas.
- scripts/fixtures/tracking-propuesta-dom.mjs: banco local del HTML con React/DOM, teclado y fronteras sustituidas, sin navegador.
- docs/design/studio/tracking-datos-plan-propuesta/: muestra generada y documentación de propuesta, no ruta de producto.
- docs/specs/0688-rebrand-simetria-pantallas/spec.md y este handoff.

Ningún cambio bajo app/, lib/ o servidor; sin instalación, servicios ni writes. El formulario real conserva controles/validación, pero el envoltorio intercepta submit para simular error/éxito solo en memoria. Capacidades reproducidas desde page.tsx (moduleEditGate tracking para Datos/Plan; canSpecial correct_shipment_measures aparte), y filtrado de nombre/GPS antes de pasar props cuando están ocultos. La muestra no prueba RBAC/DB reales.

Observaciones del Director msg_35b72b4ec86b: a 320 corregir desplazamiento del rótulo Destino por su acción, énfasis verde/punteado GPS y opción de categoría cortada. Se resolverán solo en la propuesta; nombre/disponibilidad del enlace de mapa originales, foco claro y explicación de guardado conservados.

Cola confirmada msg_d5f0d590530a: verify ctx_c16a09948c84 → Costing → Admin F3 → Botones → Comprobante ctx_f5176f983e52 → esta muestra → Dirección. Solicitudes directas enviadas a verify msg_ba42b4ec277f para turno ligero libre posterior al gate, y Comprobante msg_e346f67473c8 para cierre físico de navegador. Confirmaciones recibidas msg_183c50a5c5e2 y msg_69e97de202ba, aún sin liberación efectiva de esas ventanas; no se ejecutan cargas mientras tanto.

## COMPLETADO

HTML autónomo final en `docs/design/studio/tracking-datos-plan-propuesta/tracking-propuesta.html`, 502298 bytes, SHA-256 `916d7321bbd856832fb5cec893ee6ed1b4b2d5fdb4361a8d5b0bf85a4c9b6b08`. Incluye fuentes/tokens locales y consumidores reales; manifiesto con huellas y comparación contra tracking-muestra-7e02504f.html. Sin entradas de servidor en el bundle, CSP sin conexión y submits interceptados. Fuente base DTD-FICTICIO conserva identidad, cero de peso, CBM ausente, notas con salto y fecha/zona originales; variantes terrestres expresamente identificadas.

Propuesta: consulta inicial, un Editar datos/Editar plan según sección/capacidad; edición con etiquetas persistentes, secciones y Guardar/Cancelar. Error simulado conserva controles reales; Cancelar desmonta/remonta desde snapshot y vuelve al disparador; éxito local actualiza snapshot/anuncio. El Plan conserva zona, fechas normalizadas y motivo requerido. Identidad sigue siendo Ficha/texto seleccionable. Contenedor no ofrece inputs de peso/CBM; privacidad filtra nombre/GPS antes de pasar props y omite ubicación del payload sintético. El mapa conserva etiqueta/href/disponibilidad y se intercepta su activación para no abrir servicios.

Revisión física de 320 px completada: acción Destino después del campo, GPS neutro y categorías nativas con texto completo envolvente en vez de select estrecho. No se observaron desbordamientos en los estados medidos. El coste visible es más altura para las seis opciones de categoría: no se oculta ese intercambio y Sam debe evaluar si prefiere otro control completo antes de promoverlo.

## VALIDACIÓN

Turno ligero autorizado por Admin msg_7391e0a11a21 después del cierre efectivo del verify y Costing. Ejecución serial sin navegador/servidor propios, conservando todos los logs en `%LOCALAPPDATA%/DTD-rebrand-evidencia/0688-propuesta-datos-plan/task_7db2ae990a88/`:

- Esbuild final: PASÓ, exit 0 (`build-3.log`). Cache existente esbuild 0.28.1, sin instalación ni escritura en destino de la junction. Entradas de servidor: cero. Primera carga no encontró esbuild como dependencia directa; se resolvió el único cache existente. Segundo HTML no montó los consumidores por JSX clásico heredado de Next; el builder ahora exige runtime automático. Se conservan esas salidas sin presentarlas como producto validado.
- DOM ESM: PASÓ, exit 0, ocho escenarios (`dom-final.log`, `dom.json`) sobre la versión previa 1f2dff5e: Datos/Plan editables, contenedor, privacidad reservada, consulta de ambas secciones y terrestre con/sin GPS. Enter abre, Space cancela, foco inicial en formulario y retorno exacto, Cancelar restaura, error conserva texto/fecha, éxito se anuncia. Cada escenario de edición hace dos intentos exclusivamente locales (error/éxito), cero invocaciones de fronteras de negocio y cero red. Consulta sin formulario ni inicio de edición. Sin sleeps fijos: espera de mutaciones y estado observable con tope de fallo. El único delta posterior es el anclaje del subtítulo Medidas al grupo entero; no cambia controles ni callbacks y se acreditó físicamente, sin repetir la matriz DOM.
- Tipos nativos focales: PASÓ, exit 0 (`tipos-final.log`), tsconfig heredado/cache TEMP; incluye declaración específica vigente carga-modales-virtual.d.ts, sin debilitar TypeScript. La primera configuración temporal omitía esa declaración y dio TS2882; no se modificó el módulo ni la política de tipos.
- Lint canónico focal: FALLÓ, exit 2 (`lint.log`), mismo error de configuración preexistente del verify: regla react-hooks/set-state-in-effect sin plugin registrado para scripts. No se cambia eslint.config ni se atribuye a la propuesta.
- Lint suplementario focal: PASÓ, exit 0 (`lint-suplementario-final.log`), API ESLint con configuración vigente y el mismo plugin de hooks registrado para estos archivos, sin bajar reglas. Halló y se corrigieron imports CommonJS del banco, convertido a ESM; no equivale a verde del lint canónico.
- Navegador Orca: PASÓ en los estados descritos abajo, después de cesión efectiva de Comprobante msg_12a2fe000dcf / msg_7e653b2710bb. Una sola pestaña local, sin servidor. Verify/build global/DB/publicación: NO EJECUTADOS.

HTML compartido a Dirección en msg_5ceb78fd4961 al quedar usable, sin esperar capturas. La copia inline inicial 1f2dff5e se conserva como versión anterior; la entrega final usa `tracking-propuesta-916d7321.html`. No se publica externamente.

### Recorrido físico y diferencias observadas

Motor del navegador embebido de Orca, viewport CSS/DPR=1: 1280×900, 320×700 y 390×844. Son cambios de viewport, no zoom nativo ni un dispositivo físico. CLI/browser.jsonl conserva acciones/snapshots/medidas y cierre, y capturas.ps1 el procedimiento de captura local. No se usó ningún servicio de negocio.

- Antes: los consumidores reales permanecen directamente editables, sin inicio explícito ni Cancelar; 320 terrestre reproduce Destino desfasado por la acción sobre el input, bloque GPS verde/punteado y categoría seleccionada cortada. Las capturas «antes» son esos consumidores en el mismo marco local de comparación y tipografía, no una sesión del ERP productivo.
- Después: vista de lectura con un Editar por sección, identidad seleccionable (`userSelect=text` medido), etiquetas persistentes, grupos y pie con explicación de guardado. En escritorio Origen/Destino comparten y=386,97 y Peso/Volumen y=538,47; no hay acción intercalada entre etiqueta/campo.
- A 320 el GPS mide x=21/right=289, fondo rgba(0,0,0,0), borderStyle=none. Enlace «Abrir en Google Maps ↗» conserva nombre/href y disponibilidad; sin GPS no aparece (DOM). El enlace está subrayado y es secundario. No se abren mapas reales.
- Categorías completas visibles, sin ellipsis: texto Camión chico mide 204 CSS px dentro del ancho útil; ArrowDown desde Camión chico selecciona Camión pesado y el select original conserva value=camion_pesado. Todos los inputs de texto medidos a 320 quedan entre x=21 y right=289. No hay overflow horizontal observado.
- Teclado real de Orca: Enter abre; foco inicial en Origen/zona; Tab desde Notas alcanza Guardar habilitado, Enter simula error y mantiene la nota; Cancelar restaura Nota + salto + con salto y retorna a Editar datos. En Plan, motivo queda tras error, pie completo medido entre y=483,98 y bottom=654,98 dentro de 700 de alto; Cancelar retorna a Editar plan. Guardar Plan emite un solo intento-local y un exito-local con motivo exacto y fechas ISO, cero fronteras invocadas, cierra edición y anuncia «Plan guardado en la muestra local.».
- A 390 consulta sin permiso tiene cero forms y cero botones dentro del panel. Privacidad regional no pinta nombre ni GPS, y en contenedor no hay inputs weight_kg/volume_m3. La alusión condicional del pie a Corregir medidas es explicación, no un botón ni concesión de capacidad; el flujo propio de corrección está fuera de esta muestra.
- Contraste medido con colores computados sobre panel (WCAG): texto 16,49 claro / 13,08 oscuro; ayuda 5,33 / 6,86; botón primario 7,66 / 7,00. Cuerpo Nunito Sans, títulos Sora y códigos JetBrains Mono embebidos. Foco azul de 2 px + offset de escala visible en capturas.

Hallazgo corregido durante la ventana: la anotación inicial de Medidas insertaba el título dentro de Peso por la profundidad interna de NumericInput. Se preservó `diagnostico-heading-1280.png`, se cambió a localizar el contenedor grid y se regeneró (`build-visual.log` exit 0); captura final y medición alineada acreditan la corrección. Tipos/lint anteriores conservan su alcance; el selector DOM fue el único cambio posterior de TSX.

Capturas principales (todas en la carpeta externa de evidencia):

- `antes-light-1280-datos.png`, `antes-light-1280-plan.png`, `despues-light-1280-lectura-datos.png`, `despues-light-1280-lectura-plan.png`, `despues-light-1280-editar-datos.png`, `despues-light-1280-editar-plan-superior.png` y `...-pie.png`.
- `antes-light-320-terrestre-superior.png` / `...-inferior.png`; `despues-light-320-terrestre-editar-superior.png`, `...-gps-categorias.png`, `despues-light-320-error-pie.png` y `...-cancelar-foco.png`.
- `despues-dark-320-categorias-teclado.png`, `despues-dark-320-pie-teclado.png`, `antes-dark-320-plan.png`, `despues-dark-320-editar-plan-pie.png`, `despues-dark-320-plan-error-pie-completo.png`, `despues-dark-320-plan-guardado.png`.
- `despues-light-390-privacidad-lectura.png`, `...-editar.png`, `despues-light-390-consulta.png`, `despues-dark-390-lectura-datos.png`.

Limitación instrumental: full-screenshot puede repetir una franja superior en páginas altas al componer. Las capturas posteriores usan viewport y se distinguen superior/pie; no se usa ese artefacto como evidencia de reflujo defectuoso. Capturas prueban geometría de estos estados, no equivalencia entre motor embebido y Safari/Android ni accesibilidad de un lector de pantalla.

### UI-CHECK advisory

⭐ Mejora principal verificada: lectura e inicio inequívoco, guardar/cancelar próximos, identidad fuera de inputs y pie alcanzable. Las tres observaciones del Director quedaron resueltas en la propuesta a 320. Marca: tokens vigentes, familias locales, azul para acción/foco y neutro para lectura/GPS; sin patrón nuevo promovido. Estados presentes: consulta, edición, sin cambios, error local conservado, éxito anunciado, cancelar/foco. Pendiente de decisión visual de Sam (media): la lista de categorías completa consume más altura; controles de comparación quedan fuera del flujo y bajo details. Veredicto: propuesta lista para evaluar, no aceptación productiva.

## COMMITS

Un commit local de muestra, fuentes, banco y documentación; SHA informado al crearlo. Sin push.

## PR / BRANCH

Local, sin push ni publicación.

## PENDIENTES DE ESTA TAREA

Revisión visual de Sam y decisión de ajustes/aceptación. Implementación productiva, revisión de seguridad/permisos real e integración quedarían para un encargo explícito posterior; este corte entrega solo la propuesta.

## FUERA DE ALCANCE DETECTADO

No se decide aceptación global del patrón ni se sustituyen consumidores productivos.

## HANDOFF AL DIRECTOR

Tanda ligera cerrada físicamente: aviso a Admin msg_8da6aba39f99 para su comprobación CSS breve, cesión directa a ctx_f6edb7c6940e msg_b73391dfa7aa respetando ese cierre puntual, y copia a Dirección msg_27d04d88f08f. Sin procesos propios de esbuild/DOM/lint/tipos ni navegador/servidor restantes; después solo preparación estática hasta recibir la ventana de Comprobante. El navegador se recibió después en su ventana reservada y ya fue devuelto a Dirección. Árbol de producto intacto; no se promueve patrón ni se altera el candidato verify.

Ventana física terminada: pestaña e08f6c99-23c2-4cea-a794-bd8b685623c2 cerrada con closed=true y cesión a Dirección msg_4e7780cd14f1. Sin servidor ni procesos propios de navegador/banco; después solo recibo/documentación/Git. La muestra conserva reservas y el cierre sigue sin aceptar patrón ni promover producto.
