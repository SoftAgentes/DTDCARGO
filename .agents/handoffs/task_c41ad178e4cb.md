# Handoff · task_c41ad178e4cb · SDD-0741

- **Fecha:** 2026-12-23
- **Owner:** Worker UI/UX (`orca_session_id:009448cb-676b-456f-87ae-55a3ef6898e0`)
- **Task ID:** `task_c41ad178e4cb`
- **Worktree:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\ui0741`
- **Rama:** `codex/ui-ux-publico-portal-movil-0741`
- **Base:** `origin/main` = `d8ff5497ee438181e0bf4c8707827854b57046c5`
- **Spec:** `docs/specs/0741-ui-ux-publico-portal-movil/spec.md` (in-progress)
- **Estado de tarea:** lista para revisión (hallazgos de la revisión independiente corregidos; versión diaria 2026.12.23.2 registrada)

## OBJETIVO ORIGINAL

Chequeo general de UI/UX de la web pública, Portal (presentación) y móvil, corrigiendo
defectos gráficos reproducibles, con inventario, capturas BEFORE/AFTER en carpeta
privada fuera del repo, pruebas de regresión, SDD-0741 y PR. Sin merge, sin
publicación, sin migraciones y sin cambiar consultas, permisos ni contratos.

## COMPLETADO

- Inventario de 29 rutas públicas accesibles + `/m`, `/m/cn/login`, `/m/ve/login`
  auditado a 1440×900, 768×1024, 390×844 y 360×800, con capturas BEFORE/AFTER en
  `C:\Users\hailu\AppData\Local\Temp\opencode\ui0741-audit\{before,after}` (fuera
  del repo, sin PII).
- 14 defectos reproducidos y corregidos en la superficie asignada (detalle y
  evidencia en la spec):
  1. `/contacto`: pérdida de gutter horizontal en encabezado, canales y panel del
     formulario en móvil/tablet.
  2. `/servicios`: «Ver servicio →» navy sobre navy en tarjetas navy; borde de
     tarjeta estrella navy sobre navy.
  3. `/servicios/{puerta-a-puerta,lcl,fcl,inspeccion}`: sello absoluto tapaba el
     hero y la primera parada en móvil; pista de ruta desbordaba y recortaba la
     última etiqueta; tramos sólidos `.f2route .seg.you` navy sobre navy
     (invisibles) y ahora en `--color-accion-on-dark`.
  4. `/llenado`: `rp-body` en el párrafo del hero añadía sangría; eyebrows blancos
     sobre card blanca (invisibles).
  5. `/noticias`: icono del estado vacío alineado a la izquierda con texto centrado.
  6. `/email/baja`: eyebrow con `--color-grey-700` fijo, ilegible en tema oscuro.
  7. `/academia`: «16 años» fijo frente al dato canónico de `aniosComercioChina()`.
  8. `/nosotros`: «Que importar» sin tilde.
  9. `Nav` móvil + WhatsApp FAB: FAB con `z-index: 100` tapaba el CTA del drawer
     abierto (velo 60, drawer 70).
  10. `/m` y logins de operario: `maximumScale: 1` / `userScalable: false` bloqueaban
      zoom (WCAG 1.4.4); textos de pie y «Verificando» a blanco 50 % (4,47:1).
  11. `/`: `.final-mark` a crema 60 % (4,37:1 sobre el extremo claro del degradado).
  12. `/registro`: subtítulos de pasos inactivos a blanco 50 % (4,47:1).
  13. `/entrar`: pie «DTDCARGO.COM · Portal del cliente» a blanco 45 % (3,92:1).
  14. Barrido final de contraste (`/tarifas`, `/academia`, `/entrar`, `/m/cn/login`):
      `.calc-opt-*` 4,11:1 sobre tinte activo; chip «Gratis» 4,33:1; eyebrow
      «La diferencia DTD» 3,09:1; párrafos de `/entrar` 3,96:1 sobre glass;
      «中文» inactivo de `/m/cn/login` 4,33:1. Corregidos a tokens AA.
- Pruebas nuevas deterministas: `app/__tests__/ui-publico-0741.test.tsx` (9 pruebas)
  y `app/__tests__/ui-publico-0741-estilos.test.ts` (17 pruebas, incluidas la de
  contraste de borde sobre fondo, la opacidad 0.70 de `/entrar` y los contrastes
  residuales del barrido final).
- Barrido de overflow horizontal 1440/768/390/360 en 29 rutas públicas y `/m`,
  `/m/cn/login`, `/m/ve/login`: sin desbordes; logs `final-overflow-*` recapturados
  tras el último arreglo.
- Evidencia final recapturada en `...\ui0741-audit\after` (77 PNG, 19 rutas × 4
  tamaños + drawer 390) y logs `final-contrast-{390,1440}.txt` sin hallazgos
  (excepto los 8 nodos sobre foto con scrim de `/contacto`, revisados en captura).
  La evidencia anterior quedó apartada en `...\ui0741-audit\historico`.
- Spec creada y `docs/specs/README.md` regenerado; no se agregó entrada de
  versionado diario (lo coordina Dirección al integrar).
- Teclado verificado en drawer móvil: abre, mueve foco a «Cerrar menú», cierra con
  Escape y devuelve foco a «Abrir menú».
- Validación de `/registro` (paso 1): errores bajo los campos con `aria-invalid` y
  texto «Campo obligatorio» (sin cambios de comportamiento).
- Versionado diario: `docs/actualizaciones/2026-12-23.json` registra
  `2026.12.23.2` (SDD-0741 / PR #939) y conserva `2026.12.23.1` de #940;
  `lib/studio/actualizaciones/registro.ts` importa el día y las pruebas de
  módulo/menú/sección localizan cada fila dentro del `tabpanel` por versión
  (`v2026.12.23.1` / `v2026.12.23.2`), PR (#940 / #939) y enlace. No se tocó
  ningún otro día. Estos archivos de `app/studio` se editaron solo por pedido
  explícito de Dirección para el versionado.
- Cobertura autenticada de Portal y `/m`: **pendiente de preview sintético**;
  por ahora sigue **NO DISPONIBLE** y no se declara auditada.

## VALIDACIÓN

| Comprobación | Resultado | Observado |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | PASÓ | 817 paquetes reutilizados; lockfile congelado |
| `pnpm test app/__tests__/ui-publico-0741.test.tsx app/__tests__/ui-publico-0741-estilos.test.ts` | PASÓ | 2 archivos, 26 pruebas (9 markup/copy + 17 estilos/contraste) |
| Contrato SDD-0686 y pruebas relacionadas (`color-accion-fase3b2c-paginas-contract`, `Nav.drawer-inert`, `LlenadoCalculator.cifras`, `AvisoEntornoPrueba`, `noticias/revalidate`, `entrar-dos-filas`, `register-error-summary`, `register-atribucion-oculta`, `FichaCuerpo`) | PASÓ | 11 archivos, 89 pruebas en la corrida focal |
| Pruebas de versionado (`actualizaciones.test.ts`, `UltimasActualizaciones.menu.test.tsx`, `UltimasActualizaciones.test.tsx`) | PASÓ | 3 archivos, 25 pruebas; filas .1/.2 localizadas por versión y PR dentro del `tabpanel` |
| ESLint focal de los TSX/TS tocados | PASÓ | exit 0, sin avisos |
| `pnpm typecheck` | PASÓ | `tsc --noEmit` sin errores |
| `pnpm docs:index` / `pnpm docs:check` | PASÓ | índice con 722 specs sincronizado |
| `pnpm sdd:check` | PASÓ | numeración sin repetidos (choques históricos 0057/0058/… se conservan) |
| Overflows horizontales 1440/768/390/360 | PASÓ | 29 rutas públicas + `/m`, `/m/cn/login` y `/m/ve/login` por ancho; `scrollWidth === clientWidth`; logs `final-overflow-{1440,768,390,360}.txt` |
| Contraste medido en navegador (390 y 1440, fondos compuestos) | PASÓ | `final-contrast-390.txt` y `final-contrast-1440.txt` sin hallazgos; 8 nodos sobre foto con scrim de `/contacto` revisados en captura |
| `pnpm build` / `pnpm verify` / e2e completo | NO EJECUTADO | Instrucción de Dirección: no correr build ni verify completos; turno acotado a pruebas focales, lint focal, typecheck, docs:check y sdd:check |
| Portal autenticado y pantallas autenticadas de `/m` | NO DISPONIBLE | Sin Supabase local/sesión sintética; prohibido usar producción. No se afirma auditoría visual |
| Ruptura de textos/zoom en viewport real | NO DISPONIBLE | Verificado el cambio de metadatos `meta[name=viewport]` en `/m/cn/login` (`width=device-width, initial-scale=1, viewport-fit=cover`); no hay dispositivo físico en este turno |

## COMMITS

- `ec951fab6` - `fix(ui): SDD-0741 auditoría visual pública, Portal y móvil`: implementación, pruebas, spec, índice y handoff inicial.
- `eafb53a21` - `docs(ui): SDD-0741 registra PR #939 en el handoff`.
- `eaeb2df7a` - `fix(ui): SDD-0741 borde de tarjeta estrella en azul de accion`: ajuste para el contrato SDD-0686.
- `cb179fa0a` - `fix(ui): SDD-0741 corrige contraste y evidencia de revision`: `.f2route .seg.you`, pruebas de contraste borde/fondo y opacidad 0.70, barrido final y contraste residual.
- Commit que contiene esta actualización: `fix(ui): SDD-0741 registra version diaria 2026.12.23.2` (entrada diaria `.2` conservando `.1` de #940, registro, pruebas de módulo/menú/sección, spec y handoff).

## PR / BRANCH

- Rama: `codex/ui-ux-publico-portal-movil-0741`
- Worktree: `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\ui0741`
- PR: https://github.com/SoftAgentes/DTDCARGO/pull/939 (base `main`; se marca lista al publicar esta actualización)

## PENDIENTES DE ESTA TAREA

- Revisión independiente y asignación de versión diaria por Dirección.
- Integración de la PR por Dirección (este Worker no fusiona ni publica).
- `pnpm build` / `pnpm verify` / e2e completos quedan para CI o para el turno
  que Dirección asigne.

## FUERA DE ALCANCE DETECTADO

- Ninguno confirmado en esta pasada. No se editaron `app/studio`,
  `app/studio/_components`, rutas de operaciones/finanzas, lógica de negocio,
  permisos, RLS, RPC, migraciones ni consultas.
- Los módulos autenticados del Portal y de `/m` no se auditaron visualmente por
  falta de entorno local con datos sintéticos; quedan como NO DISPONIBLE.

## HANDOFF AL DIRECTOR

- Revisar diff y allowlist de SDD-0741; asignar entrada de versionado diario y
  correlativo al integrar.
- La rama se publica según autorización del encargo; la PR queda para revisión.
- Sin sesiones consumidoras en este worktree; claim liberado al terminar.
