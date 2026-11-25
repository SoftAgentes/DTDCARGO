# SDD-0687 · cotizadores públicos · task_f6d48f1306fd

## OBJETIVO ORIGINAL
Localizar cifras de FCL, TarifasTabs y CalculadoraForm sin alterar precios,
cálculo, precisión contractual, destinos ni modo vacío; comprobar entradas humanas.
Base exacta `62787ff619a287f8609988749a48109651535087`.
Rama `SoftAgentes/cifras-0687-tarifas-local`, hija Orca creada con setup skip.
Ruta `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/cifras-0687-tarifas-local`.
Sesión `73c4b687-c704-45e9-83d8-f2253bb06cdb`; owner `worker-73c4b687-cifras`.
El worktree original rebrand-0686-fichas-web conserva su commit aprobado; no se editó.

## COMPLETADO
- Helper optativo `fmtNumeroPantalla` en `lib/shared/cifras.ts`: miles con punto,
  decimal con coma, precisión definida por consumidor; sin imports ERP/DB.
- FCL mantiene Math.round a dólares enteros; total = contenedores × flatRate
  intacto en `lib/calc/fcl.ts`. Tarifa por contenedor, resultado y texto local
  del enlace reflejan agrupación VE; destino, moneda USD y CTA conservados.
- TarifasTabs mantiene redondeo entero del precio por CBM; CalculadoraForm
  conserva reconciliación de centavos y solo muestra dos cuando existen.
- Subtextos de volumen, recargos, kilos, multiplicador y medidas se localizan;
  CBM reutiliza `formatCbm`, hasta cuatro decimales sin ceros de relleno.
- DecimalInput ya admite punto/coma en tarifa, CBM, peso y dimensiones. No se
  cambió parser ni teclado ni validación: contenedores FCL sigue entero >=1.
  La edición conserva el texto crudo (sin miles) y el separador tecleado.
- No se tocaron rutas, API, motor, tarifas, conversiones, precisión de cálculo,
  navegación de CTA, estado vacío, destinos o registro.

## TRAZA DE VISTAS
`app/fcl/page.tsx` y `app/fcl/embed/page.tsx` montan FclCalculator con rutas públicas.
`app/tarifas/page.tsx` y su embed montan TarifasTabs; este monta los dos
CalculadoraForm (DDP/consolidado). SSR de las cuatro páginas se prueba con
fuentes de rutas/precios ficticios; los consumidores reales no se sustituyen.
El navegador hidrata esos componentes sin Next servidor, usando React DOM real,
CSS compilado, recursos.css, wrapper rp-surface y fuentes Archivo locales.

## VALIDACIÓN
- PASÓ guard y claim, base/rama y árbol inicial limpios; sin instalación.
  Junction node_modules a dependencias preexistentes del checkout principal.
- PASÓ focal: cuatro archivos / 255 pruebas, y tras añadir SSR de las cuatro
  páginas volvió a pasar Cotizadores.cifras: seis pruebas (256 casos distintos
  sumando 81 motor +168 cifras +1 mínimo/batería +6 cotizadores).
- PASÓ ESLint focal de los cinco archivos TS/TSX de producto y prueba nueva.
- PASÓ sdd:check, docs:check y governance:check; numbering conserva excepciones
  históricas aplicadas y no introduce colisiones.
- PASÓ navegador antes/después a 375/1200: 14 registros por etapa;
  FCL cifra larga `$2.469.136 USD`, DDP `$3.117,25`, LCL `$1.451,25`.
  Sin errores de hidratación/consola, sin scroll horizontal de página.
  Punto y coma producen mismo texto en DDP/LCL y medidas; Tab y Space reales.
- PASÓ revisión visual móvil/escritorio y diff-check; sin cambios de estilo
  ni de énfasis/color. Solo texto numérico; no se afirma auditoría AA completa.
- NO EJECUTADO build/verify general ni navegación del servidor Next (por encargo).
- El enlace WhatsApp solo se lee localmente: nunca click ni envío. DDP conserva
  el mensaje histórico serializado con punto decimal; FCL reutiliza `usd` y
  localiza su importe también en ese texto. Destinos idénticos.

## EVIDENCIA REPRODUCIBLE
Desde el worktree propio: `node .agents/handoffs/0687-tarifas/observar.cjs`.
Antes: `node .agents/handoffs/0687-tarifas/antes.cjs` (captura los tres archivos
de base con `git show`, respalda en LOCALAPPDATA y los restaura en finally).
No ejecutar antes.cjs si hay otra sesión escribiendo estos archivos.
Salida: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0687-tarifas/{antes,despues}/`:
capturas FCL/DDP/LCL móvil/escritorio y resultados.json con texto y enlaces.
El arnés bloquea toda red salvo documento ficticio servido por Playwright;
fuentes/CSS/bundle son locales, no hay servidor, APIs ni filas de negocio.
SSR de páginas usa mocks solo en proveedores de datos y chrome exterior.

## COMMITS
Commit local de este corte; SHA exacto entregado al Director al cerrar.

## PR / BRANCH
Sin push, PR, merge, producción ni servicios. Rama indicada arriba.

## PENDIENTES DE ESTA TAREA
Director: revisión independiente y turno para cierre general del conjunto.
Hidratación de páginas completas bajo servidor Next no forma parte del arnés;
sí se probó SSR real de las cuatro rutas y componentes hidratados localmente.

## FUERA DE ALCANCE DETECTADO
`git pull --ff-only` de dtd-cerebro abortó por ramas divergentes; se preservó
su estado sin merge/rebase ni push. No se convierte ese estado en autorización.
Mensajes serializados DDP y otros cotizadores ajenos conservan sus contratos.

## HANDOFF AL DIRECTOR
Spec SDD-0687 ampliada con allowlist propia, sin alterar aprobaciones previas.
No se copian políticas ni datos de memoria compartida al repositorio público.
La corrección de fichas SDD-0686 permanece intacta en el worktree original.
