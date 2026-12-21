---
sdd: "0722"
title: "Portal Soporte/Reclamos sin número de contenedor"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0101", "0147", "0549", "0719", "0721"]
confidencialidad: interno
---

# SDD-0722 — Portal Soporte/Reclamos sin número de contenedor

## Objetivo

Cerrar una fuga de privacidad del Portal: `listMyClaims` (`lib/portal/portal-claims.ts`) seleccionaba `container_code` y lo devolvía como `containerCode`, y `app/portal/(app)/soporte/page.tsx` lo pasaba —junto con el resto de la fila— al componente cliente `app/portal/(app)/reclamos/_components/PortalClaims.tsx`, de modo que el número de contenedor se serializaba al navegador del cliente aunque nunca se pintaba.

Con esta fase, Soporte/Reclamos deja de seleccionar y de devolver ese identificador: la respuesta no contiene el número de contenedor ni ningún otro identificador sensible del embarque (sello, buque, viaje, BL, booking, naviera).

## Contexto

El hallazgo lo registró SDD-0721 (§Alcance y hallazgo preexistente) como **fuera de alcance detectado**, pendiente de decisión del Director: `listMyClaims` selecciona `container_code`, Soporte lo pasa a `PortalClaims` y el identificador se serializa al navegador aunque no se pinte. Esta fase ejecuta esa decisión.

- `client_claims.container_code` es un identificador del embarque (número de contenedor, texto libre). No forma parte de lo que el cliente necesita ver en "Mis reclamos"/"Tus casos".
- La UI ya mostraba únicamente `code` (número del reclamo), `type`, `description`, `shipment_code` (envío propio del cliente) y `resolution_note`. `containerCode` no tenía ninguna ruta de render.
- Los demás identificadores sensibles (sello, buque, viaje, BL, booking, naviera) no existen en `client_claims` y por tanto nunca estuvieron en esta consulta; se fijan por prueba para que una regresión futura no los traiga.

## Decisión

- `listMyClaims` deja de seleccionar `container_code` y deja de mapearlo a `containerCode`.
- El tipo `PortalClaimRow` deja de declarar `containerCode`: el compilador (tsc) impide volver a usarlo en el cliente o en el servidor sin una corrección deliberada.
- No se sustituye por un identificador no sensible: la UI no lo requiere, así que se elimina del contrato.
- `shipment_code` se conserva: es la referencia del envío propio del cliente, se muestra a propósito en Soporte y en el detalle del caso, y no es un identificador sensible del embarque (SDD-0721 §Decisiones).

## Privacidad

- La respuesta de `listMyClaims` —lo único que `soporte/page.tsx` serializa hacia `PortalClaims`— no contiene `containerCode` ni ningún campo con número de contenedor, sello, buque, viaje, BL, booking o naviera.
- El contrato de claves del objeto devuelto queda acotado por whitelist en la prueba: `id, code, type, description, status, amountUsd, insured, shipmentCode, resolutionNote, createdAt`. Cualquier campo nuevo que se quiera devolver al cliente exige actualizar esa prueba.
- Sin principal Portal válido, `listMyClaims` sigue cortando antes de consultar y devuelve lista vacía.

## Allowlist

- `lib/portal/portal-claims.ts`
- `lib/portal/__tests__/portal-claims-privacy.test.ts`
- `app/portal/(app)/reclamos/_components/PortalClaims.test.tsx`
- `docs/specs/0722-portal-soporte-sin-contenedor/` y `docs/specs/README.md`
- `.agents/handoffs/0722-portal-soporte-sin-contenedor.md`

## Aceptación

1. `listMyClaims` no selecciona `container_code` ni lo devuelve como `containerCode`; el tipo `PortalClaimRow` no lo declara.
2. La respuesta de `listMyClaims` (que `soporte/page.tsx` pasa como props a `PortalClaims`) no contiene `containerCode` ni número de contenedor, sello, buque, viaje, BL, booking ni naviera, aunque la fila en base los tenga.
3. La UI de Soporte/Reclamos sigue funcionando: número del reclamo, tipo, descripción, envío propio, resolución y estados, sin el número de contenedor.
4. Pruebas focales (Vitest) y `tsc --noEmit` pasan; `docs:check`, `check-numbering`, ESLint focal y `git diff --check` pasan.
5. No se toca producción, no se aplican migraciones y no se fusiona: la PR queda para revisión/integración del Director.
