# Verificación local de composición SDD-0688

Owner y sesión: 99f3bf3b-4224-4375-a12b-506878bb35cd. Task task_4e72eb4a1a83, dispatch ctx_1217325e2b5a.
Rama propia: SoftAgentes/f9-verify-composicion-3e6519a0. Base probada: 3e6519a01f889a5986cabfefc2cfdcf8d0cadabd. Guard y claim comprobados antes de escribir. Árbol inicialmente limpio.

OBJETIVO ORIGINAL: medir el gate global local sin incorporar cambios posteriores ni modificar producto, tests, Clarity o autoridad F9. Sin push, PR, merge, deploy, VPS, ledger ni servicios externos.

Evidencia externa: %LOCALAPPDATA%/DTD-rebrand-evidencia/task_4e72eb4a1a83 (verify.log, resultado.json, locks.json, versions.txt, preflight.json, recibo.txt, divergencia.txt).

Preparación: tres locks idénticos al proveedor rebrand-qa-gate-reparado: pnpm-lock.yaml, skills-lock.json y supabase/migrations.lock.json. También package.json y pnpm-workspace.yaml coinciden. Sin instalación; node_modules propio con enlaces a paquetes existentes, excluidas cachés .vite y .cache del proveedor. Next 16.4.6, React 19.3.1, TypeScript 6.0.3, Vitest 5.1.0, Playwright 1.65.1, ESLint 9.39.5 y Node 24.22.1. Una consulta adicional de vite/package.json no resolvió porque Vite no es dependencia directa; no se usó como requisito ni prueba de ausencia de Vitest.

Turno recibido directamente de Ciudades, msg_43d3271f0b27: cierre 2026-11-27T22:58:14.1328607-04:00, tab cerrado con closed true, servidor PID 11968 ausente. Preflight propio 22:58:50: PID ausente, cero corredores propios y 9231 MB libres. Docker 29.9.3 responde; postgres:17 ya disponible. No se levantan servicios compartidos.

VALIDACIÓN: entry canónico node scripts/verify.mjs. Entorno sin .env y sin variables de credenciales de Supabase/DB/servicios; ledger debe omitir por falta de URL/key antes de consultar red. VERIFY_SKIP_EDGE=1 evita adquisición de Deno/imports externos, omisión explícita por alcance local. E2E_WORKERS=1; NEXT_TELEMETRY_DISABLED=1. Resultados finales pendientes de completar al terminar el proceso real.

F9: el contrato operativo scripts/tests/higiene-estilos.node.mjs exige cero residuales y ninguna obligación pendiente. Primera causa comprobada: 88 ocurrencias/86 firmas, 0 créditos, obligaciones globalsearch.dos-anclas y carga.srOnly PENDIENTE por EVIDENCIA_REVISADA_AUSENTE. El ensayo 76/12 no es catálogo operativo ni permiso para activar créditos o deuda. No se cambia su autoridad.

Recomendación provisional por fase: (1) mantener la composición fuera de integración mientras el gate global falle; (2) preparar un primer corte pequeño de presentación en rama nueva desde main, con dependencias explícitas y sin trasladar los 819 commits en bloque; (3) validar el SHA compuesto de ese corte con verify, revisión del carril aplicable y bancos focales de sus consumidores. La divergencia comprobada main...HEAD es 72/819 y 1149 archivos: este resultado no cubre una extracción ni una mezcla futura. F9 exige resolver/revisar los residuales y obligaciones o una decisión explícita de autoridad; el ensayo no suple esa decisión. Publicación conserva su autorización independiente.

Impacto documental: solo este handoff; SDD general permanece abierta. Sin cambios canónicos de producto.

COMMITS: pendiente del cierre documental. PR / BRANCH: sin PR ni publicación.
PENDIENTES DE ESTA TAREA: completar tabla y veredicto literal, duraciones, cierre de procesos y relevo a ctx_779c2ce79c95 y Dirección.
FUERA DE ALCANCE DETECTADO: correcciones de producto/instrumentos versionados requieren tarea propia; no se debilitan tests.
HANDOFF AL DIRECTOR: resultado final abajo; este apartado sustituye los estados provisionales anteriores.

## COMPLETADO y VALIDACIÓN final

La corrida canónica completa terminó exit 1, del 2026-11-27 22:59:05.8668375-04:00 al 2026-11-28 00:21:53.5871889-04:00: 4967,72 s (82 min 47,72 s). Corrieron 15 de 17 pasos. Veredicto literal:

`verify: 3 fallo(s) → harness, test, build CIERRE ADEMÁS INCOMPLETO — CRÍTICOS SIN MEDIR: edge-functions, migrations-applied.`

| Paso | Corrida canónica |
|---|---|
| harness | FALLÓ: 570 aprobadas, 1 fallida, 5 omitidas; primera causa F9 88/86/0/2 |
| lint | PASÓ |
| rsc-boundary | PASÓ: 2169 módulos |
| typecheck | PASÓ |
| edge-functions | SKIP: VERIFY_SKIP_EDGE=1, alcance local sin adquisición/imports externos |
| test | FALLÓ en ambos intentos; detalles abajo |
| docs:check | PASÓ |
| numbering | PASÓ |
| feature-constants | PASÓ |
| components:check | PASÓ |
| governance:check | PASÓ |
| migrations-applied | SKIP: sin NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY; no consulta ledger |
| pending-migration-symbols | PASÓ |
| sql-tests | PASÓ: 321 contratos, PostgreSQL exclusivo efímero |
| schema-rebuild | PASÓ: 539 migraciones desde cero |
| e2e | PASÓ el paso: 244 casos aprobados, 20 omitidos, 8,2 min; no cobertura completa |
| build | FALLÓ por preparación de dependencias externas a raíz Turbopack; revalidación corregida PASÓ |

Vitest intento 1: 15 archivos fallidos, 1461 aprobados, 6 omitidos (1482); 76 casos fallidos, 24074 aprobados, 45 omitidos (24195); 1896,06 s. Intento 2: 13 archivos fallidos, 1468 aprobados, 6 omitidos (1487); 79 casos fallidos, 24198 aprobados, 45 omitidos (24322); 1808,13 s. Las cantidades distintas y los errores de arranque de forks impiden presentar cobertura uniforme. Diagnósticos: timeouts de pruebas/arranque de workers; `window.matchMedia is not a function` en contratos sidebar/chrome; `ResizeObserver is not defined` en contratos de barras/anulación; aserciones de contenido ausente en Cotizador y PIN; fallos adicionales de DocsPanel, ReglasDrawer, color y facturación en el reintento. No se afirma que todos sean regresiones de navegador. El log conserva stacks y nombres completos; no se modifica producto ni se añaden dobles para cambiar el resultado.

Reparación comprobada del instrumento build: se materializaron 50343 archivos y 2450 enlaces bajo node_modules propio desde el mismo proveedor; sin instalar ni modificar locks, y resolución de Next ahora dentro de la raíz propia. El intento inicial de hardlink falló y se sustituyó por copia de archivos; el proveedor quedó en lectura. Repetición de la entrada exacta del paso `node scripts/check-build.mjs`: PASÓ exit 0, 00:24:26.9932547–00:27:59.8618801-04:00, 212,87 s, incluido postbuild Norte y restauración exacta de tsconfig. Advertencia CSS generada conservada en log. Esto corrige el fallo de preparación del build; no sustituye el veredicto literal global ni convierte harness/test en verde. No se repite el verify entero: siguen siendo fallos comprobados del corte y no se altera su autoridad.

Omisiones: pasos Edge y ledger arriba; E2E conserva los 20 nombres por proyecto en `pasos-y-omisiones.txt`, con condiciones fuente en `omisiones-declaradas-fuentes.txt`: comentarios requieren Preview/credenciales, gastos requieren fixture efímero y rol, buscador requiere branch+seed, finiquito requiere fixture confirmado, capturas de carrusel solo corren en Chromium. El reporter canónico de harness/Vitest solo dio agregados de 5 y 45 casos omitidos, no un inventario estructurado por caso: no se inventa esa correspondencia. Se archivan declaraciones estáticas con ruta, nombre y condición, que no equivalen a atribución dinámica de cada omisión. El JSON E2E temporal fue borrado por beforeAttempt al iniciar build según verify; el log completo conserva el resultado observable. Este límite de trazabilidad de omisiones queda explícito para una futura corrida con reporter estructurado, sin exigir accesos externos.

F9: `f9.json` preliminar mantiene `residuales=86` como número de filas agrupadas, no ocurrencias; aclaración durable `f9-aclaracion.json` usa 88 ocurrencias, 86 firmas, cero créditos y dos obligaciones pendientes. El ensayo 76/12 sigue separado del gate operativo. No se activan créditos ni deuda.

## Recomendación por fase para el primer corte

1. **Retener composición global.** La primera causa comprobada es el contrato F9 abierto; además test sigue rojo y hay críticos omitidos. Build ya tiene validación local corregida. Resolver compatibilidad de harness con matchMedia/ResizeObserver y revalidar los fallos con concurrencia controlada requiere tarea propia; no se altera este SHA.
2. **Proponer corte pequeño desde main.** Priorizar presentación aislada con evidencia causal y dependencias explícitas; evitar incluir sidebar/chrome, barras/anulación, Cotizador/PIN y consumidores de sus contratos sin la correspondiente reparación y revisión. No transportar la rama completa de 819 commits ni usar un merge ciego sobre los 72 commits exclusivos de main. Dirección debe seleccionar los archivos/commits y clasificar su carril.
3. **Validar la composición propuesta.** Verificar dependencias materializadas, locks, SHA/base exactos y ownership; correr verify canónico con trazabilidad estructurada de omisiones, bancos de los consumidores afectados y revisión independiente cuando aplique. Este resultado de 3e6519a0 no se transfiere a extracción, cherry-pick o mezcla sobre main. La aprobación del catálogo F9 y las dos obligaciones tienen su propia evidencia; 76/12 no la reemplaza. Ledger pertenece a release y no autoriza tocar DB ni producción.

## Procesos, turno y estado

Cierre comprobado 2026-11-28T00:28:15.2300641-04:00 (`cierre.json`): PID verify 17060 ausente, cero procesos propios, cero listeners en 3538/13538, sin contenedores dtd_sqltest/dtd_schema y 11503 MB libres. No hubo GUI propia abierta por Orca; navegadores Playwright terminaron. Recibo directo a Ciudades/foco ctx_779c2ce79c95: msg_5c8bba5d3cae; a Dirección: msg_d3cd3c9fb8e3. No se inician más cargas después del relevo.

Producto y locks intactos tras el build; únicamente este handoff aparece en status antes del commit selectivo. Guard con owner se revalida al cerrar; claim se libera después del commit. Sin push/PR/merge/deploy/cambio Clarity. Impacto documental: handoff propio únicamente; la SDD permanece abierta. Evidencia externa no se incorpora al repo público.

PENDIENTES DE ESTA TAREA: ninguno de ejecución local; la granularidad de omisiones no emitida por el reporter es un límite declarado, no cobertura acreditada.
FUERA DE ALCANCE DETECTADO: reparación de contratos/harness, diagnóstico focal de timeouts y preparación del primer corte sobre main; aprobación F9, release, ledger y producción.
