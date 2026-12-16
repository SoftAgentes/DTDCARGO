# Recuperación de Studio con cuentas fuera de la primera página

## OBJETIVO ORIGINAL

- Owner y sesión: Worker `worker-recuperacion-paginacion-0252`.
- Aislamiento: worktree `DTD-worktrees/studio-recuperacion-paginacion-0252`, rama `codex/studio-recuperacion-paginacion-0252`, base `519d822c3fbc2cd2aef8b152d182dbf643b73c3e`.
- SDD-0252. Corregir la búsqueda de recuperación cuando la cuenta está fuera de la primera página de Auth.
- Aceptación: comparación exacta del correo normalizado, paginación finita sobre casos sintéticos y conservación de membresía activa, límite por IP, respuesta genérica y destino del correo. Dependencia: contrato de paginación del SDK Supabase y del servicio de Auth.
- Permisos: implementación, pruebas locales y commit. El Director coordina PR, merge y publicación.

## COMPLETADO

- La acción revisa páginas de 200 cuentas y acota el recorrido con el total que informa la primera página. Usa su propio contador porque `@supabase/auth-js` 2.119.0 puede truncar los números de página que analiza de la cabecera `Link`. El contrato de Auth v2.197.0 devuelve el total y los enlaces de paginación.
- Se conserva la coincidencia exacta de correo normalizado, la membresía activa, el límite por origen, el acuse genérico y la emisión a la dirección de la cuenta encontrada.
- La [adenda de la SDD-0252](../../docs/specs/0252-cierre-roles-permisos/spec.md#adenda-de-ejecución--búsqueda-de-la-cuenta-en-auth) deja la allowlist de cuatro rutas y el comportamiento de la búsqueda.

## VALIDACIÓN

- **PASÓ** Vitest con 24 pruebas en dos suites, 14 de la acción y 10 del proxy. Incluye cuentas sintéticas en las páginas 2 y 10, coincidencia exacta, corte por total inicial y acuse genérico ante página vacía, error o excepción.
- **PASÓ** control causal. Contra la acción anterior fallaron las dos regresiones de páginas 2 y 10. Se restauraron los bytes del candidato y ambas volvieron a pasar con la suite focal completa.
- **PASÓ** ESLint focal, documentación, gobernanza y `git diff --check`.
- **NO EJECUTADO** `pnpm verify` completo en este corte focal. El CI oficial queda en el carril del Director.

## COMMITS

Commit selectivo de acción, regresiones, adenda y handoff.

## PR / BRANCH

`codex/studio-recuperacion-paginacion-0252`, candidato local.

## PENDIENTES DE ESTA TAREA

Revisión independiente y validación en CI sobre la cabeza publicada por el Director.

## FUERA DE ALCANCE DETECTADO

Solicitudes reales de recuperación, entrega de correo y acceso a cuentas reales. Las regresiones se ejecutaron con Auth, base y envío simulados.

## HANDOFF AL DIRECTOR

Revisar la comparación exacta y la terminación de la paginación, abrir la PR y verificar el CI en el SHA de revisión. Este cambio no incorpora migraciones.
