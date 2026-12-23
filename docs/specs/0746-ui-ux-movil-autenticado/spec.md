---
sdd: "0746"
title: "Accesibilidad visual y resiliencia de /m autenticado"
status: in-progress
author: "Worker UI/UX (Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0741", "0686"]
confidencialidad: interno
---

# SDD-0746 - Accesibilidad visual y resiliencia de `/m` autenticado

## Contexto

La auditoría sintética SDD-0741 recorrió 52 rutas autenticadas (Portal y `/m`)
con un preview local contra un stub HTTP loopback de Supabase y datos 100 %
dummy. En la superficie móvil `/m` quedaron defectos firmes D2, D3, D4, D6,
D8, D9, D10 (límite) y D11. Esta spec corrige solo esa superficie: `app/m` y
sus componentes, estilos y rutas autenticadas `cn`, `ve`, `erp` y `emp`, más
el manejo seguro de la cookie `dtd_op` dentro de `/m`.

La evidencia privada vive fuera del repositorio en
`C:\Users\hailu\AppData\Local\Temp\opencode\ui0741-audit\auth-synth\`
(EVIDENCIA.md, `before/`, `contrast-*.txt`, `meta-*.txt`). Las capturas AFTER
se guardan también fuera del repositorio; el repo solo conserva la referencia
y los resultados de las pruebas deterministas.

## Alcance

- Corregir D2, D3, D4, D6, D8, D9, D10 (causa específica de `/m`) y D11 en
  `app/m`.
- No se toca `app/portal`, `app/studio`, `app/(public)`, componentes públicos,
  lógica financiera ni migraciones. La causa compartida del sidebar del Portal
  (D10, `rgba(255,255,255,0.55)` sobre navy) queda reportada como fuera de
  alcance.
- No se cambian consultas, permisos, RLS, RPC, autenticación real ni
  contratos de datos. El guardia de cookie solo valida formato y absorbe el
  error conocido de mutación de cookie durante el render de un Server
  Component; no acepta sesiones inválidas.
- La versión diaria `2026.12.23.6` de SDD-0746/#944 se registra en
  `docs/actualizaciones/2026-12-23.json`, conservando `.1` de #940, `.2` de
  #939, `.3` de #941, `.4` de #942 y `.5` de #943; no se alteran otros días.

### Inventario tocado de `/m`

| Defecto | Ruta / componente | Evidencia BEFORE (privada) |
| --- | --- | --- |
| D2 | `/m/ve/modos` (`ModosClient.tsx`, `app/m/m.css`) | `before/360-m-ve-modos.png`, `before/390-m-ve-modos.png` |
| D3 | `/m/cn/recibir` (`QrScanner.tsx`, `RecibirClient.tsx`), `EstibaClient.tsx` | `before/390-m-cn-recibir.png`, `before/1440-m-cn-recibir.png` |
| D4 | `/m/ve/bodeguero/recepcion/[id]` (`ReceptionScanClient.tsx`) | `before/390-m-ve-bodeguero-recepcion-detalle.png` |
| D6 | `/m/ve/bodeguero/recepcion/[id]` (`ReceptionScanClient.tsx`) | contraste D6 en `EVIDENCIA.md` |
| D8 | `/m/erp/bitacora/tarea/[id]` (`TareaDetailClient.tsx`) | `before/390-m-erp-bitacora-tarea.png` |
| D9 | recepción VE, `cn/recibir`, `cn/estibar`, `cn/servicios`, `erp/bitacora` | medición de objetivos táctiles en `EVIDENCIA.md` |
| D10 | pie de `/m/ve/modos` (`ModosClient.tsx`) | contraste limítrofe en `EVIDENCIA.md` |
| D11 | todas las páginas protegidas de `/m` (`operario-page-session.ts`) | salida HTTP 500 registrada en `EVIDENCIA.md` |

## Defectos reproducidos y correcciones

| Defecto | Causa | Cambio | Prueba / evidencia |
| --- | --- | --- | --- |
| D2 · cabecera solapada en `/m/ve/modos` | `BrandMark` (isólogo 56 + wordmark nowrap) no cedía espacio y el saludo se montaba sobre «Cargo» a 360/390. | `.m-modos-header .brandmark-wordmark` se oculta bajo 600 px; la marca conserva el isólogo y el saludo queda en su columna (`minWidth: 0; flex: 1`). | `ModosClient.a11y-0746.test.tsx` y `ui-movil-0746-estilos.test.ts`; capturas AFTER 360/390 y medición de bounding boxes sin solape. |
| D3 · fallback invisible en `/m/cn/recibir` | `QrScanner` usaba `--ink` y `--ink-soft` de superficie clara sobre `--bg-sidebar` navy. | `QrScanner` acepta `surface="dark"`: hint y espera usan `--ink-side`, fallback `--ink-side-strong`. `RecibirClient` y `EstibaClient` lo declaran. | `QrScanner.test.tsx`, `RecibirClient.a11y-0746.test.tsx` y `ui-movil-0746-estilos.test.ts` (contraste AA blanco/85 % blanco sobre navy). |
| D4 · estado «Recibiendo» invisible | `Badge` compartido pintaba texto `--ink` (navy) sobre el hero `--bg-sidebar` (navy). | Pastilla local `ReceiptStatusPill` con `role="status"`, texto `--ink-side-strong` sobre `--surface-inv`, ícono claro y `data-testid="receipt-status"`. | `ReceptionScanClient.a11y-0746.test.tsx`; contraste en `ui-movil-0746-estilos.test.ts`. |
| D6 · verde `#1F8A5B` bajo AA en recepción VE | Códigos/conteos escaneados usaban `--success` como texto sobre `--success-bg` (3.83:1). | El estado sigue en borde/fondo/ícono verdes; el texto pasa a `--ink` (tinta) sobre `--success-bg`. | `ReceptionScanClient.a11y-0746.test.tsx`; contraste recomputado con `tokens.css` (tinta ≥ 4.5:1, verde crudo < 4.5:1). |
| D8 · ítem completado con contraste insuficiente | `TareaDetailClient` (`app/m/erp/bitacora/tarea/[id]/_components/TareaDetailClient.tsx`) usaba `--ink-mute` (2.78:1) para el checklist hecho. | El ítem completado usa `--ink-soft` (AA sobre blanco) y conserva señales no cromáticas: tachado (`line-through`), check visual y `aria-pressed` en el botón. | `TareaDetailClient.a11y-0746.test.tsx` (tinta AA, `aria-pressed`, tachado y check) y `ui-movil-0746-estilos.test.ts`; captura BEFORE `390-m-erp-bitacora-tarea.png`. |
| D9 · objetivos táctiles < 24 px | Enlaces/botones con alto 11–21 px, botones de idioma 35/42×21 y el enlace «+ Nueva recepción» de 15 px que envolvía un botón (anidamiento inválido). | Mínimo 44 px en `← Mi día` (recibir, estibar, consolidación), `← Lista`, `← Despacho`, `Ahora no`, botones ES/中文 (con `role="group"` y `aria-pressed`), `Volver a recepción`, `Volver a Hoy`, enlace al Studio, toggle Mías/Todas y menú de opciones. `BigButton` acepta `href` y renderiza un enlace de 56 px sin botón anidado. Sin estilos globales que alteren densidad de escritorio. | `BigButton.test.tsx`, `RecibirClient.a11y-0746.test.tsx` (Tab + Enter), `PushOptInBanner.a11y-0746.test.tsx` (Enter), `ReceptionScanClient.a11y-0746.test.tsx`, `TareaDetailClient.a11y-0746.test.tsx`; capturas/medición AFTER a 1440/768/390/360 (0 objetivos <24 px). |
| D10 · límite sidebar/pie | Pie de `/m/ve/modos` en blanco al 50 % (4.47:1 sobre el extremo claro `#1F3055`). | El pie de Modos usa `--ink-inv-soft` (75 %). El sidebar del Portal tiene causa compartida fuera de `/m`: se reporta, no se toca. | Contraste recomputado en `ui-movil-0746-estilos.test.ts`; `ModosClient.a11y-0746.test.tsx`. |
| D11 · cookie `dtd_op` inválida → 500 | `getCurrentOperario()` llama `signOutOperario()` (`cookies().set`) durante el render del Server Component y Next lanza error. | Nuevo `app/m/_lib/operario-page-session.ts`: valida formato UUID antes de DB, delega en `getCurrentOperario()` si es válido y absorbe solo el error «Cookies can only be modified…» devolviendo `null`. Todas las páginas protegidas de `/m` usan el guardia y redirigen al login. Las server actions conservan `getCurrentOperario()` (ahí sí se puede borrar la cookie). | `operario-page-session.test.ts` (ausente, malformada, UUID válido, UUID inexistente/inactivo sin 500, error real no silenciado y contrato de páginas); verificación HTTP con preview sintético (cookie malformada, ausente y válida) registrada en el handoff. |

## Fuera de alcance detectado

- D1, D5, D7 y el resto de defectos de `/portal` y web pública pertenecen a
  SDD-0741 y otras superficies; no se tocan.
- D10 sidebar del Portal: etiquetas con `rgba(255,255,255,0.55)` sobre navy
  (4.496:1, 8.5–9.5 px). Causa compartida en `app/portal`; fuera de la
  superficie `/m`.
- Las observaciones de encabezados `<h1>` faltantes en rutas de `/m` no eran
  bloqueantes en SDD-0741 y no se abordan aquí.
- Observación no bloqueante (revisión de #944): el ítem de push dentro del
  menú de opciones (`app/m/_components/PushOptIn.tsx`, `minHeight: 40`)
  conserva su altura preexistente; no se amplía alcance en esta entrega.
- Realtime del stub no es concluyente; no se usa como prueba de permisos ni RLS.

## Reglas que se conservan

- BRAND.md: solo tokens existentes; la tinta lleva el texto, los semánticos
  acompañan como borde/fondo/ícono; nada de hex nuevos.
- `app/m/CLAUDE.md`: tap target mínimo 44×44, foco visible, copy es-VE con
  tuteo, sin rgba inline nuevo.
- La frontera público ↔ ERP y las reglas ESLint no cambian.
- No se modifican autenticación real, permisos, RLS, migraciones ni lógica
  financiera.

## Allowlist

- `app/m/m.css`
- `app/m/_components/QrScanner.tsx`
- `app/m/_components/SettingsMenu.tsx`
- `app/m/_components/BigButton.tsx`
- `app/m/_lib/operario-page-session.ts` (nuevo)
- `app/m/cn/_components/OperarioHomeClient.tsx`
- `app/m/cn/page.tsx`
- `app/m/cn/recibir/page.tsx`
- `app/m/cn/recibir/_components/RecibirClient.tsx`
- `app/m/cn/nueva/page.tsx`
- `app/m/cn/servicios/page.tsx`
- `app/m/cn/estibar/page.tsx`
- `app/m/cn/estibar/[consolidationId]/page.tsx`
- `app/m/cn/estibar/_components/EstibaClient.tsx`
- `app/m/cn/recepcion/[id]/editar/page.tsx`
- `app/m/ve/modos/page.tsx`
- `app/m/ve/modos/_components/ModosClient.tsx`
- `app/m/ve/bodeguero/page.tsx`
- `app/m/ve/bodeguero/recepcion/page.tsx`
- `app/m/ve/bodeguero/recepcion/[id]/page.tsx`
- `app/m/ve/bodeguero/recepcion/_components/ReceptionScanClient.tsx`
- `app/m/ve/camionero/page.tsx`
- `app/m/erp/bitacora/_components/HoyClient.tsx`
- `app/m/erp/bitacora/_components/PushOptInBanner.tsx`
- `app/m/erp/bitacora/tarea/[id]/_components/TareaDetailClient.tsx`
- `app/m/__tests__/ui-movil-0746-estilos.test.ts` (nuevo)
- `app/m/_lib/__tests__/operario-page-session.test.ts` (nuevo)
- `app/m/_components/__tests__/QrScanner.test.tsx` (nuevo)
- `app/m/_components/__tests__/BigButton.test.tsx` (nuevo)
- `app/m/cn/recibir/_components/RecibirClient.a11y-0746.test.tsx` (nuevo)
- `app/m/ve/bodeguero/recepcion/_components/ReceptionScanClient.a11y-0746.test.tsx` (nuevo)
- `app/m/ve/modos/_components/ModosClient.a11y-0746.test.tsx` (nuevo)
- `app/m/erp/bitacora/_components/PushOptInBanner.a11y-0746.test.tsx` (nuevo)
- `app/m/erp/bitacora/tarea/[id]/_components/TareaDetailClient.a11y-0746.test.tsx` (nuevo)
- `docs/actualizaciones/2026-12-23.json`
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
- `docs/specs/0746-ui-ux-movil-autenticado/`
- `docs/specs/README.md`
- `.agents/handoffs/task_6e422d609b88.md`

## Verificación

- `pnpm install --frozen-lockfile`: PASÓ (lockfile congelado, 817 paquetes
  reutilizados del store).
- `pnpm test` de SDD-0746 y relacionados: PASÓ. Focales de SDD-0746: 9
  archivos, 36 pruebas. Suite de `app/m` + contrato de proxy y sesión de
  operario: 26 archivos, 321 pruebas.
- ESLint focal de todos los archivos tocados: PASÓ (0 errores, 0 warnings).
- `pnpm typecheck`: PASÓ.
- `pnpm docs:check`, `pnpm sdd:check`, `pnpm governance:check` y
  `pnpm components:check`: PASÓ.
- Preview sintético local con stub dummy solo loopback
  (`127.0.0.1:54329`, web `localhost:4311`): 68 capturas AFTER (17 rutas de
  `/m` × 1440/768/390/360) con HTTP 200, `scrollWidth === clientWidth` en todas
  y 0 objetivos táctiles < 24 px. Offenders de overflow: solo el indicador de
  desarrollo de Next.js (`.styles-module__*`), descartado por SDD-0741.
  - D2: solape de cabecera 0 px en 360/390/768/1440; wordmark `none` en
    360/390 y `block` en 768/1440.
  - D3: fallback blanco sobre `rgb(35,43,61)` = 14.15:1; hint 16.49:1.
  - D4: «Recibiendo» blanco sobre `rgb(34,48,77)` = 13.14:1; `role="status"`.
  - D6: código escaneado tinta sobre `rgb(233,243,239)` = 14.55:1.
  - D8: «Paso demo 2» `--ink-soft` sobre blanco = 5.33:1, `line-through`,
    check visual y `aria-pressed="true"`; volver 44×44.
  - D9: `← Mi día` 48×44, idioma 44×44, `← Lista` 44×44, «Ahora no» 63×44,
    «Volver a recepción» 180×44, enlace al Studio 354×44.
- Cookie `dtd_op` por HTTP: PASÓ (14 casos). Ausente, `no-es-uuid` y UUID
  inexistente → 307 al login de su región en `/m/cn`, `/m/ve/bodeguero`,
  `/m/ve/modos`, `/m/cn/recibir` y `/m/cn/servicios`; cookie válida → 200.
  Cero 500. Evidencia privada en
  `C:\Users\hailu\AppData\Local\Temp\opencode\ui0746-audit\` (`after/`,
  `after-report.json`, `cookie-http.txt`); BEFORE en
  `C:\Users\hailu\AppData\Local\Temp\opencode\ui0741-audit\auth-synth\before\`.
- Integración con `origin/main` `44934676f` en merge `94af65c1f`: sin
  conflictos funcionales. Se conservan las versiones diarias
  `2026.12.23.1` (#940) y `2026.12.23.2` (#939), SDD-0742 y SDD-0746.
- Integración con `origin/main` `0f520d6f` (incluye #941, #942 y #943):
  conflictos resueltos en `docs/actualizaciones/2026-12-23.json`,
  `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` y las dos
  pruebas de `UltimasActualizaciones`, conservando `.1`–`.6`, el registro, las
  pruebas por fila, SDD-0743/0744/0745/0746 y `docs/specs/README.md`
  sincronizado con 727 specs. Validación: actualizaciones/menú/sección PASÓ
  (3 archivos, 27 pruebas); focales de SDD-0746 y relacionados PASÓ (26
  archivos, 321 pruebas); ESLint focal, `pnpm typecheck`, `pnpm docs:check`,
  `pnpm sdd:check`, `pnpm governance:check` y `pnpm components:check`: PASÓ.
- `pnpm build`, `pnpm verify` y e2e completos: NO EJECUTADO por turno acotado;
  CI y revisión independiente los cubren.

## Versionado diario

- `docs/actualizaciones/2026-12-23.json` suma la versión **2026.12.23.6**
  (SDD-0746 / PR #944, un cambio en `App móvil`) y conserva `.1` de #940, `.2`
  de #939, `.3` de #941, `.4` de #942 y `.5` de #943, sin tocar otros días.
- El registro ya importa el archivo del día; no se agregó un archivo nuevo.
- Las pruebas de actualizaciones, menú y sección usan localizadores por fila
  (título → `li` dentro del `tabpanel`) y comprueban versión y PR de cada
  cambio del día.

## Criterios de aceptación

1. D2, D3, D4, D6, D8, D9, D10 (`/m`) y D11 quedan corregidos con prueba
   determinista de regresión y sin debilitar pruebas existentes.
2. Cookie `dtd_op` ausente, malformada o inválida redirige al login sin 500 y
   nunca autentica; una cookie válida sigue renderizando la pantalla.
3. Los controles citados miden al menos 44 px y se pueden operar por teclado.
4. Contraste AA recomputado con los tokens vigentes en los pares corregidos.
5. La versión diaria `2026.12.23.6` queda registrada conservando `.1`–`.5` y
   sin alterar otros días.
6. La PR se conserva para revisión de Dirección; sin merge ni publicación ni
   migraciones.
