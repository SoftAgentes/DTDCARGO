# sdd-0688-esqueleto-carga-desde-main — corte «esqueleto de carga» del rescate del rebrand

## OBJETIVO ORIGINAL
Encargo del Director (Dir_DTD), 2026-11-30: traer de la cadena no fusionable del rebrand (punta `5227e7bb2`, base `fc36b40c5`) el envoltorio de `PresentacionCarga` en `app/studio/(app)/layout.tsx` y los `loading.tsx` de los módulos, con sus pruebas, sobre la cabeza de la PR #822 (`1ccc9079e`). Sin push ni PR.

- Owner: `worker-0688-esqueleto-carga` (claim con `harness-worktree.mjs claim`; guard OK).
- Worktree: `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-af640cba62ce4cee2`.
- Rama: `SoftAgentes/0688-esqueleto-carga-desde-main`, creada desde `1ccc9079e` (sin fetch, sin upstream). Depende de la PR #822: debe integrarse después de ella.
- SDD: 0688, fase 12 (§9). Adenda §15.

## COMPLETADO
- `app/studio/(app)/layout.tsx`: import de `PresentacionCarga` y `<PresentacionCarga>{children}</PresentacionCarga>` dentro de `.studio-content`, aplicado a mano. El layout no cambió entre `fc36b40c5` y `1ccc9079e` (`git log fc36b40c5..1ccc9079e -- layout.tsx` vacío), así que el resto (sesión, gate de membresía, SDD-0714 `AparienciaUsuario`, proveedores, guía, `DeniedToast`) queda igual a la base. En la cadena el import estaba encima del comentario de cabecera; aquí va con los demás imports.
- 21 `loading.tsx` nuevos (ninguno existía en la base), traídos con `git checkout 5227e7bb2 -- 'app/studio/(app)/**/loading.tsx'`: 17 con `OperacionCargando` (formas `list`, `detail`, `document`, `form`, `pairs`, `warehouse`, `board`, `dashboard`, todas declaradas en `FormaCarga`) y 4 que devuelven `null` (`clientes/@ficha`, `embarques/@ficha`, alias `clientes/ficha/[markbox]` y `embarques/ficha-cliente/[markbox]`). Ninguno importa otra cosa ni pinta texto propio.
- Prueba nueva `app/studio/(app)/__tests__/esqueleto-carga-contrato.test.tsx`: la cadena no tenía prueba del envoltorio ni de los `loading.tsx` (`PresentacionCarga.test.tsx` ya está en la base, idéntico; `carga-razones.test.tsx` es de la carga del embarque, no de esto). Cubre: el layout envuelve `children` dentro de `.studio-content` (con dos mutantes), los `loading.tsx` en disco son exactamente los 21 declarados, toda ruta del grupo 2 tiene esqueleto (aceptación de la spec, §6), cada uno solo importa `OperacionCargando` (mutante con DB y con `requireModuleView`) y su render estático trae el marcador oculto, la forma y solo «Cargando contenido…».
- Spec 0688: adenda §15 «Corte de esqueleto de carga» con la allowlist. Front matter sin tocar.

## Mecanismo y las cuatro preguntas
`PresentacionCarga` (cliente) envuelve `children` en dos `div` con `display: contents` y un `Suspense fallback={null}`. Cada `loading.tsx` pinta `CargaVisible`: un marcador `data-loading-mounted` con `visibility: hidden`. Un `MutationObserver` sobre el ámbito detecta un marcador visible (no oculto por React), lo hace visible y abre una espera mínima de `--dur` con `requestAnimationFrame`; mientras dura, el contenido real queda en `display: none` (suspendido con `use(promise)`) y se pinta un `EsqueletoOperacion` fuera del `Suspense`. Al terminar se resuelve la promesa y vuelve el contenido sin remontarlo (lo prueba `PresentacionCarga.test.tsx`).

1. **Hidratación (inferencia por lectura):** sin riesgo previsible. En SSR y en el primer render del cliente `espera` es `null`, así que el árbol es el mismo. El observador solo escribe en `useEffect` (después de hidratar): `data-loading-controller` del ámbito y `style.visibility` del marcador, que lleva `suppressHydrationWarning` para el caso de un fallback SSR que hidrata después de que el controlador ya lo tocó. `suppressHydrationWarning` solo cubre los atributos de ese `div`, no a sus hijos, que no cambian.
2. **Primer pintado sin `loading.tsx` (inferencia):** no lo retrasa. Lo que añade es un límite `Suspense` con fallback nulo alrededor de todas las páginas. En navegación cliente (transición) React mantiene la página anterior, como hoy. En carga dura, un componente de servidor que tarde puede quedar dentro de ese límite: el marco (menú y barra) puede llegar antes y el área de contenido en blanco hasta que llegue la página. Efecto lateral a vigilar: un `redirect()` lanzado dentro de una página después de enviar el marco (p. ej. `requireModuleView` en `page.tsx` de `cn` o `crm`) pasa a redirección en el cliente (respuesta 200 con `meta refresh`) en vez de 307. No revela datos (la página lanza antes de pintarlos), pero cambia el código HTTP. Medirlo en el smoke.
3. **Paneles y Chatwoot:** `clientes` y `embarques` montan `{children}{ficha}`; sus `@ficha/loading.tsx` devuelven `null` para que abrir el panel interceptado no pinte un segundo esqueleto encima del listado (el panel conserva su propio `Suspense`). Abrir el panel solo cambia el slot `@ficha`, así que el `loading.tsx` del listado no se activa. La Bandeja (iframe de Chatwoot) no tiene `loading.tsx`: no hay marcador, el observador no activa nada y el iframe no se remonta (los `div` del ámbito son estables y `display: contents`). Costo: el observador mira `childList`, `hidden`, `style` y `class` en todo el contenido; sin marcadores cada mutación hace un `querySelectorAll` vacío. En pantallas con muchas mutaciones (tablero del CRM al arrastrar) es un costo pequeño que conviene vigilar.
4. **Gate de permisos:** los gates de `clientes`, `embarques`, `tracking`, `cobranzas` y `facturacion` están en su `layout.tsx`, que envuelve al `loading.tsx` del mismo segmento: el gate corre antes. En `cn` y `crm` el gate está en `page.tsx`, dentro del `Suspense` del `loading.tsx`: alguien sin acceso puede ver un instante el esqueleto antes de la redirección (además, el router puede pintar el estado de carga prefetcheado). Lo que ve es estructura genérica y «Cargando contenido…»; el contrato exige que ningún `loading.tsx` importe otra cosa que `OperacionCargando`. `dashboard` no tiene gate (lo ve todo rol).

## VALIDACIÓN
- `pnpm install`, `pnpm verify`, build, lint, typecheck, vitest y cualquier `pnpm <script>`: NO EJECUTADO (encargo: PC con poca memoria, sin turno). La validación es el CI.
- Lectura de pruebas de `main` que leen o recorren el layout o `app/studio/(app)`: `guia-se-queda` (sigue encontrando `<GuiaStudio …/>` y su import), `aviso-entorno-prueba-superficies` (solo `<html>` en layouts), `rbac-subroute-guard`, `rbac-view-guard`, `page-gates-sensibles` (solo `page.tsx`/`layout.tsx`), `pestanas-contract`, `color-accion-fase2-contract`, `dark-theme-contrast-contract`, `fechas-contract` (patrones que los `loading.tsx` no tienen), `scripts/tests/carril.node.mjs` (usa `embarques/loading.tsx` solo como ruta de ejemplo). Sin choque previsto.
- `git diff --check`: PASÓ (ver COMMITS).
- `node scripts/harness-worktree.mjs guard` y `claim`: PASÓ.

## COMMITS
- `feat(studio): SDD-0688 — esqueleto de carga al entrar a un módulo` (un commit; SHA en el reporte al Director).

## PR / BRANCH
- Rama local `SoftAgentes/0688-esqueleto-carga-desde-main`; sin push ni PR (no autorizado en el encargo). La PR, cuando se autorice, va sobre `main` después de #822 o apilada sobre su rama.

## PENDIENTES DE ESTA TAREA
- CI verde en la cabeza de la PR (incluye el contrato nuevo, typecheck de los imports con `@` y `[...]` y lint del estilo compacto de los `loading.tsx` de la cadena).
- Revisión independiente: toca el layout de todo el Studio, así que `node scripts/carril.mjs` lo debería mandar al carril con revisión previa (inferencia; no se corrió).
- Smoke visual tras integrar: entrar a cada módulo del grupo 2 en claro y oscuro, abrir y cerrar la ficha en Clientes y Embarques, la Bandeja, y medir el código HTTP de `/studio/cn` y `/studio/crm` con un rol sin acceso (pregunta 2).

## FUERA DE ALCANCE DETECTADO
- La ruta comodín `(app)/[...rutaNoDisponible]` y `dashboard-enlaces-existen.test.ts`: fuera por encargo.
- `cn` y `crm` gatean en `page.tsx` y no en un `layout.tsx` del módulo; con `loading.tsx` eso deja ver un instante el esqueleto genérico a quien no tiene acceso. Mover el gate al layout es de RBAC, no de este corte.

## Impacto documental
- Actualizado: spec 0688 §15. Sin cambios en BRAND, diseño ni gobernanza: no hay componentes nuevos (las piezas llegaron en #822).
