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

DOM base/candidata NO EJECUTADO. Director reserva turno después de Club: fixtures sintéticos, mismos eventos/fechas/viewport, normal/compact/ultra × claro/oscuro. Capturar getComputedStyle de los siete nodos (cuatro esquinas), rectángulos y estilos heredados; exigir mismos radios 3/10, medidas/posición/scroll y estados de Agenda/Mes, leyenda y festivos. Adjuntar recibo DOM y capturas antes de aceptación visual. No usar cuentas ni servicios reales. El contrato CSS no sustituye esa evidencia ni /ui-check.
