---
sdd: "0761"
title: "Buscador universal Ctrl+K y Centro de Reportes Memorizados"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-26
updated: 2026-12-26
supersedes: null
superseded_by: null
related: ["0757", "0735", "0135", "0738", "0748", "0749", "0750", "0751", "0752", "0753", "0754", "0755", "0756"]
confidencialidad: interno
---

# SDD-0761 — Buscador universal Ctrl+K y Centro de Reportes Memorizados

Replica el patrón de experiencia del buscador Ctrl+K verificado en AKX Smart
(SMART-BUSCADOR-01) con la base de datos, rutas y permisos del Studio de DTD
Cargo, y agrega el Centro de Reportes Memorizados con configuración guardada y
período recalculado al abrir. Sin migración, sin RLS nueva y sin tocar el
catálogo de Reportes ni las pantallas de `app/studio/(app)/reportes/**` (de
otro constructor). Producción, Sentry, cron real, push y PR quedan fuera.

## 1. Alcance

### 1.1 Buscador universal Ctrl+K

- Botón **Buscar** en la cabecera del Studio (`StudioTopbar`), que reemplaza el
  disparador del `GlobalSearchModal` anterior en la cabecera.
- Atajos: `Ctrl+K` / `Cmd+K` (alterna abrir/cerrar), `/` cuando el foco no está
  en un campo de texto ni dentro de otro diálogo, `Escape` cierra, `↑/↓`
  recorren con vuelta circular, `Inicio`/`Fin` van a los extremos y `Enter`
  elige. Foco atrapado dentro del diálogo (`useDialogA11y`) y devuelto al
  control previo o al botón Buscar al cerrar.
- Búsqueda tolerante por descarte: sin mayúsculas ni acentos, todas las
  palabras en cualquier orden, palabra entera → prefijo → dentro → código
  compacto (`plcontenedor` por `pl-contenedor`) → subsecuencia, con peso mayor
  en título que detalle y que alias/códigos. Resaltado con `<mark>` en los
  tramos coincidentes.
- Grupos en orden fijo: **Navegación**, **Registros** (autorizados), **Reportes**,
  **Memorizados**, **Acciones permitidas** y **Recientes** (al abrir sin
  escribir, solo claves guardadas en el navegador y resueltas contra el índice
  vigente; si el permiso se revocó, desaparecen).
- Accesibilidad: diálogo modal con nombre, `combobox` + `listbox` +
  `aria-activedescendant`, región viva con la cantidad de resultados, alcance
  declarado en el placeholder y en el vacío, objetivos táctiles de 44 px y
  panel ajustado al alto visible en móvil/tablet (`--buscador-alto`).
- **Permisos (fail-closed).** El índice base se construye en el servidor
  (`construirIndice`) con rol de membresía activa, scope de almacén, flags,
  overrides por rol y grants de la persona. Los reportes se filtran con la
  MISMA regla del catálogo real de feat-0760 (§2): módulo `reports` vigente
  (`canAccessModule` con overrides/grants) y, si el reporte pide
  `reports.lectura-dinero`, rol Contabilidad o Administración (`leeDinero`).
  Ningún rol con vista a Reportes por grant pero sin lectura de dinero ve
  reportes, memorizados ni contenido de dinero en el buscador. Las acciones
  permitidas son las mismas de Acciones rápidas (SDD-0735) filtradas por
  edición. Los registros solo se consultan y muestran para las facetas que
  `facetasPermitidasPara` derive de la matriz; si una faceta no está permitida,
  el cliente la descarta aunque la respuesta la traiga. Nunca se muestran
  clientes, importes ni acciones fuera del permiso vigente.
- **Sin mutaciones.** Cada elemento solo navega a una ruta real del Studio con
  `router.push`; las «acciones» abren pantallas existentes con sus query de
  apertura (`?nuevo=1`, `?view=create`), no crean ni modifican registros.

### 1.2 Centro de Reportes Memorizados

- Guarda **solo configuración**: nombre, reporte base (`reporteId` + `rutaBase`),
  período fijo o relativo (`mes anterior`, `mes actual`, `trimestre anterior`,
  `últimos 30 días`, `ytd`, etc.), filtros, orden, columnas, agrupación, moneda
  (`USD`/`VES`/`CNY`) y comparación con el período anterior.
- **Nunca guarda cifras ni fechas resueltas de un período relativo.** Al abrir,
  `construirUrlMemoria` recalcula el período con la fecha de hoy y enlaza al
  reporte base con toda la configuración; el motor del reporte vuelve a
  calcular con datos actualizados. El almacén local sanea al leer y descarta
  campos desconocidos (`cifras`, `filas`, `resultados`, etc.).
- Vistas **personales** (solo el propietario) o **compartidas** (mismo tenant y
  permiso vigente de ver reportes; si el catálogo está conectado, también que
  el reporte base siga permitido). Editar, renombrar, mover de carpeta,
  compartir, eliminar y duplicar exigen además `puedeEditar` (edición del
  módulo `reports`), la misma regla que usa la UI para habilitar los controles;
  la validación del almacén y la de la UI son la misma. Duplicar crea una copia
  personal a nombre de quien duplica.
- Organización en **carpetas** propias; al eliminar una carpeta sus memorizados
  vuelven a «Sin carpeta» con registro en el historial.
- Cada memorizado registra **autor, fechas de creación/actualización e
  historial** de cambios (creada, editada, renombrada, duplicada, movida,
  visibilidad, eliminada, carpetas). Eliminar es baja lógica con rastro.
- **Favoritos y recientes son distintos** de los memorizados: no viven en el
  modelo ni en el almacén de memorizados; recientes vive en
  `lib/studio/busqueda/recientes.ts`.
- UI en `/studio/reportes-memorizados` con `requireModuleView("reports")`,
  campos de fecha con `<DateField>` y avisos con `<Aviso>`.
- **Persistencia:** `localStorage` por tenant (`crearAlmacenLocal`), detrás de
  la interfaz `AlmacenMemorias` para inyectar un almacén de servidor cuando
  exista tabla (fuera de alcance: sin migración en esta tarea). Mientras tanto
  «compartida» aplica la regla de visibilidad por tenant en el modelo y las
  pruebas; la sincronización entre dispositivos/usuarios queda pendiente de la
  integración del almacén de servidor.

## 2. Contrato compartido con el catálogo de Reportes

El catálogo real lo publica el otro constructor (SDD-0760, rama feat-0760) en
`lib/studio/reportes/catalogo-reportes.ts`; se leyó en solo lectura para
alinear este consumidor y esta rama **no edita ni duplica** ese archivo.

Contrato real consumido (`ReporteDef`):

| Campo | Tipo | Uso en el buscador/memorizados |
|---|---|---|
| `id` | `string` | clave estable y `reporteId` del memorizado |
| `titulo` | `string` | título visible y búsqueda |
| `area` | `AreaReporte` (9 áreas del catálogo) | detalle y búsqueda |
| `ruta` | `string` | destino real interno validado con `rutaInternaSegura` |
| `tipo` | `"formal" \| "analisis"` | detalle, búsqueda y validación de forma |
| `permisos` | `readonly ("reports" \| "reports.lectura-dinero")[]` | filtro de acceso (abajo) |
| `metodologia` | `string` (obligatoria en el catálogo real; ya no hay copia espejo) | búsqueda |
| `descripcion?` | `string` | búsqueda |
| `palabrasClave?` | `readonly string[]` | búsqueda instantánea |

**Regla exacta de permisos (idéntica a `puedeVerReporte` del catálogo real):**

1. `moduloReports = canAccessModule(role, "reports", overrides, grants)`.
   Sin `moduloReports` no se ve ningún reporte.
2. `leeDinero = role === "accounting" || role === "admin"`.
3. Si `permisos` incluye `"reports.lectura-dinero"` y `!leeDinero`, el reporte
   NO se ve. Ningún rol con vista a Reportes por grant u override pero sin
   lectura de dinero (RLS de dinero solo habilita a Contabilidad y
   Administración) ve contenido de dinero, ni en Reportes del buscador ni en
   memorizados.
4. Si `permisos` incluye `"reports"` y `!moduloReports`, NO se ve.
5. Un permiso fuera de `"reports" | "reports.lectura-dinero"`, un área o tipo
   desconocidos, o una ruta externa hacen fallar la validación de forma
   (fail-closed: el reporte se descarta incluso para admin).

**Integración aplicada (task_7416619b60ef, rama
`SoftAgentes/integracion-0760-0761`):** la regla de dinero y el tipo
`ReporteDef` ya NO se copian en `lib/studio/busqueda/contrato-catalogo.ts`; se
importan directamente de `lib/studio/reportes/catalogo-reportes.ts`
(`puedeVerReporte` es la función real y `ReporteDef` el contrato real). El
archivo de contrato del buscador conserva solo los helpers de validación de
forma/ruta interna (`esReporteDefValido`, `rutaInternaSegura`) y
`accesoReportesDe` (que traduce `role/overrides/grants` a `AccesoReportes` del
catálogo real). `indice.ts`, `page.tsx` de memorizados y las pruebas consumen
`puedeVerReporte`/`ReporteDef` desde el catálogo real; `CATALOGO_VACIO` se
eliminó y ambos puntos de inyección usan `listarReportes`: en
`app/studio/(app)/layout.tsx` (`contextoBusqueda.catalogo = { listarReportes }`)
y en `app/studio/(app)/reportes-memorizados/page.tsx`.

- `construirIndice` y el Centro de Reportes Memorizados reciben el proveedor
  `{ listarReportes }` del catálogo real.
- `actorDe` expone `puedeVerReportes = moduloReports && leeDinero` y
  `puedeEditar = puedeVerReportes && canEditModule("reports")`, de modo que
  memorizados y UI usan la misma frontera.
- **Fail-closed de memorizados (decisión de integración):** un rol con vista a
  `reports` (grant u override) pero sin lectura de dinero ya no ve el ítem de
  navegación «Reportes memorizados» en `indice.ts` ni el contenido de
  memorizados en `ReportesMemorizadosClient.tsx` (no muestra pestañas,
  carpetas, lista, botón Nuevo ni aviso de solo-vista; en su lugar un aviso
  explícito de sin permiso y no se leen memorizados del almacén). Solo
  Contabilidad y Administración (más el módulo `reports` vigente) ven ese
  acceso y contenido.
- Las pruebas usan fixtures propios en `lib/studio/busqueda/__tests__/` con la
  forma real del contrato y casos fail-closed de lectura de dinero, además de
  `integracion-catalogo.test.ts` que prueba el catálogo real con el buscador
  (rol sin dinero no ve reportes, ni navegación, ni memorizados de dinero).

### 2.1 Conflicto esperado de versiones diarias

El día `2026-12-26` tiene tres versiones asignadas por Dirección que viven en
ramas distintas y confluyen al integrar:

- `2026.12.26.1` — rótulo (ya en `main` por PR #958).
- `2026.12.26.2` — constructor del catálogo (SDD-0760 / feat-0760).
- `2026.12.26.3` — esta rama (SDD-0761), conservada sin cambiar.

En la rama de integración `SoftAgentes/integracion-0760-0761` el conflicto
quedó resuelto conservando las tres versiones ordenadas `.1` (rótulo), `.2`
(catálogo) y `.3` (buscador y memorizados), con el import único en
`lib/studio/actualizaciones/registro.ts` y la prueba del día actualizada. No
se renumera `.3` ni se pisa `.1`/`.2`.

## 3. Allowlist exacta

| Archivo | Cambio |
|---|---|
| `docs/specs/0761-buscador-universal-y-memorizados/spec.md` | esta spec |
| `docs/specs/README.md` | índice regenerado con `node scripts/build-docs-index.mjs` |
| `.agents/handoffs/task_f8c1f5cb4644.md` | handoff durable de la tarea |
| `docs/actualizaciones/2026-12-26.json` | versión diaria asignada `2026.12.26.3` |
| `lib/studio/actualizaciones/registro.ts` | import estático del archivo del día (obligatorio por AGENTS.md) |
| `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` | el grupo del día 23 se busca por fecha (el día 26 puede ir primero) |
| `lib/studio/busqueda/coincidencia.ts` | lógica pura de coincidencia y resaltado |
| `lib/studio/busqueda/contrato-catalogo.ts` | tipos/proveedor inyectable del catálogo (sin editar el catálogo) |
| `lib/studio/busqueda/recientes.ts` | recientes del buscador (solo claves) |
| `lib/studio/busqueda/indice.ts` | índice permission-aware y adaptación de registros/memorizados |
| `lib/studio/busqueda/__tests__/coincidencia.test.ts` | pruebas de descarte, sin acentos, códigos y resaltado |
| `lib/studio/busqueda/__tests__/indice.test.ts` | pruebas de grupos, permisos, destinos y memorizados |
| `lib/studio/reportes-memorizados/tipos.ts` | tipos del memorizado y carpetas |
| `lib/studio/reportes-memorizados/periodo.ts` | resolución de períodos fijos/relativos |
| `lib/studio/reportes-memorizados/permisos.ts` | visibilidad personal/compartida y edición |
| `lib/studio/reportes-memorizados/almacen.ts` | operaciones puras, historial y almacén local saneado |
| `lib/studio/reportes-memorizados/resolver.ts` | URL de apertura con período recalculado |
| `lib/studio/reportes-memorizados/__tests__/memorizados.test.ts` | pruebas de período, historial, permisos, carpetas y saneo |
| `app/studio/_components/BuscadorUniversal.tsx` | UI y atajos del buscador Ctrl+K |
| `app/studio/_components/__tests__/BuscadorUniversal.test.tsx` | pruebas de atajos, foco, grupos, permisos y carreras |
| `app/studio/(app)/_components/StudioTopbar.tsx` | botón Buscar del buscador universal en cabecera |
| `app/studio/(app)/layout.tsx` | construcción server-side del índice del buscador |
| `app/studio/(app)/reportes-memorizados/page.tsx` | puerta `requireModuleView("reports")` y proveedor del catálogo |
| `app/studio/(app)/reportes-memorizados/_components/ReportesMemorizadosClient.tsx` | UI de memorizados, carpetas e historial |
| `app/studio/(app)/reportes-memorizados/__tests__/ReportesMemorizadosClient.test.tsx` | pruebas de UI de memorizados |

No se editan: `app/studio/(app)/reportes/**`,
`lib/studio/reportes/catalogo-reportes.ts`, migraciones, RLS, Rbac, `pnpm verify`
completo ni e2e.

## 4. Criterios de aceptación

1. El botón Buscar de la cabecera y los atajos Ctrl+K/Cmd+K, `/`, Escape,
   flechas, Inicio/Fin y Enter funcionan con foco accesible y restaurado; el
   buscador se adapta a móvil/tablet.
2. La búsqueda es por descarte, sin acentos, por alias/códigos y con resaltado;
   los grupos y su orden son Navegación, Registros, Reportes, Memorizados,
   Acciones y Recientes (sin escribir).
3. Un perfil sin permiso no ve clientes, importes, reportes, memorizados ni
   acciones fuera de su matriz RBAC; el servidor filtra el índice y el cliente
   descarta facetas no declaradas.
4. Elegir un resultado navega a una ruta interna real sin crear ni modificar
   registros.
5. El Centro de Reportes Memorizados guarda todos los campos pedidos y al abrir
   recalcula el período relativo (p. ej. «mes anterior» cambia de noviembre a
   diciembre al abrir en enero); nunca guarda cifras antiguas como vigentes.
6. Permisos personales/compartidos, editar, duplicar, renombrar, eliminar y
   carpetas funcionan; autor, fecha e historial quedan registrados; favoritos y
   recientes siguen separados de los memorizados.
7. Pruebas focales, typecheck, eslint focal, `pnpm docs:check`,
   `pnpm sdd:check`, `pnpm governance:check` y `git diff --check` en verde.

## 5. Gobernanza

| Política / control | Clasificación | Evidencia |
|---|---|---|
| Cambio de comportamiento Studio (SDD + allowlist) | cumplimiento | esta spec y tabla §3 |
| Permisos y acceso (RBAC / lectura de dinero / fail-closed) | cumplimiento | `puedeVerReporte`/`ReporteDef` importados del catálogo real (`lib/studio/reportes/catalogo-reportes.ts`), `accesoReportesDe`, `construirIndice`, `facetasPermitidasPara`, `elementosDeRegistros`; navegación y contenido de memorizados ocultos sin lectura de dinero; pruebas de aislamiento, grant sin lectura de dinero e integración con catálogo real |
| Datos personales / privacidad | no aplica (captura nueva) | no se capturan datos personales nuevos; fixtures sintéticos sin PII; registros reutilizan el buscador permission-aware existente |
| BUS-01 (alcance, ranking, teclado, recientes, sin mutación oculta) | cumplimiento | `coincidencia.ts`, `BuscadorUniversal.tsx` y pruebas de teclado/permisos |
| A11Y-01 (teclado, foco, combobox/listbox, anuncios, táctil 44 px) | cumplimiento | `useDialogA11y`, ARIA en `BuscadorUniversal.tsx`, pruebas de foco y teclado |
| BRAND / tokens | cumplimiento | solo `var(--*)`, sin hex ni AI slop |
| DAT-01 (fechas) | cumplimiento | `<DateField>` en el formulario de período fijo |
| AVS-01 / BD-037 (avisos) | cumplimiento | `<Aviso>` en el Centro de Reportes Memorizados |
| Migraciones / RLS | no aplica | sin migración; persistencia local detrás de interfaz |
| Producción / Sentry / cron / publicación | no aplica | tarea local, sin push/PR/despliegue |
