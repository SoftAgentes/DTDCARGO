# Handoff — Studio · gate de vista del módulo en cada página que lee datos

- **Owner / sesión:** Worker (subagente) encargado por el Director (Dir_DTD), 2026-11-30.
- **Worktree:** `.claude/worktrees/agent-a26fb7f73d29ed8d9`
- **Rama:** `SoftAgentes/studio-gate-vista-en-paginas` (base `origin/main` en `c985dabc7`, sin fetch).
- **SDD:** sin número asignado. Para el Director: decidir si va con SDD propio o como adenda de SDD-0624 (que ya exige el gate propio a las páginas de dinero y solo-admin). Para quien ya tiene acceso al módulo no cambia nada.
- **Permisos del encargo:** implementar, probar por contrato y hacer commit. Sin push ni PR. Sin `pnpm install`, `verify`, build ni vitest (PC sin turno): la validación es el CI.

## OBJETIVO

Defensa en profundidad: cada página del Studio que lee datos comprueba ella misma el permiso de vista de su módulo (`requireModuleView`), además del layout. Mismo módulo y misma redirección que el layout (`/studio/dashboard?denied=<módulo>`).

## COMPLETADO

- Gate `await requireModuleView("<módulo del layout>")` al principio de 11 páginas, antes de cualquier lectura:
  - Leen con el cliente de servicio: `clientes/[markbox]` (`clients`), `tracking/[id]` (`tracking`), `bandeja` (`bandeja`), `debug` (`admin`).
  - Leen con el cliente de sesión datos de clientes, facturación o envíos: `cotizador/[code]` (`quotes`), `etiquetas` (`labels`), `ordenes-venta` (`sales-orders`), `ordenes-compra` (`purchase-orders`), `tracking/nuevo` (`tracking`), `ve` (`ve`), `cola-qr/[id]/imprimir` (`qrqueue`).
- No se tocaron consultas, permisos de rol, layouts ni lo que ve quien tiene acceso.
- Contrato nuevo `app/studio/(app)/__tests__/paginas-con-gate-de-vista.test.ts`: recorre todas las `page.tsx` de `app/studio/(app)/`, sigue sus imports estáticos de servidor y exige el gate del módulo del layout a toda página que llegue a `createAdminClient(`. Fija además las 7 páginas de sesión de arriba. Excepciones: lista vacía. Incluye piso (≥ 80 páginas, ≥ 10 con lectura de servicio, la ficha entre ellas), mutantes (ficha sin gate, gate comentado, otro módulo, página de ejemplo) y control de excepciones muertas.
- Prueba de comportamiento `app/studio/(app)/clientes/__tests__/ficha-gate-de-vista.test.tsx`: con el gate real sobre un doble de sesión, sin sesión, con rol `warehouse` o con membresía desactivada la página redirige y no se llaman `getClientByMarkbox` ni `createAdminClient`; con `commercial` pasa y consulta (control positivo).
- Dobles ajustados (no debilitados) porque la página ahora importa `requireModuleView`: `clientes/__tests__/ficha-cliente-page.test.tsx` y `tracking/nuevo/__tests__/ocultar-nombres-cn.test.tsx` agregan `requireModuleView` que deja pasar.

## INVENTARIO (105 `page.tsx` bajo `app/studio/(app)/`, medido en `c985dabc7`)

Clasificación por análisis estático de imports (archivos `"use client"`/`"use server"` no cuentan: no leen al renderizar).

**(a) Leía con cliente de servicio sin gate propio — 4, todas corregidas:** `bandeja`, `clientes/[markbox]`, `debug`, `tracking/[id]`. (`ordenes-compra` aparecía aquí por un import de un módulo que escribe; al revisarlo, lee solo con sesión: va en (b).)

**(b) Lee con cliente de sesión sin gate propio — 17:**
- Corregidas (clientes, facturación, envíos): `cola-qr/[id]/imprimir`, `cotizador/[code]`, `etiquetas`, `ordenes-compra`, `ordenes-venta`, `tracking/nuevo`, `ve`.
- Sin tocar: `calendario`, `naviera`, `operarios`, `servicios`, `marketing/noticias-web` (+ `publicadas`, `publicadas/[id]`, `retirar/[id]`); `dashboard` (lo ve todo rol, sin módulo); `legal/expediente/[code]` (su candado es la capacidad `view_defense_file`, excepción ya documentada en SDD-0624).

**Sin lecturas — 7:** `page.tsx` raíz, `resumen`, `ajustes`, `clientes/@ficha/page`, `clientes/@ficha/[...rest]`, `embarques/@ficha/page`, `embarques/@ficha/[...rest]` (devuelven `null` o redirigen).

**(c) Ya tenían gate propio — 77**, incluidas las rutas interceptadas `clientes/@ficha/(.)ficha/[markbox]` y `embarques/@ficha/(.)ficha-cliente/[markbox]`, y los alias `clientes/ficha/[markbox]` y `embarques/ficha-cliente/[markbox]`.

## PRUEBAS

| Comprobación | Estado |
|---|---|
| Lógica del contrato nuevo, ejecutada con Node 26 (`--experimental-strip-types`) y dobles de `vitest`/`moduleIdForPath` fuera del repo | PASÓ (6/6) |
| Mutante real: quitar el gate de `bandeja/page.tsx` hace fallar el contrato; restaurado | PASÓ |
| `vitest` del contrato, de la ficha y de los dobles ajustados | NO EJECUTADO (sin turno; lo corre el CI) |
| `pnpm verify` (lint, tipos, tests, build, gates) | NO EJECUTADO (sin turno; lo corre el CI) |
| `pnpm docs:check`, `pnpm sdd:check`, `pnpm governance:check` | NO EJECUTADO (sin `pnpm <script>` en esta PC) |

## PENDIENTES DE ESTA TAREA

- Leer el CI cuando el Director publique la rama.
- Decisión del Director: SDD propio o adenda de SDD-0624 (carril: con revisión previa, toca permisos).

## IMPACTO DOCUMENTAL

- Ninguno obligatorio. Si se elige adenda de SDD-0624, enlazar el contrato nuevo desde su spec.

## FUERA DE ALCANCE DETECTADO

- Las páginas (b) sin tocar siguen con el gate en su layout. Extender el gate propio a ellas es una decisión aparte.
