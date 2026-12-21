---
sdd: "0724"
title: "Retiro del indicador de Conversaciones del topbar (código muerto tras la PR #911)"
status: done
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0148", "0585", "0622", "0718"]
confidencialidad: interno
---

# SDD-0724 — Retiro del indicador de Conversaciones del topbar

## Objetivo

Retirar el código muerto del indicador de Conversaciones que quedó sin consumidor
tras la PR #911 (SDD-0718, centralización del CRM y reorganización de Operación).
El badge del topbar (`ConversationsIndicator`) y su query
(`listUnreadConversationsForBadge`) ya no se montan en ninguna pantalla del Studio.

## Contexto

- SDD-0148 introdujo el badge del topbar `ConversationsIndicator` y la query
  `listUnreadConversationsForBadge` como la señal in-app de mensajes sin leer del
  portal, siempre visible en cada pantalla del ERP.
- La PR #911 (SDD-0718) retiró el punto de montaje en la barra superior; la señal
  de no-leídas pasó al badge de la bandeja del sidebar (`BandejaBadge`, SDD-0585).
  El componente, su prueba y la query quedaron sin consumidor.
- La señal in-app de no-leídas no desaparece: sigue viva en la bandeja de
  Conversaciones (KPI «sin leer» de `computeConversationKpis`) y en el badge del
  sidebar.

## Evidencia de no uso (medida el 2026-12-21 sobre `origin/main` `9d35851e5`)

- `ConversationsIndicator`: sin importadores en el árbol. Las únicas referencias
  son el propio archivo, su prueba y menciones históricas en specs (0148, 0603,
  0686, 0707) y handoffs.
- `listUnreadConversationsForBadge`: sin llamadores. Las referencias restantes son
  documentación histórica (spec 0622 y un handoff de su implementación).
- La clase CSS `.studio-contador-icono` NO se retira: la sigue usando
  `NotificationBell.tsx:220`.

## Cambios

1. Eliminar `app/studio/(app)/_components/ConversationsIndicator.tsx`.
2. Eliminar su prueba `app/studio/(app)/_components/__tests__/contador-icono.test.tsx`.
3. Eliminar `listUnreadConversationsForBadge` de
   `lib/studio/conversaciones/conversations-queries.ts` y devolver el docstring de
   `listConversations` a su lugar (quedó huérfano cuando la query se insertó entre
   el comentario y la función).
4. Actualizar el comentario de `lib/studio/conversation-inbound-notify.ts` que
   citaba el badge del topbar como la señal in-app vigente.

## Aceptación

1. Cero importadores o llamadores de `ConversationsIndicator` y de
   `listUnreadConversationsForBadge` en el árbol.
2. `conversation-inbound-notify.ts` no presenta el badge del topbar como señal
   in-app vigente.
3. `tsc --noEmit`, ESLint y Vitest focales, `pnpm docs:check`, `pnpm sdd:check` y
   `git diff --check` en verde.
