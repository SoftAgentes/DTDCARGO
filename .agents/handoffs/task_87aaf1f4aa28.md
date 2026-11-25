# Instrumental SSR de Comprobante en ESM

Task task_87aaf1f4aa28 · despacho ctx_adbd9b93b16f · owner qa-comprobante-0b379446. Base d68f97c26a4a4eb424d0e2540b36165aee700a29. Rama SoftAgentes/qa-comprobante-instrumental-esm y worktree hijo homónimo.

## OBJETIVO ORIGINAL

Corregir el bloqueo de ESLint identificado en task_461468190159 migrando únicamente el instrumental de Comprobante. Aplicar el patrón ESM de fefb0657e y Calendario. Mantener argumentos, fuentes Git, render, dobles, salida y errores. Actualizar las referencias vigentes de SDD-0686/0687. Conservar los handoffs y recibos históricos.

## COMPLETADO

Se sustituyeron los imports nativos CJS por ESM. createRequire(import.meta.url) carga las dependencias desde el directorio posicional existente. El loader aislado de fuentes Git en VM y las aserciones del banco mantienen su comportamiento. La allowlist de escritura abarca el renombre, los dos anexos de spec y este handoff.

## VALIDACIÓN

Ventana cedida por TEMP en msg_c9f24d8ccfac, tras el cierre de sus procesos. Node 24.22.1, ESLint 9.39.5 y lockfile común FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D. Proveedor de solo lectura.

- PASÓ el control rojo y verde de configuración. --print-config sobre el nombre CJS reprodujo exit 2 por react-hooks. La configuración del nombre ESM obtuvo exit 0 con sourceType module, plugin react-hooks y la regla set-state-in-effect activa. La lectura del JSON con PowerShell 5.1 chocó con las claves ai y AI. Se verificó el mismo JSON en Node y se preservaron ambas ejecuciones de ESLint.
- PASÓ lint focal con --max-warnings=0. Tras migrar, salió una advertencia por el binding texto usado solo para excluirlo de consola. Se conserva la proyección retirando texto de una copia. El recibo completo retiene ese campo.
- PASÓ el censo en las 14 rutas CJS versionadas de la base. La configuración real ignoró las otras 13 (ocho bajo docs, una e2e y cuatro infra). Comprobante fue la única ruta de ese censo con error de configuración. Las otras rutas se conservaron. La extensión ESM nueva sí se configura.
- PASÓ equivalencia SSR. Se extrajo el CJS por blob desde d68f97c26 y se ejecutaron CJS y ESM contra el mismo SHA de producto con dependencias idénticas. Los cinco HTML, el JSON y stdout tienen bytes idénticos. Se conservan DTO sintético, markbox, color, cifras, nombres y rutas de salida. La prueba usó raíces distintas fuera de Git y no sobrescribió recibos históricos.
- PASARON 2/2 negativos pareados. Ref inexistente y dependencia inexistente devuelven exit 1 en ambas versiones con el diagnóstico esperado y sin artefactos ni stdout.
- Lint global NO EJECUTADO. La condición de ventana sin consumidores activos no se cumplió. Se confirmaron nueve listeners TCP de procesos ajenos en el corte; evidencia en consumidores-tcp.json. La corrección del bloqueo de configuración queda probada en el focal y el censo. El resultado del lint global sigue pendiente.

## COMMITS / PR / BRANCH

Un commit local para el renombre, las referencias vigentes y este handoff. El recibo externo enlaza el blob ESM validado con el commit y conserva los hashes de la salida comparada. Sin PR ni push.

## PENDIENTES DE ESTA TAREA

El lint global queda para una ventana sin consumidores. Los focos pedidos y la equivalencia ya pasaron.

## FUERA DE ALCANCE DETECTADO

No se repitieron navegador, PDF ni capturas históricas. El cerebro compartido rechazó avance rápido por divergencia y se conservó su historia.

## HANDOFF AL DIRECTOR

Cierre físico con cero procesos propios y enlaces temporales retirados. Cesión a Encabezados ctx_cd3ab1a780d9 y copia a Dirección. El recibo externo registra los identificadores de ambas comunicaciones.
