# Bancos offline de correo y calculadora

Dueño: Director de ingeniería · Estado: vigente · Fecha: 2026-11-25.
Alcance: reproducción de los dos bancos QA; no es aceptación de navegador ni autorización de servicios.

Desde la raíz de un checkout con las dependencias del lock instaladas:

```text
node scripts/check-correo-bd076.mjs
node scripts/check-calculadora-e2e-cifras.mjs
```

Los ejecutables son ESM. Los imports de Node son nativos; createRequire se limita a resolver TypeScript/JSDOM con la misma selección de dependencias de los bancos anteriores. Se conservan CORREO_TEST_DEPS y CALCULADORA_TEST_DEPS, opcionales: apuntan a la raíz de un checkout con esas dependencias. Sin esas variables se resuelve desde process.cwd(). Las rutas con espacios se pasan como valores completos de las variables, sin construir comandos de shell.

El contrato de entorno reconoce los cuatro parámetros de estos bancos por ruta y nombre completos. Si otro archivo usa el mismo nombre o el banco añade un sufijo, se evalúa la lectura con las reglas de configuración del proyecto. Consulta el [catálogo de parámetros QA y contratos de filtros](qa-contratos-filtros-y-fixtures.md).

## Recibos nuevos y UTF-8

Ejemplo PowerShell con un directorio único:

```powershell
$qaReceiptDir = Join-Path $env:TEMP ('dtd-qa-offline-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $qaReceiptDir | Out-Null
$env:CORREO_RECEIPT = Join-Path $qaReceiptDir 'correo.json'
$env:CALCULADORA_RECEIPT = Join-Path $qaReceiptDir 'calculadora.json'
node scripts/check-correo-bd076.mjs
node scripts/check-calculadora-e2e-cifras.mjs
```

Los scripts escriben el JSON directamente en UTF-8. Correo también escribe muestras hermanas en muestras-utf8 y comprueba su roundtrip/hash. No redirijas stdout hacia un recibo ni reutilices recibo-despues.json: el banco de correo protege ese nombre histórico. Conserva el código de salida de cada comando; el último comando exitoso no demuestra éxito del anterior.

## Contratos y manifiestos esperados

| Banco | Comprobaciones conservadas | Manifiesto |
|---|---|---|
| Correo semántico | 37 renders; texto y destinos/cantidad de enlaces; acciones azules; dos transportes ficticios y sus fallos; dos mutantes del productor real; comentario legítimo; controles negativos y contraste | 20 fuentes seleccionadas desde 60d2 más sus blobs/hashes, 37 registros de render/muestras, dos transportes y dos mutantes |
| Calculadora | 11 checks, tres comparaciones rojo/verde y seis negativos; límites de datos/formato, literales AST efectivos y conservación de guardas/casos E2E | Dos specs E2E y sus hashes, muestras, tres proyectos conservados y límites explícitos |

Correo extrae funciones de render sin importar servicios; el transporte es un doble en memoria y DB es una trampa que falla ante acceso. Calculadora carga módulos puros locales en VM y revisa los literales de aserciones. Ninguno abre URL, inicia navegador/servidor, envía correo o consulta una base real. La semilla de correo se lee como fuente para auditoría, no se ejecuta.

Para la auditoría histórica adicional de correo:

```text
node scripts/check-correo-bd076.mjs --exact
```

--exact conserva el contrato anterior de igualdad de fuente completa respecto de 60d2a7a14925731f7df15b242b6d98fda4b8ceb1 con sus transformaciones originales de color. Puede rechazar comentarios u otros cambios legítimos; registra ese resultado como auditoría histórica, sin debilitarlo ni equipararlo al modo semántico. El modo predeterminado es semántica/colores. Ambos preservan sus códigos de salida y los negativos internos; la migración de módulo no altera el oráculo.

El campo runnerSha256 de correo cambia con el archivo ejecutable; runnerHead/head identifican el checkout de producto donde se ejecutó el banco. Para comparar CJS/ESM, conserva ambas procedencias y compara los resultados semánticos normalizando solo rutas de recibo/muestras y hash del propio runner, nunca fuentes, casos, resultados o mutantes. Los recibos de calculadora no dependen del nombre del ejecutable.

## Por qué ESM sin cambiar lint

En 60d2 los ocho CJS versionados estaban bajo docs/e2e/infra, ignorados por ESLint. En 50cb322f76497291a8127ea0c0799c6e0e42be55 hay catorce: doce en esas mismas áreas ignoradas y dos scripts elegibles. Next registra react-hooks para js/jsx/mjs/ts/tsx/mts/cts; cjs no coincide. El config del repo asigna reglas react-hooks globalmente, de modo que los CJS elegibles alcanzan reglas sin ese plugin registrado. La conversión de estos dos ejecutables a .mjs usa el selector existente; no cambia reglas, ignores, verify, lock o producto.

El antecedente 3b6c8bb76cff5697d2c9891beefe2d4820d2620d resolvió otros tres ejecutables y un observador; no incluía estos dos. Las referencias antiguas a .cjs siguientes son recibos fechados, se conservan y se pueden recuperar con git show SHA:ruta; para ejecutar hoy usa los comandos .mjs de esta guía:

| Referencia histórica | SHA de su última modificación en la base 50cb |
|---|---|
| .agents/handoffs/task_0827073c317f.md | 994cba8043c684a23a739f2f1025806c4fad76c0 |
| .agents/handoffs/task_4a3605210795.md | 181e839bd4c9052bb5f042c4067e2eb7a5f4bee8 |
| .agents/handoffs/task_a7d3379b09b2.md | f842ce2fb658d700c6ec0a1d77c84fef8dc44b9e |
| .agents/handoffs/task_b3cd856b2e32.md | 16c838c15a2a6ceed6b889abc3ba0786d4625623 |
| .agents/handoffs/task_fe68445b447f.md | 9bc9cf9e62ff71e0b943dc672bfc6c29ab395760 |

No se reescriben esos recibos para hacerlos parecer ejecutados con ESM. La validación de esta migración y sus códigos por archivo viven en el handoff task_a5bde08ba272 y en su evidencia externa.
