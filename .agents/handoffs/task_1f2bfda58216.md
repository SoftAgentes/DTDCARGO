# Siete botones del chrome · SDD-0688

Owner `orca-148793cd-botones`, sesión `148793cd-7371-45f7-af4f-9bc095a5f584`.
Hijo Orca nuevo `rebrand-0688-botones-shell`, rama propia desde
`ab49993d8200c97b9eb706ae56526e9ca3ec7dfe`.

## Objetivo y allowlist previa

Declarar type de siete botones sin cambiar copy, handlers, navegación,
permisos o menús pendientes de Sam. Medir Contraer antes de editar su área;
mantener icono/densidad y mínimos BTN-01 32px escritorio/44px touch, con foco,
teclado, abierto/cerrado y ausencia de solape.

Allowlist exacta:

- `app/studio/(app)/_components/NotificationBell.tsx`
- `app/studio/(app)/_components/StudioSidebar.tsx`
- `app/studio/(app)/_components/StudioSidebar.module.css` (solo si la medida demuestra necesidad)
- `app/studio/(app)/_components/StudioTopbar.tsx`
- `app/studio/_components/wiring/GlobalSearchModal.tsx`
- `app/studio/(app)/_components/__tests__/chrome-botones-type.test.tsx`
- `scripts/chrome-botones-fixture.mjs`
- `scripts/fixtures/chrome-botones.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- Este handoff.

## Intención y ancestros a confirmar con render

| Sitio base | Acción | Ancestro de JSX | Tipo previsto |
| --- | --- | --- | --- |
| NotificationBell:200 | Alterna dropdown de notificaciones | div relativo, topbar | button |
| NotificationBell:264 | Marca todas las no leídas; handler existente | div del encabezado del dropdown | button |
| StudioSidebar:664 | Contrae sidebar desde encabezado | div de logo dentro de aside | button |
| StudioSidebar:841 | Alterna expandir/contraer desde pie | div del pie dentro de aside | button |
| StudioTopbar:155 | Abre búsqueda local | div de búsqueda dentro de header | button |
| GlobalSearchModal:537 | Cambia scope de búsqueda | chips dentro del diálogo, sin formulario | button |
| GlobalSearchModal:812 | Rellena consulta con término reciente | bloque de recientes dentro del diálogo | button |

Son acciones de estado/handlers, ningún submit. Se verificarán siete sitios
AST y controles reales/ancestros DOM; conteo estático no prueba conformidad.

## Coordinación

Focal espera composición ctx_ebc3373ebd5f después de QA0559 → diagnóstico →
Administración → Gastos móviles. Navegador lleva cola distinta: el turno propio
va inmediatamente después de los diez paneles de Administración
ctx_193c05867a54 (confirmado por Dirección msg_3a2353434d48 y Admin
msg_56f21749520a). Al cerrar se avisa a Dirección, sin sucesor reservado.
No se inicia focal o navegador por tiempo transcurrido. Guard y claim previos.
Sin verify global, servicios reales, push o cambios en otros worktrees.

## Gobernanza

BTN-01 v1.3 y A11Y-01: semántica nativa, objetivo y foco/teclado. Riesgo R1
para tipos explícitos, medida de cumplimiento pendiente para área pulsable.
No aplica cambio de permisos, negocio ni patrón de Datos/Plan. No se rediseña
el menú pendiente de Sam; evidencia heredada se separará de esta reparación.

## Preparación estática

AST TypeScript del SHA base: siete sitios sin type; candidato preparado: cero.
Recibo local `LOCALAPPDATA/DTD-rebrand-evidencia/task_1f2bfda58216/ast-antes-preparado.json`.
No se interpreta como prueba DOM ni de área. `node --check` del banco pasó.
Plugin governance-check 0.1.2 informa registro derivado desactualizado;
no se modifica el plugin ni se eleva ese derivado a regla. Se aplican BTN-01
y A11Y-01 normativas del repo; falta ejecutar sus gates locales vigentes.

Dependencias existentes vía junction propio a rebrand-qa-nomina-portal/node_modules,
directorio físico cotejado sin instalar. Lock SHA256 de ambas raíces coincide
FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D;
Vitest 5.1.0, React/DOM 19.3.1, TypeScript 6.0.3, jsdom 29.1.1.
Banco Vite sin .env y Sidebar real; adapta next/link/image/navigation y omite
solo BandejaBadge (auxiliar con conexiones) para evitar servicios. Estilos
globals/studio/tokens y fuentes locales reales, sin CSS que cambie dimensiones
de los objetivos antes de medir. Baseline usa blob exacto ab49993d8 del Sidebar.

## Estado del corte

Implementación y comprobaciones focales completadas; revisión e integración
local pendientes. No es cierre global de la SDD ni publicación.

## Focal nativo cerrado (antes de la medida de área)

Turno recibido tras Nómina/Footer msg_91073239891d; RAM medida 8.260.256 KiB.
Baseline de los cuatro TSX exactos ab49993d8 con pruebas nuevas: 3/3 casos
fallan por ausencia de type. Candidato de siete atributos: 3/3 pasan. Los
ancestros DOM confirman acciones sin formulario; prueba de Topbar monta
NotificationBell y GlobalSearchModal reales. Servicios de notificaciones,
realtime, acciones, router y wiring doblados; ningún servicio real.

Focal final serial con un worker: 92/92 en seis archivos, exit 0:
chrome-botones-type, StudioSidebar-cerrado-flotante, StudioSidebar-tooltip,
StudioSidebar-crm, StudioTopbar-menu-usuario, GlobalSearchModal.entrada.
Tipos focales exit 0, ESLint de cuatro componentes/prueba/banco exit 0.
Recibos baseline-types.log, candidate-types.log, focal.log, types.log y
lint.log en el directorio local de evidencia de esta tarea.

La tanda imprime aviso jsdom «Not implemented: navigation to another Document»
en controles de enlaces de suites existentes; exit nativo 0, sin errores no
manejados reportados. No se afirma navegación real a partir de jsdom. Los
handlers/enlaces de esos archivos no cambian; navegador del área aún pendiente.
No quedan procesos propios de Vitest/tsc; composición avisada msg_9fe944fa1fd3,
sin asignar orden posterior que corresponde a Dirección. La revisión React
conserva hooks, estado y sus dependencias; solo añade semántica nativa.

## Medición y ajuste mínimo del área

Antes de editar área se midió el blob exacto ab49993d8: encabezado 26×26,
pie abierto 219×30 (171×30 con sidebar de 200), pie cerrado 47×30. No bastaba
BTN-01 para ninguno de los dos objetivos de la misma acción.

CSS Module aplicado solo a ambos botones: mínimos 32px, 44px con pointer
coarse. Márgenes compensan el crecimiento dentro del espacio libre para
conservar posición del icono y espacio del nav. Iconos intactos: superior
13×13, pie 14×14; desplazamiento 0px en escritorio/pie y +0,5px vertical en
superior ultra-touch. El encabezado ultra tiene 43px interiores por el borde:
min-height 45 solo en touch aloja 44 efectivos sin recorte, sin cambiar tokens
globales de densidad. Foco interior 2px claro evita recortar el contorno.
No cambia un handler, etiqueta, href, grupo, permiso ni patrón de Datos/Plan.

## Navegador y límite de hasFocus

Turno recibido de Administración msg_f06e60c6c543; RAM al inicio registrada
por la herramienta. Banco local real con fuentes Nunito y Archivo Black
locales, sin .env. El primer arranque omitía useSearchParams en el adaptador
de navegación y no montó el componente: se corrigió el banco, sin atribuir
ese error al producto ni contar aquella pantalla vacía como evidencia.

Orca sirvió para rectángulos/teclado y screenshots, pero sus páginas devolvían
document.hasFocus=false: activeElement era el botón y :focus/:focus-visible
no se pintaban. También sucedió tras su opción headless. No se dedujo falta
de foco del producto a partir de ese estado. Se cerraron ambas páginas
propias y se usó un único Chromium ya instalado con Playwright para completar
foco real, sin instalar o descargar nada; mismas fuentes/CSS/componentes.
Todos los 15 registros finales tienen hasFocus=true y cero solicitudes externas.

El foco base sí existe en motor con documento activo: azul 2px, offset 3px.
El candidato lo presenta blanco 2px, offset −2px. Ambos fueron observados y
capturados; el cambio es para el borde del objetivo ampliado, no reparación
de un foco inexistente. El banco antiguo de Orca queda como diagnóstico de
entorno, no como veredicto de contraste visual.

## Matriz de 15 registros real base/candidato

Áreas son efectivas tras recorte por ancestros/viewport. Todos: cero solapes
efectivos con botones/enlaces/inputs. Se distingue rectángulo crudo de controles
recortados por scroll: «Sistema» bajo el pie produjo un falso solape geométrico
en la primera lectura de Orca, descartado al medir el recorte del nav real.

| # | Fuente / estado | Viewport | Área superior / pie |
| --- | --- | --- | --- |
| 1 | Base escritorio abierto | 1440×900 | 26×26 / 219×30 |
| 2 | Base foco superior | 1440×900 | 26×26 / 219×30; foco azul |
| 3 | Base Enter: cerrado | 1440×900 | — / 47×30 |
| 4 | Base espacio en pie: abierto | 1440×900 | 26×26 / 219×30 |
| 5 | Base ultra touch, ancho 200 | 390×844 | 26×26 / 171×30 |
| 6 | Base ultra touch cerrado | 390×844 | — / 47×30 |
| 7 | Candidato escritorio abierto | 1440×900 | 32×32 / 219×32 |
| 8 | Candidato foco superior | 1440×900 | 32×32 / 219×32; foco claro interior |
| 9 | Candidato Enter: cerrado | 1440×900 | — / 47×32 |
| 10 | Candidato espacio en pie: abierto | 1440×900 | 32×32 / 219×32 |
| 11 | Candidato ultra escritorio, ancho 200 | 1440×900 | 32×32 / 171×32 |
| 12 | Candidato compacto cerrado oscuro | 1440×900 | — / 47×32 |
| 13 | Candidato touch abierto | 390×844 | 44×44 / 219×44 |
| 14 | Candidato ultra touch, ancho 200 | 390×844 | 44×44 / 171×44 |
| 15 | Candidato ultra touch cerrado oscuro | 390×844 | — / 47×44 |

Seis configuraciones candidatas de reposo, estados de foco y dos activaciones
nativas por fuente; icono, densidad y contraste se inspeccionaron en PNG. No
se probó toda la aplicación ni navegación/acciones reales de notificaciones.

## Diferencias heredadas, fuera del ajuste solicitado

- Al activar el superior y desmontarse por colapso, activeElement vuelve a
  BODY tanto en base como candidato. El pie permanece enfocado al expandir
  con espacio. Se preservan handlers: el retorno de foco es una mejora
  preexistente separada, no introducida por type/área.
- A 200px el wordmark roza la zona del superior en ambos blobs; el icono
  conserva tamaño y posición. BrandMark no es otro objetivo interactivo y
  no hay solape con controles. No se altera su diseño, pendiente de Sam.
- El aviso jsdom de navegación ya indicado no prueba un fallo de enlace ni
  se presenta como navegación real verificada.

## Cierre estático posterior al navegador

Solo un tsc focal y ESLint finales tras importar CSS, ambos exit 0, sin warnings.
Pausa expresa de enlaces ctx_10b9929a6314 msg_9defb01e2a98; devolución física
msg_781d352a0ff9 preservando su relevo a ctx_4c95b267aad2. No se repitieron las
92 pruebas ni el navegador después de la instrucción de Dirección.
El tsc extiende config real con Next global.d.ts, incluye prueba y fixture,
sin casts ni supresión de errores. Gates documentales se registran en recibo.
Docs/governance/components vigentes del repo: PASARON, exit 0, al cierre;
la cápsula local del repo está vigente aunque el plugin externo 0.1.2 quedó
desactualizado. Diff --check también pasó, incluidos los archivos nuevos.

Navegador cerrado en finally y procesos propios terminados; cleanup.json
comprueba cero listeners restantes de todos los puertos usados. Cesión
efectiva a Comprobante ctx_f5176f983e52 msg_320432b0fb65, con Dirección copiada
msg_69975ac705fe; después corresponde muestra Tracking ctx_b90716b53eb5.

Evidencia local `LOCALAPPDATA/DTD-rebrand-evidencia/task_1f2bfda58216/`:
matrix-15.json, native-browser.json (15 registros completos), native-browser.cjs,
base/candidate-focus.png, base/candidate-touch.png, cleanup.json, AST,
baseline-types/candidate-types/focal.log, types-final/lint-final.log y recibo.json.
Banco reproducible del repo: scripts/chrome-botones-fixture.mjs [--base].

## Handoff al Director

Revisión independiente e integración local pendientes; sin push, verify global,
servicios reales o publicación. Los siete sitios y dos objetivos se reparan
en este corte; los detalles heredados de foco/wordmark se conservan explícitos.
