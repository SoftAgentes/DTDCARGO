---
sdd: "0741"
title: "Auditoría visual de web pública, Portal y móvil"
status: in-progress
author: "Worker UI/UX (Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0686", "0740"]
confidencialidad: interno
---

# SDD-0741 - Auditoría visual de web pública, Portal y móvil

## Contexto

Sam pidió un chequeo general de UI/UX de toda la aplicación, sin detenerse, para
corregir lo que no cuadra gráficamente. Esta tarea cubre como Worker la web
pública (`app/(public)` en la práctica: rutas públicas de `app/`, `app/page.tsx`,
`app/entrar`, `app/registro`, `app/verificar`, `app/email/baja`, etc.), la
presentación de `app/portal` y `lib/portal` sin tocar consultas ni contratos, y
la superficie móvil `app/m`.

Se recorrieron las pantallas públicas accesibles en 1440×900, 768×1024,
390×844 y 360×800 (tablas/formularios densos), con teclado (Tab, Escape y
retorno de foco en el drawer), foco visible, zoom/reflow por ancho y contraste
medido en navegador. Las capturas BEFORE/AFTER quedaron fuera del repositorio,
en una carpeta privada local, sin PII ni datos reales.

## Alcance

Solo presentación, copy y estilos de la superficie asignada. No se cambian
consultas, server actions, permisos, RLS, RPC, migraciones ni contratos de datos.
No se agrega entrada de versionado diario: Dirección asignará el correlativo al
integrar.

### Inventario auditado

| Superficie | Rutas / pantallas | Estado |
| --- | --- | --- |
| Web pública | `/`, `/tarifas`, `/servicios`, `/servicios/{fcl,lcl,puerta-a-puerta,inspeccion}`, `/fcl`, `/calculadora-terrestre`, `/llenado`, `/pre-alertas`, `/puerta-a-puerta`, `/importar-de-china`, `/contacto`, `/faq`, `/glosario`, `/noticias`, `/nosotros`, `/academia`, `/shipping-mark`, `/brochure`, `/enlaces`, `/verificar`, `/cookies`, `/privacidad`, `/terminos`, `/email/baja` (`invalido`, `actualidad`, etc.), `/entrar`, `/registro` (paso 1 y validación), drawer de `Nav` | Auditada visualmente y con contraste/overflow; 1440/768/390/360 |
| Portal presentacional | `/entrar` (puerta), `/registro`, redirección `/portal/registro`; componentes/estilos de `app/portal` revisados estáticamente | `/entrar` y `/registro` auditadas visualmente. Pantallas autenticadas del Portal: **NO DISPONIBLE** (sin Supabase local ni sesión de prueba sintética; no se usan credenciales ni datos de producción) |
| Móvil | `/m`, `/m/cn/login`, `/m/ve/login` | Auditadas visualmente a 390/360, más metadatos de viewport y teclado/foco. Pantallas autenticadas de operario y `/m/erp`, `/m/emp`: **NO DISPONIBLE** (redirigen a login/Studio sin sesión; no hay dataset local) |
| Rutas con token / bandera | `/p/[token]`, `/acceso/[token]`, `/activar/[token]`, `/cotizador` (bandera apagada → 404), `/marca` (código de acceso) | **NO DISPONIBLE** sin token/bandera/código sintético |

## Defectos reproducidos y correcciones

| Ruta / pantalla | Defecto reproducido | Cambio | Prueba / evidencia |
| --- | --- | --- | --- |
| `/contacto` | En móvil/tablet el encabezado, la fila de canales y el panel del formulario perdían el gutter horizontal y quedaban pegados al borde (en 1440 el panel ocupaba 1280 px sin margen interno). | `.cx-c-head` conserva `var(--gutter)` y la sección inferior usa `paddingTop` en vez de un `padding` shorthand que pisaba `.wrap`. | `app/__tests__/ui-publico-0741.test.tsx` y `...-estilos.test.ts`; BEFORE/AFTER 1440/768/390/360 |
| `/servicios` | El enlace «Ver servicio →» de las 3 tarjetas navy usaba `--color-ink` (navy sobre navy, casi invisible) y el borde de la tarjeta estrella también era navy sobre navy. | `.svp-pri .go` pasa a `--color-grey-100` (hover `--color-accion-on-dark`); `.svp-pri.star` usa `--color-accion-on-dark`, sin reintroducir tokens de vino (contrato SDD-0686 3b-2c). | `...-estilos.test.ts` (tokens) y `...test.tsx` (markup); BEFORE/AFTER 1440/768/390 |
| `/servicios/{puerta-a-puerta,lcl,fcl,inspeccion}` | En móvil el sello circular absoluto tapaba el subtítulo del hero y la primera parada de la ruta; la pista de la ruta desbordaba (`scrollWidth 324 > 308` a 390) y recortaba la última etiqueta. Además `.f2route .seg.you` usaba `border-color: var(--color-ink)` sobre `--bg-sidebar` (navy sobre navy): los tramos sólidos quedaban invisibles. | Bajo 640 px el sello queda en flujo (`position: static`, margen izquierdo automático) y las paradas se comprimen por contenido con tipografía menor y conectores de 10 px; `.f2route .seg.you` usa `--color-accion-on-dark` (contraste >= 3:1 sobre `--color-ink`). | `...-estilos.test.ts` (media query, contraste de borde sobre fondo y texto; ausencia de `min-width: 56px`), `...test.tsx` (`FichaF2`), medición en navegador `laneSW === laneCW` a 390 y 360; BEFORE/AFTER final |
| `/llenado` | El párrafo del hero usaba `className="rp-body"` dentro de `.rp-hero-in`, añadiendo padding de 24 px y sangría; los tres rótulos `.rp-eyebrow` de la calculadora eran blancos sobre la card blanca (invisibles). | El párrafo del hero usa `<p>` (estilo de `.rp-hero-in > p`); `.rp-surface .rp-card .rp-eyebrow` usa `--color-grey-700`. | `...test.tsx` (rótulos) y `...-estilos.test.ts`; BEFORE/AFTER 390/360 |
| `/noticias` (estado vacío) | El icono de búsqueda quedaba alineado a la izquierda mientras el título y el texto iban centrados. | `.actual-empty > svg` es `display: block; margin: 0 auto`. | `...test.tsx` (estado vacío) y `...-estilos.test.ts`; BEFORE/AFTER 1440/768/390/360 |
| `/email/baja` (modo oscuro) | El eyebrow «No pudimos confirmar el enlace» usaba `--color-grey-700` (#333) sobre navy: contraste insuficiente en el tema oscuro. | `.email-baja-eyebrow` usa `--ink-soft`, que cambia con el tema. | `...test.tsx` (estado inválido) y `...-estilos.test.ts`; BEFORE/AFTER 390 |
| `/academia` | El hero decía «16 años de experiencia importando de China» fijo, en contradicción con el dato canónico (18 años en 2026) y con la regla de calcularlo con `aniosComercioChina()`. | El copy usa `aniosComercioChina()`. | `...test.tsx`; BEFORE/AFTER 1440/390 |
| `/nosotros` | El titular decía «Que importar…» sin tilde. | «Qué importar…». | `...test.tsx`; BEFORE/AFTER 390 |
| `Nav` móvil + FAB de WhatsApp | `.fab-stack` tenía `z-index: 100`, por encima del velo (60) y del drawer (70); el botón de WhatsApp tapaba el CTA «Entrar o crear cuenta» del menú abierto. | `.fab-stack` baja a `z-index: 40` (debajo de nav, velo y drawer). | `...-estilos.test.ts`; prueba de teclado/Escape existente `components/Nav.drawer-inert.test.tsx`; BEFORE/AFTER drawer 390 |
| `/m`, `/m/cn/login`, `/m/ve/login` | El layout móvil declaraba `maximumScale: 1` y `userScalable: false` (bloquea zoom, WCAG 1.4.4); pies y «Verificando» usaban blanco al 50 % (4,47:1 sobre el extremo claro del degradado). | Se eliminan `maximumScale` y `userScalable`; esos textos usan `--ink-side-soft`. | `...-estilos.test.ts`; `meta[name=viewport]` medido en navegador; BEFORE/AFTER 390 |
| `/` (cierre) | La nota `.final-mark` usaba crema al 60 % sobre el degradado navy (4,37:1 en el extremo claro). | Sube a 0,74 de opacidad. | `...-estilos.test.ts`; barrido de contraste en navegador |
| `/registro` | Los subtítulos de pasos inactivos usaban blanco al 50 % (4,47:1) en la columna navy. | Pasan a 65 % (75 % el paso activo). | `...-estilos.test.ts`; barrido de contraste |
| `/entrar` | El pie «DTDCARGO.COM · Portal del cliente» usaba blanco al 45 % (3,92:1). | Sube a 70 %. | `...-estilos.test.ts` (prueba específica de opacidad 0.70 y contraste resultado); barrido de contraste |
| Barrido final de contraste (`/tarifas`, `/academia`, `/entrar`, `/m/cn/login`) | Hallazgos residuales del barrido con fondos compuestos: textos `.calc-opt-*` a 4,11:1 sobre el tinte de la opción activa; chip «Gratis» verde a 4,33:1; eyebrow «La diferencia DTD» gris sobre navy a 3,09:1; párrafos de `/entrar` a 3,96:1 sobre glass; «中文» inactivo en `/m/cn/login` a 4,33:1. | `.calc-opt-*` y textos secundarios de `/entrar` a `--color-grey-700`; chip «Gratis» con borde de éxito y texto `--color-grey-700`; eyebrow de Academia en `--color-grey-100`; idioma inactivo de `/m/cn/login` en `--color-ink-side`. | `...-estilos.test.ts` (contraste borde/fondo y textos secundarios); logs `final-contrast-390.txt` y `final-contrast-1440.txt` sin hallazgos; BEFORE/AFTER final |

## No entra

- Cambiar consultas, contratos, permisos, RLS, RPC, server actions, migraciones ni
  comportamiento financiero.
- Rediseñar pantallas o introducir librerías nuevas.
- Aplicar migraciones o tocar producción.
- Añadir entrada de versionado diario (lo coordina Dirección al integrar).

## Reglas que se conservan

- BRAND.md: solo tokens y patrones existentes; azul de acción, vino de identidad,
  tinta para texto; nada de colores nuevos.
- La frontera público ↔ ERP se mantiene (no se importó nada de `@/lib/studio`,
  `@/lib/db` ni `@supabase/*` en público).
- El drawer móvil conserva su focus trap, Escape y retorno de foco; el cierre
  del FAB no cambia su comportamiento.
- Los estados autenticados del Portal y de `/m` no se declaran auditados
  visualmente: quedan documentados como NO DISPONIBLE. La cobertura autenticada
  de Portal y `/m` sigue **pendiente de preview sintético** y no se declara
  auditada ni terminada.

## Versionado diario

- `docs/actualizaciones/2026-12-23.json` incluye la versión **2026.12.23.2**
  de SDD-0741 / PR #939 y conserva la versión **2026.12.23.1** de SDD-0742 /
  PR #940 con sus siete cambios intactos; no se alteró `2026-12-22.json` ni
  otro día.
- `lib/studio/actualizaciones/registro.ts` importa el archivo del día.
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` valida el
  registro, las dos versiones del día y el contenido/PR de cada una.
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
  y `UltimasActualizaciones.test.tsx` localizan la cabecera del día y cada fila
  dentro del `tabpanel` por título, versión (`v2026.12.23.1` /
  `v2026.12.23.2`), PR (#940 / #939) y enlace de Studio cuando aplica.
- Estos archivos de `app/studio` se tocan solo por pedido explícito de
  Dirección para el versionado diario; no cambian comportamiento del Studio.

## Allowlist

- `app/globals.css`
- `app/recursos.css`
- `app/noticias/noticias.css`
- `app/email/baja/baja.css`
- `app/contacto/page.tsx`
- `app/llenado/page.tsx`
- `app/academia/page.tsx`
- `app/nosotros/page.tsx`
- `app/registro/RegisterForm.tsx`
- `app/entrar/EntrarForm.tsx`
- `app/m/layout.tsx`
- `app/m/cn/login/page.tsx`
- `app/m/ve/login/page.tsx`
- `app/__tests__/ui-publico-0741.test.tsx` (nuevo)
- `app/__tests__/ui-publico-0741-estilos.test.ts` (nuevo)
- `docs/specs/0741-ui-ux-publico-portal-movil/`
- `docs/specs/README.md`
- `.agents/handoffs/task_c41ad178e4cb.md`
- `docs/actualizaciones/2026-12-23.json`
- `lib/studio/actualizaciones/registro.ts`
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`

## Verificación

- `pnpm test app/__tests__/ui-publico-0741.test.tsx app/__tests__/ui-publico-0741-estilos.test.ts` - pasa (26 pruebas: 9 de markup/copy y 17 de estilos/contraste).
- Contrato SDD-0686 y pruebas relacionadas (`color-accion-fase3b2c-paginas-contract`, `Nav.drawer-inert`, `LlenadoCalculator.cifras`, `AvisoEntornoPrueba`, `noticias/__tests__/revalidate`, `entrar-dos-filas`, `register-error-summary`, `register-atribucion-oculta`, `FichaCuerpo.test`): pasan (11 archivos, 89 pruebas en la corrida focal).
- Pruebas de versionado (`actualizaciones.test.ts`, `UltimasActualizaciones.menu.test.tsx`, `UltimasActualizaciones.test.tsx`): pasan (3 archivos, 25 pruebas) con localizadores por fila y versión dentro del `tabpanel`.
- Barrido de overflow horizontal 1440/768/390/360 en las 29 rutas públicas y `/m`, `/m/cn/login`, `/m/ve/login`: sin desbordes; logs `final-overflow-{1440,768,390,360}.txt` guardados tras el último arreglo.
- Contraste medido en navegador (390 y 1440) y pruebas de contraste de texto/borde sobre fondo: sin hallazgos en `final-contrast-390.txt` y `final-contrast-1440.txt`; `/contacto` deja fuera del cálculo automático los textos sobre foto con scrim (8 nodos), revisados visualmente en las capturas.
- Evidencia AFTER recapturada tras el último arreglo en `...\ui0741-audit\after` (77 PNG: 19 rutas × 4 tamaños + drawer 390; las fichas muestran los tramos sólidos visibles). La evidencia anterior quedó apartada en `...\ui0741-audit\historico`.
- `pnpm docs:check`, `pnpm sdd:check`, ESLint focal y `pnpm typecheck`: resultados en el handoff.
- `pnpm build`, `pnpm verify`, e2e completos: NO EJECUTADO por instrucción de Dirección (turno acotado; CI y revisión independiente los cubren).

## Criterios de aceptación

1. Cada defecto de la tabla queda corregido sin cambiar comportamiento ni
   contratos de datos, con prueba determinista de regresión.
2. El inventario de rutas y los estados NO DISPONIBLE quedan documentados sin
   afirmar cobertura no recorrida.
3. No hay desborde horizontal en 1440, 768, 390 ni 360 en las rutas públicas
   auditadas.
4. Los contrastes corregidos cumplen AA en claro y oscuro.
5. ESLint focal, `pnpm typecheck`, `pnpm docs:check` y `pnpm sdd:check` pasan.
6. La PR conserva la rama hasta revisión de Dirección, sin merge ni publicación.
