# Handoff · task_c41ad178e4cb · SDD-0741

- **Fecha:** 2026-12-23
- **Owner:** Worker UI/UX (`orca_session_id:009448cb-676b-456f-87ae-55a3ef6898e0`)
- **Task ID:** `task_c41ad178e4cb`
- **Worktree:** `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\ui0741`
- **Rama:** `codex/ui-ux-publico-portal-movil-0741`
- **Base:** `origin/main` = `d8ff5497ee438181e0bf4c8707827854b57046c5`
- **Spec:** `docs/specs/0741-ui-ux-publico-portal-movil/spec.md` (in-progress)
- **Estado de tarea:** lista para revisión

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
- 15 defectos reproducidos y corregidos en la superficie asignada (detalle y
  evidencia en la spec):
  1. `/contacto`: pérdida de gutter horizontal en encabezado, canales y panel del
     formulario en móvil/tablet.
  2. `/servicios`: «Ver servicio →» navy sobre navy en tarjetas navy; borde de
     tarjeta estrella navy sobre navy.
  3. `/servicios/{puerta-a-puerta,lcl,fcl,inspeccion}`: sello absoluto tapaba el
     hero y la primera parada en móvil; pista de ruta desbordaba y recortaba la
     última etiqueta.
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
- Pruebas nuevas deterministas: `app/__tests__/ui-publico-0741.test.tsx` (9 pruebas)
  y `app/__tests__/ui-publico-0741-estilos.test.ts` (10 pruebas).
- Barrido de overflow horizontal 1440/768/390/360 en 29 rutas públicas: sin desbordes.
- Spec creada y `docs/specs/README.md` regenerado; no se agregó entrada de
  versionado diario (lo coordina Dirección al integrar).
- Teclado verificado en drawer móvil: abre, mueve foco a «Cerrar menú», cierra con
  Escape y devuelve foco a «Abrir menú».
- Validación de `/registro` (paso 1): errores bajo los campos con `aria-invalid` y
  texto «Campo obligatorio» (sin cambios de comportamiento).

## VALIDACIÓN

| Comprobación | Resultado | Observado |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | PASÓ | 817 paquetes reutilizados; lockfile congelado |
| `pnpm test app/__tests__/ui-publico-0741.test.tsx app/__tests__/ui-publico-0741-estilos.test.ts` | PASÓ | 2 archivos, 22 pruebas |
| Pruebas relacionadas (`Nav.drawer-inert`, `LlenadoCalculator.cifras`, `AvisoEntornoPrueba`, `noticias/revalidate`, `entrar-dos-filas`, `register-error-summary`, `register-atribucion-oculta`, `FichaCuerpo`) | PASÓ | 10 archivos, 69 pruebas |
| ESLint focal de los TSX/TS tocados | PASÓ | exit 0, sin avisos |
| `pnpm typecheck` | PASÓ | `tsc --noEmit` sin errores |
| `pnpm docs:index` / `pnpm docs:check` | PASÓ | índice con 722 specs sincronizado |
| `pnpm sdd:check` | PASÓ | numeración sin repetidos (choques históricos 0057/0058/… se conservan) |
| Overflows horizontales 1440/768/390/360 | PASÓ | 29 rutas por ancho, `scrollWidth === clientWidth`; `f2route .lane` 308/308 y 278/278 |
| Contraste medido en navegador (390, claro/oscuro según tema) | PASÓ | hallazgos corregidos; barrido final sin pendientes en rutas auditadas |
| `pnpm build` / `pnpm verify` / e2e completo | NO EJECUTADO | Instrucción de Dirección: no correr build ni verify completos; turno acotado a pruebas focales, lint focal, typecheck, docs:check y sdd:check |
| Portal autenticado y pantallas autenticadas de `/m` | NO DISPONIBLE | Sin Supabase local/sesión sintética; prohibido usar producción. No se afirma auditoría visual |
| Ruptura de textos/zoom en viewport real | NO DISPONIBLE | Verificado el cambio de metadatos `meta[name=viewport]` en `/m/cn/login` (`width=device-width, initial-scale=1, viewport-fit=cover`); no hay dispositivo físico en este turno |

## COMMITS

- `ec951fab6` — `fix(ui): SDD-0741 auditoría visual pública, Portal y móvil`: implementación, pruebas, spec, índice y handoff inicial.
- Commit que contiene esta actualización: `docs(ui): SDD-0741 registra PR #939 en el handoff`.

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
