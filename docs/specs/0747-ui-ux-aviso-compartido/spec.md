---
sdd: "0747"
title: "Aviso compartido: botón de acción sin desborde horizontal en anchos extremos"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0603", "0628", "0686", "0688", "0742", "0743"]
confidencialidad: interno
---

# SDD-0747 - Aviso compartido: botón de acción sin desborde horizontal en anchos extremos

## Contexto

La revisión de #941 (SDD-0743, Almacén CN) dejó un residual de desborde de
página `208/180` en 180×400 atribuido a `app/studio/_components/ui/Aviso.tsx`
(líneas 100-107) y `app/studio/studio.css` (`.studio-aviso-accion`). El caso
real es el aviso de recepciones consolidadas con la acción «Ver contenedores en
camino»: el botón medía 188 px dentro de una franja de 164 px (padding
horizontal de 12 px por lado) y quedaba de x=20 a x=208 sobre un viewport de
180 px.

Este corte corrige únicamente el comportamiento del aviso compartido y sus
estilos. No toca el Almacén CN ni otras pantallas de #941, no cambia lógica de
negocio, consultas, permisos, copy ni migraciones, y no agrega entrada de
versionado diario (Dirección asigna el correlativo al integrar).

## Causa exacta

1. `.studio-aviso-accion` declaraba `flex-shrink: 0` (`app/studio/studio.css`),
   así que el botón no cedía ancho dentro de la franja flex con `flex-wrap: wrap`.
2. El botón hereda de `.studio-btn` `white-space: nowrap`, por lo que su ancho
   intrínseco era el de la etiqueta completa (188 px en 13 px/13,5 px según
   densidad) y no podía bajar de línea.
3. La regla de la acción no tenía `max-width: 100%` ni `min-width: 0`; al
   exceder el ancho interior de la franja (140 px en el caso de 180×400), el
   ítem flex se salía por la derecha y llevaba `document.documentElement`
   a `scrollWidth = 208` con `clientWidth = 180`.

## Alcance

Entra:

- Estilos del aviso compartido en `app/studio/studio.css`.
- Pruebas deterministas del componente/estilos en
  `app/studio/_components/ui/Aviso.reflujo.test.tsx`.
- Esta spec y el handoff de la tarea.

No entra:

- `app/studio/_components/ui/Aviso.tsx`: no hace falta cambiar el marcado; se
  conservan el DOM, los roles (`alert`/`status`), las clases, el `ref`, el
  `tabIndex` y el comportamiento de la acción.
- `app/studio/(app)/cn/**`, rutas operativas, financieras, Portal, `/m`,
  lógica de negocio, permisos, consultas, RPC, migraciones y dependencias.
- Otras pantallas o residuales de #941/#942/#943/#944.
- Entrada de versionado diario.

## Defecto → cambio → prueba

| Defecto reproducido | Cambio | Prueba / evidencia |
|---|---|---|
| En 180×400 el botón «Ver contenedores en camino» medía 188×32 px en una línea, quedaba de x=20 a x=208 y la página desbordaba `208/180`. Causa: `flex-shrink: 0` + `white-space: nowrap` sin `max-width` en `.studio-aviso-accion`. | `studio.css`: `.studio-aviso` suma `min-width: 0; max-width: 100%`; `.studio-aviso-cuerpo` suma `overflow-wrap: anywhere`; `.studio-aviso-accion` pasa a `flex: 0 1 auto; min-width: 0; max-width: 100%; padding-block: var(--s-1); line-height: 1.2; white-space: normal; overflow-wrap: anywhere; text-align: center`. Se conservan tokens, colores, borde, sombra y el piso táctil de `.studio-btn-sm` (36 px normal / 32 px compacto). | `Aviso.reflujo.test.tsx`: contrato CSS, modelo geométrico determinista del caso 180×400 (208 → 180) y mutantes que devuelven la regla vieja; DOM/accesibilidad de la acción. Capturas locales `before/after-caso941-180x400.png` y 360/390/768/1440; métricas en `metrics.json`. |

## Evidencia sintética (fuera del repositorio)

- Banco local en `C:\Users\hailu\AppData\Local\Temp\opencode\ui0747-aviso`
  (fuera de Git), con tokens reales, `studio.css` BEFORE (`44934676f`) y AFTER
  (worktree), fuentes de marca y HTML con el marcado real de `<Aviso>`. Datos
  sintéticos: «2 recepciones ya consolidadas no se muestran: salieron de la
  bodega.», acción «Ver contenedores en camino»; sin PII ni Supabase.
- Viewports capturados: 180×400, 360×800, 390×844, 768×1024 y 1440×900, en
  densidad compacta (misma del caso #941); variantes adicionales con título y
  tono `atencion`, y error con acción corta.
- Medición BEFORE (caso #941, 180×400): `scrollWidth/clientWidth = 208/180`,
  aviso x=8..172, botón x=20..208 (188×32, 1 línea, `white-space: nowrap`,
  `flex-shrink: 0`, `max-width: none`).
- Medición AFTER (caso #941, 180×400): `scrollWidth/clientWidth = 180/180`,
  aviso x=8..172, botón x=20..160 (140×41, 2 líneas, `white-space: normal`,
  `flex-shrink: 1`, `max-width: 100%`), dentro del padding de la franja.
- En 360×800, 390×844, 768×1024 y 1440×900 el botón conserva 188×32 y una
  línea, y `scrollWidth === clientWidth` en todas las variantes y fases.

## Pruebas de regresión añadidas

- `app/studio/_components/ui/Aviso.reflujo.test.tsx`:
  - contrato de `.studio-aviso`, `.studio-aviso-cuerpo` y
    `.studio-aviso-accion` (encogimiento, `max-width: 100%`, `min-width: 0`,
    `white-space: normal`, `overflow-wrap: anywhere`);
  - piso táctil de 32/36 px sin reducción por la regla de la acción;
  - modelo geométrico determinista a 180×400 (interior 140 px, botón 140 px,
    `scrollWidth = 180`);
  - barrido 180/360/390/768/1440 en variantes normal y compacta sin desborde;
  - DOM/accesibilidad: copy intacto, `role="status"`, `button type="button"`,
    clases del botón secundario, sin estilos en línea, clic y teclado;
  - mutantes M1 (regla vieja → 208/208), M2 (sin `max-width` y sin encoger →
    208) y M3 (sin `white-space: normal` → desborde de texto).

## Reglas que se conservan

- Sin cambios de copy, comportamiento, roles ARIA, foco, `tabIndex`, `ref` ni
  acción del botón.
- Sin colores nuevos ni estilos en línea: solo tokens existentes.
- La etiqueta no se corta: baja de línea (BTN-01 regla 6) y el botón mantiene
  su alto táctil mínimo.

## Validación

Turno autorizado por Dirección (`msg_77717a49b6c4`), con junction temporal al
`node_modules` del checkout principal (lockfile y `package.json` idénticos por
SHA-256) retirado al cerrar. Los comandos se ejecutaron con los binarios de Node
directos para no disparar la verificación/instalación automática de pnpm.

| Comprobación | Resultado | Observado |
|---|---|---|
| Pruebas focales `Aviso.reflujo.test.tsx` (12), `Aviso.test.tsx` y `avisos-contract.test.ts` | PASÓ | 3 archivos, 55 pruebas; 12 de la prueba nueva; mutantes y modelo 208→180 verdes |
| ESLint focal de `Aviso.reflujo.test.tsx` y `Aviso.tsx` | PASÓ | exit 0, sin errores ni avisos |
| `node scripts/prune-next-types.mjs` y `tsc --noEmit` | PASÓ | tipos de ruta sanos; sin errores de TypeScript |
| `docs:index` / `docs:check` | PASÓ | índice regenerado y sincronizado con 724 specs |
| `sdd:check` | PASÓ | 724 specs, 578 migraciones; sin números repetidos |
| `components:check` | PASÓ | 14 fuentes, CMP-01 válido |
| `governance:check` | PASÓ | 29 políticas aprobadas, cápsula vigente |
| `git diff --check` | PASÓ | exit 0 |
| `pnpm build` / `pnpm verify` / e2e | NO EJECUTADO | Según instrucción de Dirección; CI de la PR decide |

Nota de entorno: la primera invocación con `pnpm test` sobre el junction hizo que
pnpm ejecutara su verificación de dependencias y reescribiera enlaces simbólicos
del `node_modules` principal con rutas relativas al worktree. Se retiró el
junction y se restauró el `node_modules` principal con
`pnpm install --frozen-lockfile --offline --ignore-scripts` (sin cambios de
lockfile ni `package.json`); luego se recreó el junction y toda la validación se
corrió con binarios de Node directos. El junction quedó retirado antes de
commitear y publicar.

### Validación del versionado diario 2026.12.23.7

- Integración previa de `origin/main` (`41b1454a9`, con #940-#944 y `.1`-`.6`)
  en la rama mediante merge (`21471e037`); sin conflictos manuales y sin fusionar
  ramas ajenas.
- Pruebas de actualizaciones/menú/sección más `Aviso.reflujo.test.tsx`: PASÓ,
  4 archivos, 40 pruebas; localizadores fuertes por fila dentro del `tabpanel`.
- ESLint focal de los tres archivos de pruebas tocados y `Aviso.reflujo.test.tsx`:
  PASÓ, exit 0 sin errores ni avisos.
- `node scripts/prune-next-types.mjs` y `tsc --noEmit`: PASÓ, sin errores.
- `docs:index` / `docs:check`: PASÓ, índice regenerado y sincronizado con 728
  specs (19 huecos; 0743-0746 ya no figuran como huecos tras integrar sus PR).
- `sdd:check`: PASÓ, 728 specs y 578 migraciones sin números repetidos.
- `git diff --check`: PASÓ, exit 0.
- `pnpm build`, `pnpm verify`, e2e: NO EJECUTADO por instrucción de Dirección.

## Versionado diario

- `docs/actualizaciones/2026-12-23.json` suma la versión **2026.12.23.7** para
  SDD-0747 / PR #945 (un cambio en `Studio`: «Aviso compartido sin desborde en
  pantallas estrechas», tipo `correccion`, módulo `Studio`, enlace `null`) y
  conserva `.1` de #940, `.2` de #939, `.3` de #941, `.4` de #942, `.5` de #943
  y `.6` de #944 sin alterar otros días ni renumerar entradas.
- `lib/studio/actualizaciones/registro.ts` ya importa el archivo del día
  (`2026-12-23.json`); no requirió cambios.
- Las pruebas de actualizaciones, menú y sección comprueban `.1` a `.7` con
  localizadores fuertes por fila dentro del `tabpanel` (título → `li`, versión,
  enlace `Ver PR` y enlace al Studio cuando aplica).
- La rama integró `origin/main` con `.1`-`.6` (#940-#944 integrados) antes de
  añadir `.7`; no se fusionaron ramas ajenas.
- Observaciones no bloqueantes: la medición real de layout a 180×400 queda en
  evidencia externa (banco sintético y `metrics.json` fuera del repo), mientras
  la prueba versionada verifica el contrato CSS y el modelo geométrico; los
  huecos 0743-0746 del índice se resuelven al integrar sus PR correspondientes y
  ya no aparecen como huecos en el índice regenerado.

## Allowlist

- `app/studio/studio.css`
- `app/studio/_components/ui/Aviso.reflujo.test.tsx` (nuevo)
- `docs/actualizaciones/2026-12-23.json` (versión diaria `2026.12.23.7`;
  conserva `.1` de #940, `.2` de #939, `.3` de #941, `.4` de #942, `.5` de #943
  y `.6` de #944)
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
- `docs/specs/0747-ui-ux-aviso-compartido/`
- `docs/specs/README.md`
- `.agents/handoffs/task_d62618e534ef.md` (nuevo)

## Criterios de aceptación

1. En 180×400 el botón y el contenido del aviso son visibles y accesibles sin
   desplazamiento horizontal de página; en 360/390/768/1440 no hay regresión.
2. La prueba nueva detecta la regla anterior (mutante) y protege la accesibilidad
   y el piso táctil.
3. No se modifica ninguna otra superficie, ni copy, lógica, permisos, consultas
   o migraciones.
4. `docs:check`, `sdd:check`, lint/types focales y `git diff --check` pasan en el
   turno autorizado; la PR queda abierta para revisión de Dirección sin merge ni
   publicación.
