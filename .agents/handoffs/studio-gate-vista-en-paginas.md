# Handoff — Studio · gate de vista del módulo en cada página

- **Owner / sesión:** Worker (subagente) encargado por el Director (Dir_DTD), 2026-11-30.
- **Worktree:** `.claude/worktrees/agent-a26fb7f73d29ed8d9`
- **Rama:** `SoftAgentes/studio-gate-vista-en-paginas`
- **SDD:** adenda de la SDD-0624 (sección 5).
- **Carril:** con revisión previa.

## OBJETIVO

Defensa en profundidad: cada página del Studio comprueba el permiso de vista de su módulo, además del layout.

## COMPLETADO

Gate `await requireModuleView("<módulo>")` al inicio de 11 páginas, con el módulo que se pasa:

| Página | Módulo |
|---|---|
| `bandeja` | `bandeja` |
| `clientes/[markbox]` | `clients` |
| `debug` | `admin` |
| `cotizador/[code]` | `quotes` |
| `etiquetas` | `labels` |
| `ordenes-venta` | `sales-orders` |
| `ordenes-compra` | `purchase-orders` |
| `tracking/[id]` | `tracking` |
| `tracking/nuevo` | `tracking` |
| `ve` | `ve` |
| `cola-qr/[id]/imprimir` | `qrqueue` |

## PRUEBAS AÑADIDAS

- `app/studio/(app)/__tests__/paginas-con-gate-de-vista.test.ts`: contrato que recorre las `page.tsx` y exige el gate del módulo del layout; con piso, mutantes y control de excepciones muertas.
- `app/studio/(app)/clientes/__tests__/ficha-gate-de-vista.test.tsx`: comportamiento de la ficha con el gate real (sin sesión, rol `warehouse` y membresía desactivada redirigen; `commercial` pasa).
- Dobles ajustados en `clientes/__tests__/ficha-cliente-page.test.tsx` y `tracking/nuevo/__tests__/ocultar-nombres-cn.test.tsx`: agregan `requireModuleView` que deja pasar.

## COMPROBACIONES

| Comprobación | Estado |
|---|---|
| Contrato probado con node, fuera del repo | PASÓ |
| `vitest` | NO EJECUTADO |
| `pnpm verify` | NO EJECUTADO |

## IMPACTO DOCUMENTAL

- Adenda en `docs/specs/0624-endurecer-permisos-dinero/spec.md` (sección 5) y campo `updated` al 2026-11-30.
