# F9: contrato progresivo y piloto de radios

Base: `60d2a7a14925731f7df15b242b6d98fda4b8ceb1`. Adopción parcial; revisión independiente y DOM pendientes.

Reproduce con `node --test scripts/tests/higiene-estilos.node.mjs`, con dependencias instaladas. En esta ventana Node usó NODE_PATH al node_modules del checkout principal, sin copiar dependencias ni secretos. El inventario anterior de LOCALAPPDATA sirve de referencia fechada, no de conteo de infracciones.

## Alcance comprobable

`scripts/qa/higiene-estilos.mjs` recorre TSX y CSS versionados en app/studio. Excluye __tests__, fixtures y sufijos test/spec/stories TSX. AST TypeScript cubre propiedades literales de objetos (incluidos estilos compartidos y JSX); PostCSS cubre declaraciones en todas las reglas y at-rules. Los objetos TS se incluyen conservadoramente aunque no se pueda demostrar su consumo como estilo: son candidatos, no infracciones automáticas.

Familias: border*Radius; padding/margin físicos y lógicos; gap/rowGap/columnGap; fontSize; width/height y min/max, inlineSize/blockSize y min/max. Acepta números, negativos y listas de longitudes explícitas px/rem/em/%/vh/vw/vmin/vmax/ch/ex, cero y slash. No cubre utilidades className, shorthand font, CSS-in-JS en strings, SVG, TS sin TSX, aliases de propiedades, expresiones calculadas, var/calc, spreads ni ramas condicionales. No pretende demostrar cumplimiento completo de VIS-01/VIS-02.

Clasificaciones: cero y porcentaje son excepciones mecánicas identificadas; dimensiones son geometría funcional **por revisar**, nunca permiso para migrarlas; radio/espacio/texto restantes son pendientes. No cambia tipografía ni dimensiones funcionales. El porcentaje y cero condicionales de MonthView quedan intactos y fuera del inventario literal directo.

El baseline contiene 7.596 firmas agrupadas tras la adopción. Firma por archivo + objeto AST sin comentarios/líneas + propiedad/valor; CSS usa cadena de selectores/at-rules + propiedad/valor. Mantiene multiplicidad. Cualquier alta falla, incluso con una baja compensatoria; las bajas se permiten. Mover líneas/comentarios no altera firma. Cambiar otro atributo del objeto exige revisión conservadora del baseline. Dos sitios indistinguibles dentro del mismo archivo/contexto se cuentan juntos: no detecta sustitución por otro sitio de firma idéntica y multiplicidad idéntica. No hay renovación automática del baseline: actualizarlo requiere revisión del diff por sitio. No está conectado al verify global en este slice; el comando Node es el gate reproducible.

## Piloto y CSS real

Siete sustituciones: AgendaView y CalendarClient (una de 10 cada uno), CalendarLegend y EventChip (una de 3 cada uno), MonthView (10 y 3), UpcomingHolidaysCard (10). Las seis fuentes son idénticas a base salvo esas siete sustituciones, comprobado con git show y comparación íntegra. No se encontraron variables compartidas del módulo con otras equivalencias exactas pendientes.

tokens.css define --r-xs=3px y --r-lg=10px. El control examina las declaraciones de esos tokens en todos los CSS Studio y ausencia de redefinición en calendario. No hay override de esos radios en temas ni densidades; las densidades sí cambian espacios/texto, que no se tocan. La equivalencia es estática y requiere DOM para confirmar cascada runtime.

Pendiente fuera del piloto: todos los demás módulos y radios sin equivalente exacto, incluidos 8/6/4/2 en estas fuentes. Conservarlos no los declara aprobados. AgendaView conserva tres de 8; CalendarClient conserva 6/2; CalendarLegend conserva 8; UpcomingHolidaysCard conserva 6/4. DayDrawer, FairsPanel y WeekView quedan intactos.

## Validación y revisión pendiente

Cinco controles Node PASÓ, sin skips: inventario real, mutantes en memoria (cambio de valor, duplicado y alta compensada), muestra CSS/objetos compartidos/exclusiones, comparación completa base/candidata y declaraciones CSS reales. Ningún mutante escribe producto. No se corrió segundo verify, build ni servidor.

La evidencia DOM base/candidata queda NO EJECUTADA en esta ventana estática. Director debe reservar navegador después de turnos ya asignados: fixtures sintéticos, mismos eventos/fechas/viewport, normal/compact/ultra × claro/oscuro, capturar getComputedStyle de los siete nodos (cuatro esquinas), rectángulos y estilos heredados, comparando base y candidata. No usar cuentas ni servicios reales. Exigir mismos radios 3/10, medidas/posición/scroll y estados de vistas Agenda/Mes, leyenda y festivos; adjuntar recibo DOM y capturas antes de aceptación visual. El contrato CSS no sustituye esa evidencia ni /ui-check.
