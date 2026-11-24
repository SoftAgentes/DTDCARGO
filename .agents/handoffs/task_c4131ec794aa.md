# task_c4131ec794aa · Clientes F3

Fecha: 2026-11-24. Owner/sesión: 3bd8a5e0-9f99-4b4c-adf9-12328daf8eb7.
Rama: SoftAgentes/rebrand-0688-paneles-clientes.
Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0688-paneles-clientes.
Base: 106b9c4ee7962d604f2cfdb203dd76bca7d083a9 (Academia, conservada).
SDD: 0688 F3; contratos de contenido y navegación 0669/0715 conservados.
Estado: lista para revisión local; integración y validación completa pendientes del Director.
Permisos: edición local y commits selectivos; sin push/PR, instalación, verify/build ni producción.
Ampliaciones coordinadas: pie optativo y CSS local; Escape del menú enfocado y marcador del split.

## OBJETIVO ORIGINAL
Migrar ClientDrawer 560, FusionPanel 640 y ClientDetailPanel 1100 al contrato de
tamaños/pie aprobado, probando primero la ficha real en 760 y preservando acceso
a información, pestañas, identidad, asesor, asignación y acciones.

## COMPLETADO
- Crear/Editar: tamano sm 520, DrawerFooter compuesto con SplitActionButton real
  al crear y submit HTML al editar. Eliminar separado; Cancelar precede al grupo
  principal. Se conserva memoria, tres acciones y destinos del split.
- Fusión: tamano md 640 y mismo DrawerFooter, con comparación apilada en móvil.
  No se alteraron lógica, validadores ni acciones de fusión/asignación.
- Ficha: tamano lg 760 y reflujo local; mismas cuatro pestañas y tarjetas reales.
  No se impone formulario ni pie al panel de consulta. La página canónica y
  ClientDetailContent no se editaron.
- Footer ordinario conserva dos hijos directos, medidas, labels, asociación HTML
  y pending. La composición optativa no exige formId/canSubmit/submitLabel falsos.
- Se retira autoFocus que robaba el activador; el shell administra el foco.
  El candado de creación se pinta antes de esperar la transición del split.
- Escape se cede solo al menú con data-escape-owner=split-action que tiene el
  foco y origina el evento dentro del diálogo superior. El siguiente Escape
  cierra el panel. Tab, pending y diálogos anidados conservan sus contratos.
  SplitActionButton recibe solo el atributo; su lógica y memoria no cambian.
  isTopmostDialog permanece intacto: no se copió la edición independiente de Academia.

## VALIDACIÓN
PASÓ:
- Runtime final: node scripts/clientes-paneles-fixture.mjs.
  Evidencia: %TEMP%/clientes-real-gLlqIg/report.json, 48 capturas, hashes de
  fuentes y tipografías. 33 registros: 24 aperturas (4 variantes x claro/oscuro
  x 1400/390/320), 24 selecciones de pestaña y escenarios adicionales de acciones.
  Anchos reales de escritorio 520/640/760; móvil 374.390625 y 307.1875.
  Cero overflow del panel/cuerpo, controles fuera de bounds o errores de página;
  pies visibles. Tablist móvil desplaza horizontalmente y Home devuelve Resumen.
- Tres salidas de Crear: cerrar y resaltar, abrir perfil, reset para siguiente;
  memoria y destinos comprobados. Enter, Escape del menú, pending y retorno al
  mismo activador. Cancelar y abrir/cancelar Eliminar comprobados por separado.
- Edición con Enter, pending, error visible y reintento exitoso; retorno de foco.
  El borrador tras error es un hallazgo previo separado abajo, no un criterio verde.
- Ficha: accesos de identidad/cédula y asesor a Configuración; empresa/RIF;
  modal real de asignación, edición anidada, Escape y vuelta al activador;
  Volver al listado usa el adaptador de router.back. Acciones de cabecera y
  saldo largo ficticio, conversaciones F1 y datos fiscales reales en composición.
- Inspección visual de Ficha dark 320 Configuración, Fusión light 320,
  Edición dark 320 y Ficha light 1400 en la evidencia final.
- Vitest final: 6 suites / 60 pruebas, maxWorkers=1, 39.10 s. Archivos:
  useDialogA11y.test.tsx, SplitActionButton.test.tsx, footer-composicion.test.tsx,
  tamano-academia.test.tsx, ClientDetailPanel.test.tsx y ClientDrawer.confirm-delete.test.tsx.
- Regresión de Escape: el caso con menú real FALLÓ con hook/split de la base
  (cerraba padre una vez en el primer Escape); pasó con el marcador y cesión focal.
- ESLint focal de todos los TSX/MJS modificados; governance:check (29 políticas),
  components:check (8 fuentes) y docs:check (697 specs).

FALLÓ, derivado heredado: validate-governance.mjs del plugin informa
policy-registry.json está desactualizado. No hay diff frente a 106b9c4ee en
`docs/governance/` ni `.agents/plugins/plugins/erp-studio-governance/`.
No se regeneró ni amplió el alcance para arreglar ese registro.

NO EJECUTADO: verify/build, instalación, typecheck global, CI, Next completo,
lector de pantalla manual ni recorrido combinado con el nuevo commit de Academia.
El turno pesado está reservado por coordinación; no se presentan como verdes.

Banco: ClientDetailContent y componentes reales; lecturas/permisos en memoria.
No sustituye pestañas, identidad o asesor. Ninguna escritura/consulta de PII real.
Las acciones son dobles bloqueados o promesas resueltas localmente: no acredita
backend, RLS, entrega de correo ni mutaciones reales. Routing de Next no lo prueba
este banco: conserva los contratos unitarios 0715 y evidencia previa de rutas.
Se revisaron TEMP/dtd-ficha-next-808-5623f146 y TEMP/sdd-0715-routing: simplificaban
contenido y no se usaron como prueba de ficha completa en 760.
SSR focal usa esbuild preinstalado e hidratación Vite (transporte SSR de Vite tuvo
timeouts). No compila Next. Dependencias preexistentes de Academia por junction;
las temporales guardan su propio bundle/servidor y se cierran al terminar.

Baseline visual: %TEMP%/clientes-real-BOZa6Z/report.json y capturas por variante,
con comparación experimental 1100/760 antes de editar producto. Muestra retorno
fallido en Crear/Editar y desbordamiento móvil del pie/GPS/comparación, corregidos.

## COMMITS
Entrega local selectiva: consultar git log de esta rama y recibo de cierre.
La evidencia runtime identifica HEAD base y hashes del código sin commit probado;
los commits no cambian esos archivos de producto después de esa corrida.

## PR / BRANCH
SoftAgentes/rebrand-0688-paneles-clientes, hija de Academia; ambas ramas e historia
se conservan. Sin push ni PR, merge o publicación.

## PENDIENTES DE ESTA TAREA
Revisión del Director; composición con el export independiente de isTopmostDialog
en Academia y recorrido combinado sobre ambos SHAs; verify/build/typecheck/CI
cuando corresponda el turno. No hay decisión abierta de ancho de esta ficha:
760 cabe con el reflujo acotado probado, sin retirar información o acciones.

## FUERA DE ALCANCE DETECTADO
1. Borrador de edición tras error: React reinicia los campos no controlados.
   Se reprodujo con ClientDrawer ORIGINAL de git 106b9c4ee, sin checkout ni edición
   de la base: node scripts/clientes-paneles-fixture.mjs --base-client --error-only.
   Evidencia: %TEMP%/clientes-real-0ZVU7C/report.json, baseClient=true y
   draftPreserved=false; hash del componente sobrepuesto de git precisado en reporte.
   La corrida final también lo registra y lo anuncia como fuera de alcance.
   No se alteró la mutación/formAction para absorber este defecto previo.
2. Registro desactualizado del plugin derivado, descrito arriba.

## HANDOFF AL DIRECTOR
Impacto documental: allowlist y baseline actualizados solo en SDD-0688 y este
handoff; 0669/0715 permanecen como fuentes de contenido/rutas. Gobernanza focal:
A11Y-01 v1.1 y BTN-01 v1.3: cumplimiento observado de nombres, foco, orden y
reflujo; no es auditoría WCAG completa. CMP-01 v1.1: reutilización de canónicos,
sin promoción. VIS-01 v1.1: estilos/tokens existentes, CSS limitado al grupo.
FRM-01 v1.1: no conformidad previa del borrador tras error, separada y reproducida.
Permisos, auditoría y mutaciones: no aplica a este diff; no se acreditan con fixtures.
UI-CHECK: OK con hallazgos previos separados; tres controles del pie accesibles a
320, sin colores/tipografías de producto nuevos ni cambio global de geometría.
La nota útil para otros agentes queda en buzon de cerebro sin publicar por el
alcance sin push de este encargo. No hay servidor de pruebas vivo al cierre.
