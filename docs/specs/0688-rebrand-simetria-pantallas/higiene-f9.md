# F9: contrato progresivo y piloto de radios

Base de producto: `60d2a7a14925731f7df15b242b6d98fda4b8ceb1`. Primera entrega: `c4db5c22ec75e91963bced46493cbc84c5708c52`. Adopción parcial; revisión independiente y DOM pendientes después de Club.

## Gate permanente y alcance

Ejecuta `node --test scripts/tests/higiene-estilos.node.mjs` con dependencias instaladas. Esta ventana usa NODE_PATH al node_modules del checkout principal para TypeScript/PostCSS, sin copiar dependencias ni secretos.

El analizador recorre TSX/CSS versionados en app/studio. Excluye __tests__, fixtures y sufijos test/spec/stories TSX. AST TypeScript recorre atributos JSX style y resuelve objetos const locales por símbolo, aliases, propiedades, spreads y shadowing. Cuenta declaraciones por uso y contenedor, no objetos de datos sin vínculo a style. Recorre ramas condicionales directas de style y de valores. PostCSS recorre declaraciones y at-rules. Son candidatos estáticos, no infracciones automáticas.

Familias: border*Radius; padding/margin físicos y lógicos; gap/rowGap/columnGap; fontSize; width/height y min/max, inlineSize/blockSize y min/max. Acepta números, negativos y listas explícitas px/rem/em/%/vh/vw/vmin/vmax/ch/ex, cero, slash y decimales como .5rem y -.5em.

Excluye utilidades className, shorthand font, CSS-in-JS en strings, SVG, TS sin TSX, propiedades computadas, imports de estilos, bindings mutables, factorías/retornos de funciones y expresiones dinámicas. No atraviesa componentes que reciben style por props. Spreads const locales y condicionales directos sí entran; los ciclos terminan. No demuestra cumplimiento completo de VIS-01/VIS-02.

Clasificaciones: cero y porcentaje son excepciones mecánicas identificadas; dimensiones son geometría funcional **por revisar**, sin permiso automático para cambiarlas; otros radios/espacios/texto quedan pendientes. Los condicionales cero/porcentaje de MonthView siguen intactos y ahora se identifican por rama. No cambia tipografía ni medidas funcionales.

Firma por archivo + cadena de funciones/componentes + tags del contenedor JSX + propiedad/valor normalizado. CSS usa selectores/at-rules + propiedad/valor. No depende de líneas, comentarios, copy ni propiedades vecinas. Multiplicidad por contexto: una alta falla aunque haya una baja compensatoria; las bajas se permiten. Dos sitios con la misma firma/cantidad dentro del mismo contexto son indistinguibles. Callbacks anónimos se etiquetan dentro de su cadena; no se identifican instancias runtime. Renombrar componentes o cambiar la estructura JSX sí exige revisar el delta.

## Baseline y trazabilidad

Schema 2 guarda archivo, contexto legible, familia, propiedad, valor, clasificación, hash y multiplicidad con una firma por línea, reduciendo las aproximadamente 68 mil líneas anteriores a unas 7.650. No se actualiza automáticamente. Antes de regenerarlo se inventariaron las bajas en `scripts/qa/fixtures/higiene-migracion-firmas.json`: procedencia c4db5c22e y cantidades antes/después por archivo/propiedad/valor, con 54 grupos con bajas y 210 con altas. Son cambios de cobertura: datos excluidos, consumidores compartidos, ramas y decimales; no representan deuda solventada ni cambios adicionales de producto. El gate Node es manual en este slice, sin conexión a verify global.

## Piloto y recibo puntual

Siete sustituciones: AgendaView y CalendarClient (una de 10 cada uno), CalendarLegend y EventChip (una de 3 cada uno), MonthView (10 y 3), UpcomingHolidaysCard (10). No se encontraron estilos compartidos del módulo con equivalencias exactas adicionales. Producto preservado respecto a c4db5c22e.

`node scripts/qa/higiene-adopcion-recibo.mjs` compara íntegramente los seis archivos con la base histórica y confirma exactamente esas siete sustituciones. Requiere historia completa; queda fuera del gate permanente. El gate permanente verifica por AST usos/valores de tokens esperados y ausencia de reintroducción de 3/10, sin congelar copy ni exigir commits históricos; incluye una muestra con texto modificado.

CSS real: tokens.css define --r-xs=3px y --r-lg=10px. El control examina todas sus declaraciones en CSS Studio y ausencia de overrides en calendario. No hay redefiniciones de esos radios por temas/densidades. La equivalencia estática requiere confirmar cascada runtime por DOM.

Pendiente fuera del piloto: otros módulos y radios sin equivalente exacto; AgendaView conserva tres de 8, CalendarClient conserva 6/2, CalendarLegend conserva 8 y UpcomingHolidaysCard conserva 6/4. DayDrawer, FairsPanel y WeekView quedan intactos. Conservarlos no los declara aprobados.

## Validación y revisión pendiente

Ocho controles Node sin skips: inventario real; altas compensadas/cambio de valor/duplicado; exclusiones y objetos compartidos; usos focales del piloto con copy modificado; CSS real; tokenización parcial/color/copy sin altas falsas; movimiento A/B y multiplicidad; decimales CSS/comentarios y bindings con shadowing/aliases/spreads/ciclos. Mutantes solo en memoria. Recibo puntual íntegro por separado: 1/1 PASÓ. No se corrió segundo verify, build ni servidor.

DOM base/candidata PASÓ en el encargo task_c338c21f4b39, después del cierre físico de Club. Recibo durable: [calendario-radios-recibo.json](calendario-radios-recibo.json); evidencia completa en LOCALAPPDATA/DTD-rebrand-evidencia/0688-f9-visual-e33da082b, con índice SHA-256. Candidata e33da082be3ab119274c1d1a3609720085bc46dd contra base 60d2a7a14925731f7df15b242b6d98fda4b8ceb1.

24 estados: dos versiones × tres densidades × dos temas × Mes/Agenda, viewport 1280×1000 y DPR 1. Los siete sitios de código se expanden a 11 nodos en Mes y 9 en Agenda (incluidas seis muestras de leyenda). Se registraron 240 observaciones de nodos, 960 valores de esquina y cobertura de 84 combinaciones sitio/tema/densidad/versión. Las 12 parejas tienen DOM registrado idéntico y cero píxeles diferentes: mismas identidades estructurales/textos, cuatro radios, rectángulos, fuentes, colores, padding, bordes, overflow y scroll. El layout de 240 descendientes de Mes y 130 de Agenda también coincide. Se inspeccionaron capturas claras y oscuras; no se observó diferencia visible atribuible al cambio.

Dimensiones de muestra, ancho×alto CSS px; idénticas entre base/candidata y ambos temas:

| Sitio | Normal | Compacta | Súper compacta | Radio |
|---|---|---|---|---|
| AgendaView:1 | 896×228.172 | 896×228.172 | 896×228.172 | 10px |
| CalendarClient:1 (FilterCard) | 320×274.5 | 320×258.5 | 320×252.5 | 10px |
| CalendarLegend:1 (cada muestra) | 14×14 | 14×14 | 14×14 | 3px |
| EventChip:1 | 110.703×17 | 110.703×17 | 110.703×17 | 3px |
| MonthView:1 | 896×728.5 | 896×728.5 | 896×728.5 | 10px |
| MonthView:2 (feria) | 110.703×16.344 | 110.703×16.344 | 110.703×16.344 | 3px |
| UpcomingHolidaysCard:1 | 320×108.5 | 320×96.5 | 320×92.5 | 10px |

Reproducción: genera con `node scripts/qa/calendario-radios-fixture.mjs <salida>` (F9_NODE_MODULES puede apuntar a dependencias existentes); sirve salida en 127.0.0.1:4897; abre una pestaña Orca y ejecuta `scripts/qa/calendario-radios-medir.ps1 -Page <id> -Out <salida>`; compara con `node scripts/qa/calendario-radios-comparar.mjs <salida>`. No iniciar sin relevo del Director. El generador agrega solo marcadores data-f9-site; no cambia estilos/handlers del producto. Se usan tokens.css y studio.css reales, puente tipográfico de globals.css y archivos locales Nunito Sans/Sora/JetBrains Mono. Fecha fija y datos ficticios; next/link y next/navigation son dobles locales. Reparación ESM desde 14c: [recibo focal](calendario-radios-esm-recibo.json), 4/4 controles manuales de config/entrada real ESLint 9.39.5, generación equivalente, comparación de evidencia existente y negativos separados DOM/PNG en copias. No regenera inventarios/capturas ni amplía el gate gradual de F9; el gate completo de la futura composición se revisa aparte.

Una pasada diagnóstica inicial sin puente tipográfico mostró fuente de respaldo: se conserva en diagnostico-sin-fuentes-no-aceptacion y no se usa como aceptación. El recibo final exige fuentes cargadas y familia Studio. Consola final: seis mensajes informativos React y cero errores; red capturada completa: 24 entradas, todas locales. El servidor registró peticiones favicon 404 sin impacto en esta comparación.

### Banco automático y reproducción histórica opcional

La entrada `scripts/tests/calendario-radios-esm.node.mjs` sí es descubierta por `harness:test` y `verify`. Construye fixtures DOM/PNG temporales propios, ejecuta los CLI reales y cubre paridad, diferencias DOM/PNG, valores de radios y limpieza ante error. No usa perfil de Windows, variables F9, capturas almacenadas ni ancestros Git. Solo necesita las dependencias instaladas del repositorio. Los temporales se eliminan en finally y se comprueba su ausencia.

Para el generador, `node scripts/qa/calendario-radios-fixture.mjs <salida> --synthetic-base` crea una base hipotética desde las fuentes actuales, sin comandos Git, y declara esa procedencia. Sirve para probar el instrumental; no reemplaza ni vuelve a acreditar el recibo visual histórico.

El cotejo de migración ESM aceptado de task_c702259d2053/0f5f3a617 permanece como herramienta opt-in fuera del directorio descubierto: `node scripts/qa/calendario-radios-historico.mjs --evidencia <directorio explícito>`. Conserva los cuatro controles de config/entradas, oráculo CJS de 14c, paridad y negativos sobre la evidencia aceptada, con sus atribuciones y requisitos históricos. F9_ESLINT_ROOT/F9_NODE_MODULES permiten seleccionar dependencias para esa reproducción opcional; F9_ESM_RECEIPT escribe su recibo externo si se solicita. No hay fallback a rutas personales. Los recibos anteriores conservan sus originales y hashes; los nuevos recibos versionados del banco portable usan rutas relativas.

Validación de portabilidad: [recibo nuevo](calendario-qa-portable-recibo.json). La entrada descubierta real pasó 6/6 sin LOCALAPPDATA/F9 y 6/6 con LOCALAPPDATA vacío, sin skips, sin git en PATH de los CLI y sin temporales restantes. Lint focal ESLint 9.39.5: cero errores/warnings en los tres archivos QA. No se repitió el cotejo histórico ni la medición visual; los fixtures sintéticos prueban el instrumental y no sustituyen su aceptación previa.

Dictamen: **APROBADO focal para la equivalencia visual de los siete radios en esta matriz**. No acredita toda F9, otros anchos, zoom, accesibilidad completa ni flujos/backend/autenticación. El fixture monta CalendarClient real con sus consumidores y estilos, no toda la aplicación Next/layout autenticado ni todos los resets globales. No se alteró producto ni se ejecutó verify general. Pestaña propia 77bf8b1f-8498-4188-a212-de77a1569d5a cerrada con closed=true, servidor Python PID 36892 terminado y puerto 4897 sin listener; relevo físico a Nómina/TMS confirmado por mensaje msg_d1b3b4428493.
