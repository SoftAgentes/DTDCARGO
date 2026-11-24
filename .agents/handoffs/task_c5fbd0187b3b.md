# Rebrand continuo · task_c5fbd0187b3b

## OBJETIVO ORIGINAL
Recuperar el rebrand completo y presentar piloto ficticio de estados de campos antes de implementar contrato compartido.
Owner: 74434333-6d72-4966-b6e8-6a3ccab5c18c. Sesión Orca homónima. Rama SoftAgentes/rebrand-sistema-continuo. Raíz C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-sistema-continuo. Base/HEAD inicial fc36b40c58c2094f47f3d22f6b11c84ee67c6c23 (origin/main local). Guard OK; claim adquirido con UUID (el prefijo orca_session_id: es inválido para el harness). Sin cambios preexistentes.

## COMPLETADO
Piloto experimental docs/design/rebrand-erp/piloto-formularios/index.html, abre directamente como archivo local. Reutiliza tokens.css, studio.css y fuentes Nunito/Sora del repo. No es componente React ni promoción CMP; no modifica producto. Antes es reconstrucción de fuente, no producción. A: etiqueta/valor, ayuda visible y ejemplos fuera del campo. B: readonly copiable. Estados: vacío/ejemplo, valor editable, solo lectura, deshabilitado y ausencia de cliente. DTD-0000 comodín en escenario sin cliente; B es escenario independiente asignado DTD-DEMO. Peso editable fuera del contenedor y solo lectura dentro con vía Corregir medidas.

### Cronología y matriz (C = código/historia; NV = sin comprobación actual)
No crear otro índice global: las specs y sus handoffs son canónicos; esta tabla es un corte de recuperación.

| Frente | Evidencia actual | Pendiente y prioridad |
|---|---|---|
| Exploración Ant/Carbon, PR715 | gh: MERGED, ded17663d1b502d5ccd28bb35412f14339a67077; análisis en docs/design/rebrand-erp | No reinstalar bibliotecas ni repetir análisis |
| origin/claude/rebrand-design-aa6ba9 | punta a852e6a56, contiene borrador y decisión de cifras d10f228c2 | Histórica; comparar cambios concretos antes de rescatar |
| subdirector-rebrand-2fe7f3 | existe en worktree principal .claude/worktrees; HEAD 11f90a32e, status limpio leído | No editar árbol ajeno; no demuestra implementación nueva |
| codex/rediseno-studio-prueba | 04654f23f; botones/mensajes 177109018 y segunda tanda d5918a821 | Prueba histórica: UI actual difiere en 30 archivos de primitivas; no copiar por bloque |
| 0686 fases 0–2 | Spec y handoff documentan marca, tokens, 8 grupos ERP y revisiones; integradas en historia de main | No repetir migración de vino; medir residuos por lista cerrada |
| 0686 fase 3 móvil/noticias | #770, 33ef3ad82 | Recorrido visual histórico pendiente, no prueba de falla |
| 0686 3b Portal | #780 c1f915fc3, EXC-0654-01 cerrada | Foco Próximo arribo y nav activa se asignaron fase 4; verificar antes de reparar |
| 0686 3b web | #787 a4f255346, #788 dceb36b04, #791 444f48e9b presentes | No duplicar; revisar navy Contacto/fichas por fixtures |
| 0686 fase 4 | Spec: hex y acceso; pendientes de Portal y tierBadgeTone históricos | P1 inventario acotado y allowlist antes de implementación |
| 0686 fase 5 | Documentos, correos e identidad, Norte | P2; no envíos reales ni despliegue; conservar vino documental |
| 0687 fases 1–2 | #790 0c67cfac0; #807 fc36b40c5 opción A; NumericInput y parser vigentes | No reintroducir regla anterior de separadores; no cambiar cálculos |
| 0687 fases 3–6 | Canónico spec §5 y matriz §6: formato compartido, módulos ERP, documentos/export, Portal/web/móvil | P1 inventario por consumidor, proteger CSV/XLSX tipados; pruebas con fixtures y autorización propia |
| 0688 fases 1–2 | #778 98dcc88f8, #789 e81e3a04d: reglas y estilos/EncabezadoPagina/tres vistas | Adoptar vigente; evidencia de handoff previa a merge es histórica |
| 0688 fases 3–7 | Paneles, botones, encabezados, rastro y tablas en spec §5 | P2 por grupos, no 55 pantallas de golpe; depende contrato compartido |
| 0688 fase 8 | Spec promete Ficha/Campo/Pila; git ls-files no encuentra primitivas compartidas con esos nombres; git log --all --grep=0688 solo evidencia fases 1–2 | P0 piloto de campos; ausencia por nombre no prueba ausencia funcional; revisar catálogo semántico antes de crear |
| 0688 fase 9 | Higiene de radios/espacios/tamaños | P2 por módulo, nunca barrido global |
| 0688 fase 10 | Solo botones/mensajes Portal; medidas esperan rediseño Portal | P2 mantener alcance aprobado |
| 0688 fases 11–18 | Extras aprobados descritos en §9/§11 | P2 una allowlist por extra, después piezas compartidas |

Producción: NV, sin recibo de SHA desplegado. Ninguna diferencia contra producción se afirma. Main local no equivale a web publicada. No fetch global, no merge ni publicación en esta entrega.

### Fuente Tracking y aceptación
ShipmentDataPanel.tsx: cliente/mark reciben defaultValue (o vacío), readOnly y disabled; guion es placeholder. Peso/CBM usan NumericInput con defaultValue dato o null; disabled={enContenedor}; name solo cuando editable. Modelo es placeholder. ShipmentPlanPanel.tsx: motivo placeholder Ej.; datetime-local con value vacío o fecha y disabled={!canEdit}, máscara nativa. NumericInput no impone placeholder predeterminado y añade unidad kg: no clasificar número mostrado como ejemplo sin dato/fixture.
No atribuir dato real ni estado actual a una captura no disponible. Caso DTD-0000 indicado por Director; no cambiar reglas de asignación. Ayuda fecha permanece verdadera al escribir. No convertir peso editable en lectura ni eliminar Corregir medidas. Edición debe conservar labels, ayuda asociada, unidades, validación, nombres de envío y permisos.

## VALIDACIÓN
PASÓ: guard, claim, lectura fuente, gh PR715, historia Git y estado de árbol histórico. Piloto abierto en Orca, snapshot con labels asociados y estados disabled/required. Capturas claro/oscuro producidas; fuentes corregidas tras primera inspección (no usar primera captura serif). Reflujo observado en captura estrecha, sin recorte de ayudas; evaluación informó innerWidth=375, scrollWidth=365. Foco dirigido a modelo PASÓ; falta recorrido completo Tab y lector. NO EJECUTADO: contraste numérico actual de cada par, zoom real 200 %, verify/build/tests producto (solo demo estática, sin cargas pesadas); no se declara AA completo. No se solicitó turno para cargas porque no hubo builds ni suite.
Capturas locales temporales: aefa3980-1b27-4161-8f6e-f0d0f30805bc (claro), e04b5e27-d0a8-41da-870a-8ee448efd82e (oscuro antes de añadir peso editable), 07ff1109-66f3-4d6c-b778-36c3145346a1 (estrecha oscura), c776ea52-474e-4ca1-8185-3610de0d1163 (foco). En C:/Users/AKXGEN~1/AppData/Local/Temp/orca-browser-screenshots/ con sufijo -screenshot.png; conservar solo ficticias. Capturas no subidas a Git.

## COMMITS
Pendiente: piloto en revisión visual, sin commit aún.
## PR / BRANCH
SoftAgentes/rebrand-sistema-continuo; sin PR ni push autorizado de esta entrega.
## PENDIENTES DE ESTA TAREA
Decisión visual de Sam (Director consulta ubicación del ejemplo); revisar equivalencia funcional en catálogo; completar medición AA/foco/zoom y capturas finales tras elección. Acordar SDD/allowlist exacta del piloto funcional con Director; no adivinar número nuevo. Tras elección implementar contrato compartido acotado, probar vacío/valor/lectura/disabled/ausencia, adoptar Tracking y después módulos por grupos; actualizar spec y handoff en cada cierre. Este corte no completa todo el rebrand.
## FUERA DE ALCANCE DETECTADO
Norte HANDOFF conserva v4.6 y advierte puntero runtime v5.0; no sobrescribir material publicado ni tratarlo como prueba de drift actual. Sin cambios de permisos, persistencia, cálculos, DB, producción o integraciones.
## HANDOFF AL DIRECTOR
Muestra en ruta indicada; decisión visual pendiente. Impacto documental: este handoff y demo, specs canónicas sin modificar para no declarar aprobación que falta. Bucle: elegir → verificar componente existente → allowlist/SDD → implementación compartida → fixture/AA/reflujo/foco → adopción por módulo → PR con evidencia → integración por Director, publicación separada.

## Continuación autorizada por Director · 2026-11-24
SDD asignada: **0688 fase 8**, FRM-01/CMP-01/A11Y-01; no crear otra SDD. Diseño pendiente de Sam; A recomendado. Autorizado commit local selectivo de piloto e inventario; sin push.

### Inspección semántica y reutilización
- `app/studio/_components/ui/EtiquetaEstable.tsx`: reserva ancho del texto de botones pending; no es etiqueta de campo ni lectura de datos. No reutilizar por coincidencia de nombre.
- `app/studio/_components/ui/FormularioAccion.tsx`: fieldset pendiente y prevención doble envío; no representa pares etiqueta/valor ni wrapper de campo. Conservar para su finalidad.
- `app/studio/_components/ui/NumericInput.tsx`: conservar entrada numérica, unidad, validez nativa y nombre de envío. Envolver cuando corresponda; no reemplazar con input de demo.
- `app/studio/_components/ui/DateField.tsx`, ficha `docs/governance/components/date-field.json` (proposed): captura fecha/mes; no reemplazar datetime-local de planificación por una API sin hora.
- `app/studio/(app)/tms/_components/TruckDrawer.tsx`: FieldText/FieldSelect/FieldError son base citada por spec 0688 §4; tienen IDs tms y error asociado, no lectura ni ayuda uniforme. FieldError usa 11 px; extraer sin trasladar ese tamaño. No importar desde TMS a Tracking.
- `app/studio/_components/wiring/ProfileModal.tsx`: Field local; no export compartido. Los pares dl/dt y lecturas ad hoc no constituyen API CMP.
- Búsqueda semántica enfocada en primitivas, Tracking y catálogo no encontró Ficha/Campo/Pila compartidos equivalentes. Spec 0688 §4 registra base vacía para Ficha/Pila y ayudantes TMS para Campo. Esto sustenta proponer las dos primeras piezas que Tracking necesita; **no implementar Pila por anticipación**.

### Propuesta de allowlist mínima funcional (pendiente de elección visual)
1. `app/studio/_components/ui/Ficha.tsx` — proposed; dl/dt/dd con dato seleccionable/copíable; ausencia explícita, sin inventar permisos.
2. `app/studio/_components/ui/Ficha.test.tsx` — lectura, ausencia y selección de texto, sin inputs editables accidentales.
3. `app/studio/_components/ui/Campo.tsx` — proposed; label/ayuda/error/required asociados, composición del control existente.
4. `app/studio/_components/ui/Campo.test.tsx` — asociaciones y estados; no duplicar parser numérico.
5. `app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx` — primer consumidor; preservar name/dirty/disabled={enContenedor}, unidades, permisos y vía Corregir medidas.
6. `app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel.tsx` — ejemplos y ayuda de máscara, sin cambiar conversión de fechas.
7. `app/studio/(app)/tracking/[id]/_components/ShipmentFormStates.test.tsx` — fixtures con/sin cliente y con/sin contenedor, valor/vacío/ejemplo y bloqueo.
8. `docs/governance/components/ficha.json` y `docs/governance/components/campo.json` — fichas proposed, sin promoción automática.
9. `docs/governance/generated/component-registry.json` — solo regeneración del registro.
10. `docs/specs/0688-rebrand-simetria-pantallas/spec.md` — allowlist/aceptación/estado fase 8, sin declarar done del conjunto.
11. `.agents/handoffs/task_c5fbd0187b3b.md` y `docs/design/rebrand-erp/piloto-formularios/index.html` — evidencia/decisión.
No tocar tokens.css/studio.css ni NumericInput para este primer piloto salvo necesidad demostrada y ampliación explícita del contrato; usar estilos con tokens dentro de las primitivas. No migrar TMS ni otros módulos en esta PR.

### Piloto actualizado
Selector común con/sin cliente actualiza antes, A y B en el mismo escenario: comparación equivalente en ambos temas. A conserva dato seleccionable con user-select:text; B readonly permite selección con teclado. Ayudas de 14 px y fuentes locales. El ejemplo queda fuera mientras Sam decide ubicación. El caso editable de peso se identifica como escenario alternativo fuera de contenedor, no como segundo peso del mismo embarque.

### Medición actual del piloto (continuación)
Colores extraídos de getComputedStyle en navegador; ratios calculados con luminancia sRGB WCAG. Texto claro #0F1E3D/blanco 16,49:1; ayuda #6B6B6B/blanco 5,33:1 y papel #FBFAF7 5,11:1; foco #1F4FA8/blanco 7,66:1. Texto oscuro #F2F0EC/#16264A 13,08:1; ayuda #A8B0C4/#16264A 6,86:1; foco #7FAAF0/#16264A 6,32:1. Cumplen los umbrales de estos pares; esto no certifica el flujo de producto ni todos los estados. Los inputs deshabilitados del antes reproducen el problema; información y ayuda de A permanecen legibles.
Capturas A/B actuales de ambos escenarios y temas revisadas visualmente y conservadas fuera de Git en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_c5fbd0187b3b/`: `dark-sin.png`, `dark-con.png`, `light-sin.png`, `light-con.png`. Todos los datos son ficticios. Capturas anteriores son cortes históricos; usar estas cuatro para elección visual. Muestra permite copiar texto de lectura por selección, sin botón ni API de portapapeles nueva.
Teclado: modelo → Tab → weight-edit observado; outline 3px solid rgb(127,170,240), sin recorte en captura. Recorrido extendido anotado en próximo recibo. Zoom nativo 200 % y lector de pantalla siguen NO EJECUTADOS.

### Comparación de ubicación del ejemplo · pedido del Director msg_d17ba847fbb3
Añadido selector accesible para Modelo: debajo (predeterminado recomendado), solo al foco y dentro con «Ej.». Independiente del escenario y de A/B de lectura. Cambiar ubicación solo modifica placeholder/presentación/aria-describedby: nunca value. En la opción de foco las instrucciones esenciales y la etiqueta permanecen visibles; el ejemplo aparece con focus-within y reserva espacio para evitar salto. En la opción dentro el ejemplo desaparece visualmente cuando hay texto, sin sustituir el dato.
Verificación en navegador de la matriz 2 temas × 3 opciones × vacío/escrito: 12 combinaciones conservaron value; foco ocultó/mostró solo el ejemplo; dentro tuvo placeholder Ej. y ayuda esencial asociada. Selector predeterminado below confirmado en snapshot. Prueba programática de selección del dd devolvió DTD-DEMO (dato de A copiable). Recorrido real con Tab desde selector: before-model, before-reason, seis segmentos de before-date, model, weight-edit, origin, reason y seis segmentos date; disabled omitidos. No hay trampa de teclado observada; lector de pantalla y zoom nativo 200 % no ejecutados. Reflujo a 320 px: scrollWidth 310, sin overflow horizontal medido. Esta medida no sustituye el zoom real.
Las capturas de cuatro combinaciones de cliente/tema corresponden al mismo contrato de lectura, anteriores a añadir el selector de ubicación; nueva captura móvil se registra en el siguiente recibo. No se modificó producto ni parser ni permisos.

### Cierre del corte local solicitado por Director
PASÓ móvil 375 px: las tres opciones recibieron foco real por Shift+Tab desde weight-edit; activeElement=model, scrollWidth=375, outline azul sólido de 3 px. Matriz vacío/escrito comprobada como se describe arriba. Captura `movil-selector.png` en carpeta local de evidencia.
Recibo externo del Director (msg_9093c737ef9c): sobre HTML SHA256 81acfe3a7e22fad6073776a42495a1a44edd345b2850446ccd831c3a2c2366ef, Chromium for Testing con perfil aislado/headless, zoom nativo getZoom=2, DPR=2, ancho/scrollWidth=387 CSS px y controles dentro del ancho. Verificó 2 temas × 3 posiciones, sin valor añadido por ejemplo y preservando texto al alternar; Tab de modelo a weight-edit. Evidencia: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_c5fbd0187b3b/zoom-nativo-director.json`. Es validación del Director con alcance al HTML y hash citado; no es observación propia ni certificación del producto. Lector de pantalla NO OBSERVADO.
Estado final de este corte: demo e inventario preparados para elección, SDD-0688 fase 8 asignada y allowlist propuesta; producto pendiente de decisión de Sam y aceptación de allowlist. No se declara completo todo el rebrand. Commit local selectivo de los dos archivos de este corte, sin PR/push. Las cuatro capturas con/sin cliente en claro/oscuro fueron renovadas con el selector; ninguna captura entra a Git.
`git diff --cached --check` detectó una línea vacía al final del HTML en el primer commit f272a459d; corregida en commit de cierre separado. Único cambio del HTML tras recibo de zoom: quitar línea vacía final, sin cambio visual ni funcional; el hash del recibo identifica el corte previo. No se volvió a ejecutar zoom para un cambio de EOF.
