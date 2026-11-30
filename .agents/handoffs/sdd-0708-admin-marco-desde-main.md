# Handoff — SDD-0708 · corte 17: secciones de Admin en marco estrecho

- **Owner:** Worker (Claude) para Dir_DTD · **Rama:** `SoftAgentes/0708-admin-marco-desde-main`
- **Base:** `095d65206` (#828, base de paneles, sin fusionar). Sin push ni PR.
- **Origen:** cadena `fc36b40c5..5227e7bb2`, commits `53f453804`, `533e93240`, `a6ac1ea39`, `92f9be00b`.

## Hecho

- Se trajeron `admin/layout.tsx`, `admin/AdminFrame.module.css` (nuevo, sin BOM) y `admin/_components/AdminNav.tsx` con su
  contenido final de la cadena. Los tres estaban idénticos entre `fc36b40c5` y la base, así que se aplicaron enteros.
- Spec 0708: sección 9 «Corte desde main» con la allowlist.

## Sin cambio frente a la base

- Catálogo y gates de secciones (`admin-sections.ts`), `isSuperadmin`, rutas, acciones de servidor. La cadena no cambia
  visibilidad ni permisos en estos archivos.

## Pruebas

- NO EJECUTADO (PC con poca memoria, sin turno): verify, vitest, build. Validación: CI.
- Por lectura: `admin-sections.test.ts` solo mide el catálogo; nada más importa `AdminNav`, el layout o el CSS.

## Riesgos para el CI

- Sin prueba unitaria del botón «Secciones» ni del `ResizeObserver` (jsdom no lo implementa; en SSR no corre). Si algún
  test renderiza `AdminNav` en jsdom a futuro, necesitará un stub de `ResizeObserver`.
- Falta `/ui-check` con capturas en marco estrecho (claro/oscuro).

## FUERA DE ALCANCE DETECTADO

- Las adendas de F9 de la cadena sobre el marco estrecho no se trajeron (bitácora, no spec).
