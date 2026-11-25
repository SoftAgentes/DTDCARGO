# Corrección QA del recibo de correos · SDD-0686

## OBJETIVO ORIGINAL

Regenerar el recibo corrupto en UTF-8, conservar el original, vincular evidencia
a SHA/blobs/muestras y distinguir auditoría histórica de control semántico.
Confirmar con mutantes sobre un productor real que se detectan vino y ausencia
de ancla. Sin cambios de producto, envío, red, seed ni servicios.

Owner/sesión: `6cd4450f-ed35-4268-924e-67b2b846f4c4`.
Task: `task_b3cd856b2e32`; Dispatch: `ctx_dfeb6ef61256`.
Hijo Orca: `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/correo-qa-utf8-0686`.
Rama: `SoftAgentes/correo-qa-utf8-0686`.
Base de este hijo y producto preservado: `9bc9cf9e62ff71e0b943dc672bfc6c29ab395760`.
Allowlist exacta de escritura versionada: `scripts/check-correo-bd076.cjs` y este handoff.

## COMPLETADO

El recibo se escribe con `fs.writeFileSync(..., 'utf8')` y se relee para verificar
el roundtrip. El script rechaza usar `recibo-despues.json` como destino, conserva
ese original y registra su SHA-256 sin reinterpretar sus bytes.

Los recibos incluyen SHA del producto y HEAD del runner, SHA-256 del script,
blob base, blob del producto, blob calculado del worktree y SHA-256 por fuente.
Cada uno de los 37 casos tiene ID, fuente y hashes/rutas de HTML antes/después
escritos directamente en UTF-8. Los nombres de muestra son estables por índice.
Los dos modos comparten muestras porque se ejecutan sobre las mismas fuentes;
sus hashes permiten comprobar su identidad. Sin navegación ni recursos externos.

Modo predeterminado: **semántica y colores** del HTML generado con datos
ficticios y dependencias sustituidas. Coteja texto, número/destino de anclas y
azul de acción, más contraste y los dos dobles de transporte originales.
No es una garantía de toda la lógica de servicios. Semillas no ejecutadas ni
renderizadas: este modo no comprueba su fuente.

`--exact` agrega **auditoría histórica exacta de fuente** contra `60d2a7a14` y
las sustituciones autorizadas para el corte de `9bc9cf9e6`. Conserva el chequeo
de los 20 archivos completos, semillas incluidas, y rechaza intencionalmente
todo cambio adicional, comentarios incluidos. Es evidencia histórica, no gate
general para futuros cambios legítimos. El modo semántico corre sin este gate.

Mutantes aplicados en memoria a la fuente real
`lib/studio/portal/magic-link-email.ts`, con restauración en `finally`:

- Cambiar el fondo azul del botón a vino: rechazado por color de acción.
- Quitar el ancla conservando su texto: rechazado por cantidad/destino.
- Agregar un comentario: pasa semántica y se rechaza en auditoría exacta.

No se escribió ningún mutante sobre archivos de producto. Se verifica que cada
mutante cambie la fuente y se registran sus hashes original/mutado.

## VALIDACIÓN

PASÓ: modo semántico independiente y modo exacto; 37 renders, 2 transportes,
2 mutantes reales detectados, comentario legítimo y contraste 7,337/7,658:1.
UTF-8: veredicto `PASÓ`, textos acentuados y muestras sin mojibake en el corpus
ficticio; no se usó PowerShell para decodificar o reserializar el recibo nuevo.
Se conserva `revision-director.json` y el recibo original.

Reproducción en PowerShell desde el hijo (sin copiar dependencias):

```powershell
$env:CORREO_TEST_DEPS='C:/Users/AKX generator/Desktop/Developer/DTDCARGO'
$env:CORREO_RECEIPT="$env:LOCALAPPDATA/DTD-rebrand-evidencia/0686-correo-render-60d2/recibo-utf8-semantica.json"
node scripts/check-correo-bd076.cjs
$env:CORREO_RECEIPT="$env:LOCALAPPDATA/DTD-rebrand-evidencia/0686-correo-render-60d2/recibo-utf8-exacto.json"
node scripts/check-correo-bd076.cjs --exact
```

Las muestras quedan en `muestras-utf8/` junto a los recibos.
`verify` de producto NO APLICA a este corte exclusivo de QA/documentación;
se conserva el pendiente previo de verify sobre la composición del integrador.

## COMMITS

Consultar HEAD de esta rama; el recibo final registra ese SHA de runner.

## PR / BRANCH

Rama local preparada, sin push, PR, merge ni despliegue.

## PENDIENTES DE ESTA TAREA

Revisión del cierre por el coordinador sobre SHA y recibos regenerados.

## FUERA DE ALCANCE DETECTADO

No se validaron Gmail/Outlook, entrega SMTP ni plantillas persistidas. No se
leyeron datos reales, no se ejecutaron semillas ni se modificó Chatwoot.

## HANDOFF AL DIRECTOR

Usar los recibos UTF-8 nuevos para revisar el corte, conservando el original
como evidencia del fallo de codificación. La serialización previa con
PowerShell es una causa plausible del mojibake, no una comprobación del cliente
de correo. Impacto documental limitado a este handoff y la ayuda del script.
El pull ff-only del cerebro compartido sigue rechazado por divergencia previa;
no se alteró su historia ni trabajo concurrente.
