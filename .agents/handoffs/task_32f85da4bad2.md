# Bitacora: reportes impresos en tinta

Task task_32f85da4bad2; Dispatch ctx_4d665503f1c6.
Owner/sesion: 49f19e1d-c63e-4cdc-b72c-bbdc3779cbc0.
Hijo Orca: bitacora-reportes-tinta-0686.
Rama: SoftAgentes/bitacora-reportes-tinta-0686.
Base exacta: 1054ac6dadd1b79111cc447863e835efa01b10ce. SDD-0686.

## OBJETIVO ORIGINAL
BD-076 regla 8 en acta/lista HTML de Bitacora: datos y titulos operativos en tinta,
filtro tinta/papel, identidad y linea de marca, textos, CSV, print y layout intactos.

## COMPLETADO
Preparacion: eyebrow/section h2 pasan a --ink; filter-note usa --bg-base sobre --ink.
Tokens locales existentes, sin cambiar geometria, clases, texto ni funciones.
.tone-wine no tiene consumidor real: badgeClass es privado y solo recibe
ESTADO_META y PRIORIDAD_META; 4 estados y 3 prioridades sin wine. Se conserva
esa regla CSS no usada y la union de tipos fuera del alcance, sin migracion masiva.
La linea doc-head existente es tinta; se conserva, igual que w-dtd vino/isologo.
Regla 8 leida en docs/design/studio/_norte/BRAND-DECISIONS.md, BD-076.

## VALIDACION
Preparadas comparacion pura de 5 HTML base/candidato y 2 CSV byte por byte,
regresiones de texto/escape/identidad/estados/print y mutantes vino/wordmark.
PASO: cesion F18/F5 msg_ee561d788182, sin reserva verify recibida; 7,758,144 KiB libres.
Vitest 46/46, un archivo, un worker serial, exit 0. ESLint max-warnings 0: exit 0.
Tipos focales (174 archivos): cero diagnosticos tras corregir prueba de bytes a
TextEncoder; primer intento Buffer global sin tipos Node y segundo import explicito
fallaron solo en la prueba nueva, logs conservados sin ocultar.
Docs/governance/components exit 0.
Comparacion base/candidato: cinco HTML con cuerpo identico y CSS solo cuatro
valores de color distintos en tres selectores; print identico. Dos CSV identicos
por bytes (185 y 94 bytes), hashes SHA256 iguales.
Sin navegador, impresion real, endpoint, reuniones reales, DB ni servicios.

## COMMITS
Commit final contiene CSS, suite y cierre documental; recibo externo identifica SHA exacto.

## PR / BRANCH
Solo local; sin push, merge o publicacion.

## PENDIENTES DE ESTA TAREA
Ninguno focal tras recibo final; verify general/integracion quedan en carril del Director.
Sin push, merge ni publicacion autorizados.

## FUERA DE ALCANCE DETECTADO
Pull --ff-only de dtd-cerebro rechazado por divergencia, sin alterar su historia.
BRAND.md de base resume reglas 1-6; fuente normativa de regla 8 esta en BD-076 del Norte.

## HANDOFF AL DIRECTOR
Allowlist: lib/studio/bitacora/reports.ts, reports.test.ts, spec 0686 y este handoff.
Clasificacion focal: cumplimiento por inspeccion de limites identidad/datos;
pendiente evidencia runtime. No aplica RLS/acciones/backend porque solo CSS del documento.
Cierre canonico general corresponde al integrador; reserva verify tiene precedencia.
Relevo al cierre: Calendario QA portable ctx_40ffe7fe0e0f, copiando Direccion.
Impacto documental: apendice propio SDD; sin regla nueva ni aprendizaje general para buzon.

## Evidencia reproducible ligada al SHA
LOCALAPPDATA/DTD-rebrand-evidencia/0686-bitacora-worker:
- comparar.cjs <sha>: carga funciones originales de base y candidato con VM local;
  comparacion.json guarda hashes, resultados y SHA; HTML/CSV base/candidato guardados.
- focal-final.cjs: runner serial que registra SHA, comandos, exits y logs en recibo-final.json.
- tests persistentes son portables: no dependen del git historico ni LOCALAPPDATA.
- 7 mutaciones de salida ejercitadas: cinco selectores texto a vino, filtro a vino,
  perdida del wordmark; baseline positiva exigida antes de cada mutacion.
- Se ejercitan las 12 combinaciones reales estado/prioridad; ninguna emite tone-wine.
  La CSS dormant y el tipo no son consumidores. No se cambian estados legitimos.

Limites: CSS/HTML generado y bytes, sin navegador, PDF renderizado ni impresion
fisica; geometria/print preservados por igualdad exacta de todo CSS salvo colores,
y DOM/textos fuera del style identicos. Sin endpoints ni reuniones reales.
Gobernanza focal: cumplimiento BD-076.8 y semantica tinta/identidad por evidencia;
no se declara matriz integral de accesibilidad ni adopcion global del modulo.
Claim se libera al cierre; sin procesos persistentes ni nuevas cargas tras relevo.
