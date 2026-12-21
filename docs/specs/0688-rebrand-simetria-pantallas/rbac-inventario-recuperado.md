# SDD-0688 · recuperación focal del inventario RBAC

Fecha: 2026-11-28. Task: task_47b112c493da. Base: a49fd3a89d61f3bb201fa1ee94ec2ce703f6a2d4.

## Alcance y evidencia estática

Se recupera únicamente el blob `487cd426c` de `lib/studio/rbac-actions-guard.test.ts` en 78df31788ae6e8c37bd520b7fbcb9473f92a4d2f. El diff cambia expectativas y sus comentarios: 89 → 90 archivos, 61 exactos conservados, 28 → 29 con prefijo y 506 → 507 acciones. Se conservan íntegros el veredicto individual, EXCEPCIONES (27), DEUDA (0), huérfanas y motivos.

El cotejo de `git ls-tree` y declaraciones async exportadas mediante el AST TypeScript entre main histórico 89f2694d y la base encontró exactamente un archivo añadido y ninguna eliminación: `tracking/[id]/datos-lectura-actions.ts`; la única identidad de acción añadida es `tracking/[id]/datos-lectura-actions.ts::leerDatosEnvio` (506 → 507). No se equipara un conteo con identidad. Scanner y enumerador no difieren entre esas referencias. Inventarios completos locales: `%TEMP%/0688-rbac-identidades.json`.

El lector actual y el histórico tienen el mismo blob `d858bc0de1f0a4d05247e363c65332182fc27f6e`. En sus líneas 28–30, `moduleViewDenial` y `moduleEditGate` de Tracking rechazan antes del primer acceso `.from("user_tenants")` de las líneas 32–38. El gate exige ok, tenant y usuario; la membresía filtra tenant, usuario y disabled_at, y comprueba rol. La lectura posterior limita columnas, tenant, id y deleted_at. No hay escrituras. Esta es evidencia de código y no una auditoría de producción.

## Validación y dependencia física

Recibida cesión física msg_e02ac7ec17c6 de Acceso público ctx_f46aa4dc40d3: commit 120bd0f9ea8ab2ffc399ef1b2b0f19d9aa4eb9ae y cierre.json conservado como relevo-acceso.json en la evidencia local. Preflight confirmó ausencia de runners Vitest/Playwright y procesos 42732/28764, y puerto 8782 sin listener; claim propio comprobado.

Proveedor efectivo: node_modules ya disponible en el hijo, con lock instalado node_modules/.pnpm/lock.yaml idéntico al lock de la base (blob b9c6a69d85c66a8c8a831d89d2ed6fe8ed86a1d0), Vitest 5.1.0 y TypeScript 6.0.3. El intento de junction al principal fue rechazado por existir la carpeta; no se sustituyó ni instaló nada. El lock instalado del principal difiere y no se usó para la corrida. Sin copiar entornos.

PASÓ: node node_modules/vitest/vitest.mjs run lib/studio/rbac-actions-guard.test.ts lib/studio/__tests__/rbac-action-scan.test.ts app/studio/(app)/tracking/[id]/__tests__/datos-lectura-actions.test.ts --maxWorkers=1 --reporter=default: 3 archivos, 583/583 pruebas (512 guard, 51 scanner, 20 lector), exit 0, 4.00 s. El scanner canónico confirmó también las identidades completas 89/506 y 90/507; el lector está gateado, sin escrituras.

Evidencia local durable: %LOCALAPPDATA%/DTD-rebrand-evidencia/task_47b112c493da/, con vitest.log, identidades.json, identidades-scanner.json, relevo-acceso.json y copias de fixtures negativos/scanner y lector ficticio. Los negativos cubren guard tardío, condicional, en otra acción, ausencia de guard y escritura con solo vista; el lector cubre denegación de acceso, contexto, tenant y privacidad usando datos ficticios.

PASÓ git diff --check. NO EJECUTADO verify global/build: ajuste exclusivo de expectativas, corrida limitada por encargo; el verify original y sus fallos de plataforma pertenecen al verificador original.

No cambia lector, producto, configuración global, DB ni servicios. No autoriza push, PR, integración ni despliegue. No cierra el SDD global.
