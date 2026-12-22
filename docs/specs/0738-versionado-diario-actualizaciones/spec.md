---
sdd: "0738"
title: "Versionado diario y últimas actualizaciones en Mi perfil"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-22
updated: 2026-12-22
supersedes: null
superseded_by: null
related: ["0034", "0688"]
confidencialidad: interno
---

# SDD-0738 - Versionado diario y últimas actualizaciones

## Objetivo

Que cada día de trabajo del ERP Studio quede registrado como una versión con
los cambios implementados y que los usuarios del Studio puedan verlos en su
perfil, en la sección **Últimas actualizaciones**, agrupados por día y por tipo
(nueva funcionalidad, mejora, corrección), con enlace a la pantalla del módulo
y a la PR cuando aplique.

## Esquema de versión diaria y archivo de cambios

- **Versión diaria:** `AAAA.MM.DD.N`, por ejemplo `2026.12.22.1`. El sufijo `N`
  empieza en 1 y sube si el mismo día queda más de una versión.
- **Archivo:** un JSON por día en `docs/actualizaciones/AAAA-MM-DD.json`:

  ```json
  {
    "fecha": "2026-12-22",
    "versiones": [
      {
        "version": "2026.12.22.1",
        "fecha": "2026-12-22",
        "cambios": [
          {
            "titulo": "Título corto",
            "descripcion": "Qué cambió para quien usa el Studio.",
            "tipo": "nueva-funcionalidad",
            "modulo": "Mi perfil",
            "enlace": "/studio/dashboard",
            "pr": "https://github.com/SoftAgentes/DTDCARGO/pull/930"
          }
        ]
      }
    ]
  }
  ```

- **Tipos:** `nueva-funcionalidad` (Nueva funcionalidad), `mejora` (Mejora) y
  `correccion` (Corrección).
- **Validación** (`lib/studio/actualizaciones/parse.ts`): fecha real
  `AAAA-MM-DD`; el nombre del archivo debe ser exactamente `AAAA-MM-DD.json`
  (con esa fecha); versión con la fecha del día y sin repetirse; título,
  descripción y módulo no vacíos; tipo del catálogo; enlace solo ruta interna
  (`/…`, nunca `//host` ni URL externa) o `null`, normalizando las barras
  invertidas (`\` → `/`) y rechazando cualquier resultado con doble barra al
  inicio (`/\host` no pasa porque el navegador lo vuelve `//host`); PR solo
  `https://github.com/SoftAgentes/DTDCARGO/pull/<número>` o `null`. Un archivo
  inválido se ignora con aviso en consola sin tumbar la vista.
- **Registro:** `lib/studio/actualizaciones/registro.ts` importa cada JSON
  estáticamente para que viaje en el bundle del servidor. `.dockerignore` deja
  pasar solo `docs/actualizaciones/**/*.json`, porque el resto de `docs/` no va
  a la imagen de producción.

## Vista «Últimas actualizaciones»

- Vive en el `ProfileModal` existente (Studio no tiene página propia de perfil)
  como cuarta pestaña, **Últimas actualizaciones**, y también se abre desde el
  menú del usuario en la barra superior (`StudioTopbar`).
- `app/studio/(app)/layout.tsx` lee las actualizaciones en servidor con
  `leerActualizaciones()` y las pasa en `ProfileModalInitialData.actualizaciones`.
- `UltimasActualizaciones` (solo lectura) muestra:
  - días de más reciente a más antiguo, con fecha legible en español
    (`Intl.DateTimeFormat("es-VE", { timeZone: "UTC" })`);
  - las versiones del día (`v2026.12.22.1`), y la versión por cambio cuando el
    día tiene más de una;
  - grupos por tipo en orden nueva funcionalidad, mejora y corrección, solo si
    tienen cambios;
  - por cambio: título, descripción corta, módulo, enlace «Abrir en el Studio»
    si hay ruta y «Ver PR #N» si hay PR;
  - estado vacío claro si todavía no hay entradas.
- Copy en español venezolano neutro, con tuteo. Tokens del Studio (`--ink`,
  `--ink-soft`, `--bg-elevated`, `--border`, `--accion-text`, `--f-mono`) y
  `Badge` canónico para el tipo de cambio. La pestaña usa el contrato de
  pestañas del Studio (`.studio-tabs` / `.studio-tab`).
- Sin datos personales ni escritura en base de datos: el dato viene del repo.

## Proceso por PR

Documentado en `AGENTS.md` § Versionado diario y últimas actualizaciones:

1. Cada PR con cambio visible crea o edita `docs/actualizaciones/AAAA-MM-DD.json`
   y suma su versión o cambio antes del handoff.
2. Si el archivo del día es nuevo, agrega el import en
   `lib/studio/actualizaciones/registro.ts`.
3. Completa `pr` con la URL de la PR en la misma rama antes de pedir revisión.
4. El handoff de cada tarea registra la versión y el archivo tocado
   (obligatorio).

Primera entrada real: `docs/actualizaciones/2026-12-22.json`, versión
`2026.12.22.1`, con los cambios de esta tarea (vista de últimas actualizaciones
y versión diaria). No se inventan cambios de días anteriores.

PR de la implementación: https://github.com/SoftAgentes/DTDCARGO/pull/933

## Correcciones de la revisión independiente

- Se incorporó `origin/main` (merge con SDD-0735 del botón + de acciones
  rápidas) y se regeneró `docs/specs/README.md` con `pnpm docs:index`: quedan
  las 716 specs vigentes, incluida la 0735.
- `parse.ts`: el nombre del archivo debe ser exactamente `AAAA-MM-DD.json` (se
  rechaza cualquier otro nombre o extensión) y los enlaces internos se
  normalizan convirtiendo `\` en `/` y rechazando doble barra al inicio
  (`//host`, `/\host`, `\/host`, etc.). Pruebas nuevas para ambos casos.
- `ProfileModal`: las pestañas ahora tienen `aria-controls`, `id`, un solo tab
  stop y navegación con flechas/Home/End; el contenido activo es
  `role="tabpanel"` con `aria-labelledby`. Se agregó la prueba de clic en
  «Últimas actualizaciones» del menú del usuario que abre el `ProfileModal` en
  esa pestaña.

## Datos y privacidad

- No se leen ni escriben filas de negocio ni datos personales. La vista usa
  archivos versionados del repositorio y datos ya cargados en la sesión del
  Studio.

## Allowlist exacta

- `AGENTS.md`
- `.dockerignore`
- `docs/actualizaciones/2026-12-22.json`
- `lib/studio/actualizaciones/types.ts`
- `lib/studio/actualizaciones/parse.ts`
- `lib/studio/actualizaciones/agrupar.ts`
- `lib/studio/actualizaciones/formato.ts`
- `lib/studio/actualizaciones/registro.ts`
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
- `app/studio/_components/wiring/UltimasActualizaciones.tsx`
- `app/studio/_components/wiring/ProfileModal.tsx`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`
- `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
- `app/studio/(app)/layout.tsx`
- `app/studio/(app)/_components/StudioTopbar.tsx`
- `lib/i18n/es-VE/chrome.ts`
- `lib/i18n/zh-CN/chrome.ts`
- `docs/specs/0738-versionado-diario-actualizaciones/spec.md`
- `docs/specs/README.md`
- `.agents/handoffs/versionado-diario-actualizaciones-0738.md`

## Aceptación

1. Existe un esquema de versión diaria `AAAA.MM.DD.N` y un JSON por día en
   `docs/actualizaciones/` con versión, fecha y cambios (título, descripción
   corta, tipo, módulo, enlace y PR), documentado en `AGENTS.md`.
2. Mi perfil muestra la sección **Últimas actualizaciones** agrupada por día y
   por tipo, con versión, fecha, enlaces a pantalla y PR, en español
   venezolano neutro y accesible.
3. La primera entrada real es la de hoy (versión `2026.12.22.1`) con los
   cambios de esta tarea, sin inventar días anteriores; el handoff explica cómo
   agregar las siguientes.
4. Hay pruebas del parseo, la agrupación por día/tipo, la vista y la integración
   con el perfil, usando también los archivos reales del repositorio.
5. ESLint y `tsc` de lo tocado, `pnpm docs:check` y `pnpm sdd:check` pasan;
   `docs/specs/README.md` queda regenerado con `pnpm docs:index`.

## Evidencia de validación

- `origin/main` (a8a66a865, incluye SDD-0735) incorporado con merge limpio;
  `docs/specs/README.md` regenerado → PASÓ (716 specs, 22 huecos; aparece la
  0735).
- Pruebas nuevas de la vista y del versionado (3 archivos: `actualizaciones.test.ts`,
  `UltimasActualizaciones.test.tsx` y `UltimasActualizaciones.menu.test.tsx`) →
  PASÓ (24/24). Incluyen parseo, nombre de archivo exacto, normalización de
  enlaces, agrupación por día/tipo, vista, pestaña de perfil y clic en el menú
  del usuario.
- Pruebas de contrato y chrome relacionadas (9 archivos, 94/94) → PASÓ.
- ESLint de archivos tocados → PASÓ (exit 0).
- `pnpm typecheck` → PASÓ.
- `pnpm docs:index` / `pnpm docs:check` → PASÓ (716 specs).
- `pnpm sdd:check` → PASÓ.
- `pnpm governance:check` y `pnpm components:check` → PASÓ.
- `git diff --check` → PASÓ.
- No se ejecutó `pnpm verify` completo (fuera del encargo).

## Fuera de alcance detectado

- Cargar cambios históricos anteriores a esta tarea: no se inventan entradas
  retroactivas.
- Filtros o búsqueda dentro de Últimas actualizaciones y notificación de «no
  leíste la última versión»: no pedidos.
- Fusionar o publicar: a cargo del Director.
