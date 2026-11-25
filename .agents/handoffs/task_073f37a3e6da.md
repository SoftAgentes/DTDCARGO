# SDD-0688: encabezados CRM y China

## OBJETIVO ORIGINAL

Migrar CrmCabecera y EncabezadoCn a EncabezadoPagina conservando nodos, copy,
acciones, pestañas, hrefs y callbacks. Preparación/tipos primero; navegador solo
tras relevo expreso de Tracking → Ficha → Dashboard/CRM → encabezados.

Base: `c9067214c86c2d197e80d1593fd4faeae834182e`.
Worktree nuevo: `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0688-crm-cn`.
Rama: `SoftAgentes/rebrand-0688-crm-cn`.
Sesión/owner: `f2215677-f789-4e97-b3ee-97c6070fb792`.
Task `task_073f37a3e6da`, dispatch `ctx_2ca9256678f8`.
El worktree histórico de Clientes/Embarques se conserva sin cambios.

## COMPLETADO

Allowlist previa en la sección Fase 5 de SDD-0688. Solo dos componentes de
producto: CrmCabecera delega bajada/extra a subtitulo/acciones, y EncabezadoCn
conserva el fragmento completo del título con 中国, su fuente inline Noto Sans SC
y color ink-soft. HeaderActions/LangToggle y CrmPestanas mantienen su implementación.

No hace falta extender API: los tres slots ya aceptan ReactNode. No se editan
EncabezadoPagina, su CSS, permisos, callbacks, consumidores ni fichas.
CMP-01: reutilización proposed asignada, sin promoción.

Contexto real comprobado: KommoClient renderiza CrmCabecera con su bajada literal
y un extra condicional de estado/sync; Bandeja no la consume desde SDD-0680:
su cabecera compacta es independiente. Se incluye BandejaClient real como control,
sin cambiar ese título ni reintroducir la cabecera grande. EncabezadoCn lo llama
la página CN tanto con conAcciones=false en En camino como con el default true.

Fixture íntegro en `scripts/fixtures/crm-cn-encabezados.tsx`: KommoClient real
con slots sintéticos y props verificadas por satisfies ComponentProps; estados
con/sin overview y con/sin acceso a Bandeja; BandejaClient real sin configurar
(sin URL/SSO); CrmCabecera aislada con énfasis y callback sintéticos; CN con sus
HeaderActions, LangToggle, LocaleProvider y traducciones reales en es-VE/zh-CN.

Runner separado reutiliza el método esbuild/HTTP local del banco anterior. Mockea
Next/navigation y paneles no abiertos, bloquea server actions y pedidos de SSO;
no sustituye los consumidores, encabezados, tabs ni selector de idioma. Durante
navegador solo permite tráfico al servidor local. --base toma los dos encabezados
de c9067214c; --prepare compila sin iniciar servidor ni navegador.

## VALIDACIÓN

PASÓ `node scripts/crm-cn-encabezados-tipos.mjs`: TypeScript 5.9.3,
**0 diagnósticos**, 828 fuentes transitivas, opciones reales de tsconfig y
declaraciones Next instaladas (next-env ausente en el hijo), sin stubs de tipos.
Recibo: `C:/Users/AKX generator/AppData/Local/Temp/crm-cn-tipos-NdBYmm/report.json`.
Fixture SHA256: `4c1a410c03319cf720e6ddbf458f67c0205e703cf705255d3ac779e77716af4d`.

PASÓ `node scripts/crm-cn-encabezados-fixture.mjs --prepare`: bundle focal completo,
sin servicios ni navegador; recibo
`C:/Users/AKX generator/AppData/Local/Temp/crm-cn-real-M7xfrl/prepare.json`.
Una primera preparación detectó texto Unicode dañado al generar un regex del
runner; se corrigió a UTF-8 antes de compilar. El producto conserva su texto original.

NO EJECUTADO todavía: navegador, matriz visual, interacción y regresiones runtime.
Se preparan 9 escenarios × 3 anchos × 2 temas × 3 densidades; --focal recorre los
9 escenarios solo a 320/claro/compacta para depurar antes de la matriz completa.
Se medirá innerWidth separado de headingWidth, PNG por nombre/hash, h1 único,
tamaño, sufijo chino, acciones/idioma, extra y rutas de pestañas.
No se declara aceptación visual por compilar el bundle.

## COMMITS

Preparación local; SHA se comunica al coordinador al confirmar el commit.

## PR / BRANCH

Rama local citada, sin push, PR, integración ni publicación.

## PENDIENTES DE ESTA TAREA

Recibir relevo expreso de navegador, completar baseline/matriz posterior,
teclado y revisión visual, corregir solo fallos propios, registrar recibos y SHA.
Verify general no autorizado en este turno.

## FUERA DE ALCANCE DETECTADO

Comentario histórico de CrmPestanas dice que ambas rutas comparten cabecera;
el consumidor Bandeja actual demuestra la excepción compacta SDD-0680.
No se altera comportamiento de Bandeja por ese comentario desactualizado.
dtd-cerebro pull --ff-only rechazó divergencia; se conserva trabajo ajeno.

## HANDOFF AL DIRECTOR

Preparación/tipos lista, aceptación runtime pendiente del turno. Archivos libres
confirmados por coordinador: paneles Dashboard/CRM pertenecen a otro Worker.
Impacto documental: allowlist y este handoff; sin políticas nuevas, cambios de
catálogo ni cierre global de SDD-0688. No hay datos reales ni accesos a servicios.

## Adelanto focal autorizado (2026-11-25)

Preparación commit `aa5d838835a0fb662efa33cd38f5b7e068ccdf1f`.
Coordinador confirmó Bandeja como control intacto y autorizó el focal ligero;
la matriz intensiva sigue esperando liberación expresa de Dashboard/CRM.

PASÓ `--focal`: nueve escenarios a 320/claro/compacta, recibo
`C:/Users/AKX generator/AppData/Local/Temp/crm-cn-real-ibr1sr/report.json`.
PASÓ `--focal --base`: los mismos escenarios tomando los dos encabezados de
c9067214c, recibo `C:/Users/AKX generator/AppData/Local/Temp/crm-cn-real-4Kjvkp/report.json`.
Un primer focal previo a ampliar métricas también pasó (crm-cn-real-jS1RCe).

Comparación de los nueve registros: title/subtitle/controls/keyboard idénticos;
en los cuatro casos CN también font/color/platformFonts idénticos entre base y
cambio. CRM/CN pasan de 30 a 26 px en compacta; Bandeja mantiene 15 px y título
CRM sin punto. Extra real Conectado/Último sync, bajada con strong y callback
sintéticos, tabs con/sin permiso de Bandeja y rutas cruzadas: PASÓ.

Tipografía del sufijo: CDP CSS.getPlatformFontsForNode confirma Noto Sans SC,
dos glifos; color computado igual al probe --ink-soft (rgb(107,107,107) en claro).
NotoSansSC-VF.ttf ya está instalado en Windows; no se descargaron fuentes.
Selector de idioma real en es-VE/zh-CN con conAcciones true/false: tres botones
de idioma, más creación solo cuando corresponde; Tab alcanza todos, cambiar a
CN conserva fixture=preservado y crear conserva params y añade view=create.
No se sustituye callback ni helper real de HeaderActions/LangToggle.

Límite de estos recibos preliminares: su mapa hashes guardaba los archivos del
checkout también en modo base, aunque el bundle sí cargaba git show c9067214c.
El runner ya se corrigió para guardar el hash del contenido efectivo de git show
en las dos rutas sustituidas; la matriz final usará esa procedencia corregida.
No se alteraron ni borraron los reportes anteriores.

PASÓ regresión focal en serie: 3 suites existentes, 79 pruebas, 25.16 s:
EncabezadoPagina.test.tsx, crm/__tests__/kommo-oculto.test.tsx y
bandeja/__tests__/BandejaClient.test.tsx, con maxWorkers=1/no-file-parallelism.
No reemplaza los tipos reales ya aprobados ni verify general.

Pendiente: matrices completas base/después en turno, tema oscuro, escritorio,
390 y demás densidades, revisión visual y cierre con recibos finales.

## Cierre tras relevo expreso: matrices completas

El coordinador confirmó navegador/servidor Dashboard/CRM cerrados con exit 0 y
otorgó el relevo. Se ejecutaron en serie, nunca simultáneas:

```powershell
node scripts/crm-cn-encabezados-fixture.mjs --remaining --base
node scripts/crm-cn-encabezados-fixture.mjs --remaining
```

Ambas PASARON con exit 0; Chromium y servidor HTTP se cierran en finally y los
procesos terminaron. No queda servidor/navegador de este Worker reteniendo el turno.
No se inició build ni verify global. El Director puede liberar el build conjunto.

--remaining omite 320/claro/compacta ya acreditado por los nueve focales y agrega
zoom CSS separado: 153 casos normales pendientes + 18 ampliados = 171 casos nuevos
por versión. Con los nueve focales conservados, cada versión acredita 180 casos:
162 de la matriz original y 18 ensayos CSS zoom 2. No se repitió la matriz focal.

| Evidencia | Ruta dentro de C:/Users/AKX generator/AppData/Local/Temp/ |
|---|---|
| Matriz base, 171 casos nuevos | `crm-cn-real-iEeZ5l/report.json` |
| Matriz posterior, 171 casos nuevos | `crm-cn-real-9Lm3jf/report.json` |
| Comparación reproducible, 171 pares | `crm-cn-real-mtla0m/comparison.json` |
| Comparación de nueve focales previos | `crm-cn-real-II585L/comparison.json` |

Las comparaciones guardan ruta y SHA256 de sus dos reportes de procedencia,
diferencias y excedentes fullPage. Reproducción sin navegador:

```powershell
node scripts/crm-cn-encabezados-fixture.mjs --compare "$env:TEMP/crm-cn-real-iEeZ5l" "$env:TEMP/crm-cn-real-9Lm3jf"
node scripts/crm-cn-encabezados-fixture.mjs --compare "$env:TEMP/crm-cn-real-4Kjvkp" "$env:TEMP/crm-cn-real-ibr1sr"
```

Resultado: **0 diferencias** en escenario, título, subtítulo, controles y hrefs,
teclado, fuente/color/glifos chinos entre cada par. Sin recorte interno del título
ni del subtítulo en los 180 posteriores. Los PNG posteriores se verificaron por
SHA256. Cada registro conserva nombre de captura, dimensiones PNG, viewport
solicitado, innerWidth real, DPR, viewport visual y medidas del h1 separadas.
En modo base el mapa hashes ahora corresponde al contenido efectivo de git show.

| Encabezado | Normal | Compacta | Súper compacta |
|---|---|---|---|
| CRM/CN base | 30 px | 30 px | 30 px |
| CRM/CN posterior | 30 px | 26 px | 24 px |
| Bandeja base y posterior, control intacto | 15 px | 15 px | 15 px |

CRM: bajada literal y slot extra real de estado/sync conservados, extra ausente
con overview=null, énfasis/callback sintéticos conservados. Pestañas del consumidor
real conservan sus rutas y el gate bandeja=false elimina solo esa pestaña.
El cuerpo completo de CrmPestanas, ambos consumidores reales, HeaderActions y
LangToggle se compararon contra c9067214c: idénticos. Sin edición de permisos.

CN: conAcciones=true conserva selector + creación; false conserva solo selector.
Las cuatro combinaciones de locale/acciones mantienen callbacks reales, parámetros
de URL, sufijo 中国 y estilo. CDP confirma Noto Sans SC para dos glifos en cada caso,
incluidos ambos temas y ampliación. Color igual al probe ink-soft (claro
rgb(107,107,107); el recibo conserva el valor oscuro efectivo, sin asumirlo).
Teclado Tab alcanza los tres botones del selector y creación cuando corresponde.

### Técnica de zoom y límites exactos

Los 18 ensayos ampliados usan **CSS `document.body.style.zoom = 2`**, a 1280×900,
densidad compacta y ambos temas. No se presentan como zoom nativo del navegador.
innerWidth y visualViewport.width permanecen 1280, visualViewport.scale=1 y DPR=1;
bodyLayoutWidth baja a 640. Los tamaños CSS computados siguen en 26 px posteriores
(30 base), mientras las cajas renderizadas se amplían por dos; no se usa DPR=2
como sustituto de zoom. El zoom nativo del navegador NO fue ejecutado.

Revisión visual directa posterior: CN zh-CN a 1280/oscuro/ultra sin acciones,
CN zh-CN a 320/oscuro/ultra con acciones, CRM con extra a 390/oscuro/Normal y
CN zh-CN con acciones a 1280/oscuro/compacta CSS zoom 2. Textos completos,
acciones bajan de línea, selector legible y foco visible en sus capturas.

UI-CHECK inline: OK para el alcance; reutiliza slots/tokens existentes y fuente
chino intacta; no nueva paleta, primitiva, API ni cambio de comportamiento.
No se detectó defecto de EncabezadoPagina que exija extenderla o corregir consumidores.

FUERA DE ALCANCE: Bandeja, que no se modificó, presenta excedente fullPage de
2/8/16 px según densidad por su cabecera compacta dentro de este contenedor con
padding; los 19 casos nuevos y el focal correspondiente tienen el mismo ancho
PNG antes/después. La primera comparación adicional asumió ancho PNG=viewport
y falló en ese control; se verificó igualdad con la base y se registró el
excedente sin ocultarlo ni confundirlo con innerWidth. CRM/CN no presentan ese
excedente en los casos medidos. No se corrige Bandeja dentro de este encargo.

ESLint final del runner y diff check: PASÓ. No se repiten tipos ni 79 regresiones
porque desde esos verdes solo se amplió instrumentación QA y este handoff;
producto y fixture TSX permanecen idénticos a los contenidos ya comprobados.

COMMITS locales: aa5d83883 (migración/preparación), 16055b23a (adelanto focal),
y commit final de evidencia informado al coordinador. Claim liberado al terminar.
PENDIENTES DE ESTA TAREA: ninguno local; revisión integrada y build conjunto
corresponden al Director. Sin push, servicios reales ni publicación.
