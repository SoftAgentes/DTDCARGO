# Continuidad del runner SDD-0576

Fecha: 2026-12-09. Owner y sesión escritora: Worker local de continuidad (claim local, sin identificadores privados en Git).
Raíz: worktree continuidad-runner-1209; rama SoftAgentes/continuidad-runner-1209.
Base: 9efc6883d8876d1697ce9560da89b8936e5c8189.
SDD: docs/specs/0576-fechas-caracas/spec.md; no se declara done global.
Objetivo: evidencia externa propia y recursos acreditados antes de uso y cierre.
Alcance: runner actual, test sintético de ciclo de vida y este handoff.
Permisos: implementación y commit local; sin PR, merge, deploy ni transportes reales.
Dependencias: ninguna operativa; revisión independiente del Director antes de publicar.
Aceptación: dobles aislados, preservación del contrato SQL/HTTP y CLI y del error original.
Estado: lista para revisión independiente; publicación no autorizada.

## OBJETIVO ORIGINAL

Conciliar los criterios históricos con main actual sin copiar el parche antiguo ni operar recursos reales.

## COMPLETADO

El main asignado no tenía guard canónico, import seguro ni ownership por ID.
Se leyó exclusivamente el handoff histórico autorizado del otro CORE, sin tocar su claim o índice.
La implementación nueva valida componentes y canonicalización (incluidos alias y errores), exige directorio
externo nuevo con padre existente y archivos create-only. Importar el módulo no abre listeners ni transportes.
Creación separada de arranque; metadata exige ID completo, nombre, tarea, nonce de corrida y de operación.
La creación incierta se reconcilia una vez; sin prueba queda UNKNOWN y no se borra.
Los usos Docker y cada RPC verifican ownership; Docker opera por ID. Cleanup inverso revalida y exige
ausencia específica; sus fallos no reemplazan receipt.error original.

Conciliación vigente: migración y fixture siguen siendo 0534_annual_billing_caracas; el marcador SQL
vigente acepta número variable de aserciones, y freeze usa pg_catalog.transaction_timestamp().
Se conservan esos símbolos actuales, las tres firmas RPC, fórmulas, JWT/ACL, límites, imágenes y loopback.
No se reutiliza el conteo histórico 28/28 ni se repite aquella corrida.

## VALIDACIÓN

- PASÓ: node --check scripts/tests/annual-billing-caracas-postgrest.mjs.
- PASÓ: node --test scripts/tests/annual-billing-caracas-postgrest-lifecycle.node.mjs (36 casos vigentes; dobles FS/transporte).
- PASÓ: git diff --check y guard de worktree. Ownership comprobado leyendo el claim propio antes del commit.
- NO EJECUTADO: verify/build/producto, Docker, SQL, HTTP, browser y CI por alcance de harness sin servicios.
- Los dobles no acreditan comportamiento de daemon, filesystem real o aceptación financiera.

## COMMITS

Commit que contiene este documento: runner nuevo, suite sintética y handoff, sin cambios de migraciones.

## PR / BRANCH

SoftAgentes/continuidad-runner-1209 desde la base indicada; commit solo local, sin PR.

## PENDIENTES DE ESTA TAREA

Revisión independiente del Director sobre el delta nuevo antes de autorizar publicación de PR.

## FUERA DE ALCANCE DETECTADO

El cerebro compartido no pudo actualizarse: pull --ff-only devolvió Cannot fast-forward to multiple branches.
No se reparó su configuración ni historia. Los transportes reales requieren encargo separado.
Persisten carreras entre inspect y uso frente a cambios externos; no se afirma aislamiento adversarial del daemon.

## HANDOFF AL DIRECTOR

Revisar las tres rutas de este commit y los cambios de semántica de evidencia (directorio nuevo, padre existente)
y creación/arranque separados. No hay cambios de SQL ni producto ni nueva regla normativa.
Impacto documental contenido aquí; spec global conserva su estado. Ownership se libera al cerrar escritura.
Sin merge, deploy, reactivación de automatización ni material privado incorporado.

## Corrección de revisión: diagnóstico Docker CLI

La revisión independiente reprodujo un falso fallo de cleanup de redes: la suite inicial
modelaba incorrectamente tanto su diagnóstico como su ubicación de labels.
Esta corrección se limita a traducir respuestas del CLI y sus dobles:

- Redes: metadata en Labels raíz y diagnóstico completo
  `Error response from daemon: network <ID completo> not found`.
- Contenedores: metadata en Config.Labels y diagnóstico completo
  `Error: No such object: <ID completo>`.
- Ausencia solo con código 1, sin señal y diagnóstico exacto del ID acreditado;
  se admite únicamente un salto de línea final LF o CRLF.

PASÓ: suite focal nueva, 36/36 (14 anteriores y 22 regresiones); node --check y
git diff --check. Los negativos cubren desconexión, texto adicional antes/después,
ID distinto o extendido, código cero/nulo/inesperado, señal y recurso presente,
para ambas clases. No se ejecutó Docker real, SQL, HTTP, producto ni CI.
Commit selectivo que contiene esta corrección; se reclamó ownership de nuevo antes
de escribir y se libera al cerrar. Revisión y publicación de PR siguen pendientes.

## Validación de descubrimiento del harness

Suite vigente: `scripts/tests/annual-billing-caracas-postgrest-lifecycle.node.mjs`;
import relativo ajustado a `./annual-billing-caracas-postgrest.mjs`.
PASÓ: `node --test scripts/tests/annual-billing-caracas-postgrest-lifecycle.node.mjs`,
36/36 casos conservados. PASÓ: `discoverHarnessTests()` de `scripts/tests/run-harness.mjs`
encuentra la ruta exactamente una vez, sin ejecutar las demás suites.
PASÓ: selección estática con `configDefaults.include` y picomatch del Vitest 5.1.0
instalado: el patrón `**/*.{test,spec}.?(c|m)[jt]s?(x)` selecciona la ruta anterior
y excluye la nueva; `vitest.config.ts` no sobrescribe include.
NO EJECUTADO: suite completa de Vitest, harness completo y servicios reales.
Runner, configuración y CI global sin cambios; commit solo local para que el Director
lo publique después de que main incorpore #888.
