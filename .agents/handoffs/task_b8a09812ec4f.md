# Cierre exacto de lectura Studio — task_b8a09812ec4f

## OBJETIVO ORIGINAL

Completar la prueba interactiva de ExpenseDrawer y verificar tipos, lint y bytes
del corte anterior, usando dependencias existentes y sin servicios, push ni verify.
Base: 61aeb8f341e553d67ba15473ad8b9ff00daa4bc3; antecedente 62787ff619a287f8609988749a48109651535087.
Owner: lectura-0687; sesión: 6c30617f-106f-4ccd-8bd6-bf3095a1e66b.
Rama: SoftAgentes/rebrand-0687-lectura-studio-chino; worktree propio homónimo.

## COMPLETADO

- Prueba DOM interactiva con userEvent sobre ExpenseDrawer, NumericInput,
  DrawerShell, LocaleProvider, diccionarios y parser reales. Únicamente la
  persistencia se sustituye por una función que captura FormData en memoria;
  adjuntos desactivados y componente de subida sustituido, sin llamadas externas.
- Matriz es-VE/zh-CN × USD/VES/CNY × punto/coma. Se escribe 12323.50 o 12323,50,
  se confirma al salir del campo y se pulsa Guardar. El parser real devuelve
  12323.5; la entrada confirmada muestra 12323,5 y su preview muestra 12.323,50.
- Tasas ficticias 36.5 VES/USD y 7.25 CNY/USD escritas con ambos separadores;
  preview USD recalculado con toAmountUsd existente, sin modificar el conversor.
  En USD el drawer no muestra preview de conversión: se comprueban preview de
  entrada, moneda y tasa identidad 1 capturada.
- El objeto FormData capturado coincide para punto y coma: amount 12323.5,
  currency original, fx_rate 1/36.5/7.25 y nota Cuenta ficticia. No se selecciona
  una cuenta real: el drawer no contiene selector de cuenta; la asignación del
  servidor no se ejecuta. No se afirma cobertura de DB ni del guardado real.
- Título traducido y fecha de tasa en el idioma activo comprobados con diccionarios
  reales y comparación con Intl.DateTimeFormat; el día 27 de mayo permanece igual.
- Comentarios decisión/símbolo/posición restaurados en UTF-8, junto con la sección
  agregada de SDD y prosa del handoff previo. Reparado mojibake del test y EOF único.
  Las partes históricas de la spec y el inventario literal de código se conservan.
- Logs históricos convertidos de UTF-16 a UTF-8 sin NUL ni pérdida del contenido.

## VALIDACIÓN

Los resultados definitivos y códigos de salida están en evidencia-lectura-0687:
`cierre-exacto.log`, `tipos-exacto.log` y `lint-exacto.log`.
PASÓ: 14/14 pruebas en tres archivos, exit 0; tipos focales exit 0;
ESLint focal exit 0, sin advertencias. Sin cambios funcionales de producto.
Los intentos anteriores quedan en `cierre-exacto-inicial.log`,
`cierre-exacto-segundo.log`, `cierre-exacto-tercero.log` y `tipos-inicial.log`.
El primer intento detectó un error de codificación introducido durante la reparación
y una expectativa de foco del fixture; se restauró el operador ?? y se confirmó
el blur mediante clic real. El segundo corrigió la expectativa de ceros de edición:
el contrato conserva valor, no ceros finales. No se cambió código de entrada.
La tercera corrida pasó 14/14; la definitiva registra el exit real del proceso
mediante subprocess para separar stderr de los errores del envoltorio PowerShell.

Tipos focales: configuración temporal extiende tsconfig.json, incremental false,
incluye los ocho archivos TS/TSX de este corte y vitest.setup.ts; alias server-only
al stub existente de Vitest y @/* a ./*. Incluye dependencias transitivas reales.
El primer intento carecía de matchers y alias del arnés y queda registrado;
no se deshabilitó ninguna comprobación de tipos para corregirlo.

Dependencias existentes: unión local node_modules redirigida a
../rebrand-0686-menu-portal/node_modules, verificando que el enlace era una unión
del worktree antes de quitar únicamente el enlace. No se instaló ni alteró el destino.
Next 16.4.6, ESLint 9.39.5, Vitest 5.1.0, React 19.3.1.
Lockfile de ambos árboles: objeto Git d7945840c869d46d4755c63c72603d1cedf59629;
SHA256 faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d.

Trazabilidad de logs históricos antes de convertir (SHA256 UTF-16):

- focal-0687.log: 33c96ea0bfd7a1a53a24993456020d27923a0e3ed6290c0aaaa45852e38f4f3d
- focal-0687-final.log: 1a2511d1db2455ed236fbdf74154acd32f416227fd6a0d82b16e9e418a445205

Después de convertir y normalizar finales de línea, espacios finales y EOF
(SHA256 UTF-8, sin NUL; se conserva contenido de diagnóstico):

- focal-0687.log: 4cee6ff21ba217ac5d4ea90aa9dc5436a426a073d16beb33762330093a1c310d
- focal-0687-final.log: ac503a62534935e7bfdfd48a34d9f1bfd1628f9c20888a17393ed596717fe691

## COMMITS / PR / BRANCH

Commit local posterior al corte 61aeb8f34. SHA final comunicado al Director;
sin push, PR, integración ni producción.

## PENDIENTES DE ESTA TAREA

Revisión independiente e integración del corte, a cargo del Director.
NO EJECUTADO por alcance: verify general, servicios, navegador y persistencia real.
La interacción comprobada es de componentes DOM, no una observación del navegador.

## FUERA DE ALCANCE DETECTADO

Siguen pendientes los cortes de Reportes, otros lectores, papel/exportaciones y
entradas indicados en la decisión general vigente. Esta tarea no los implementa.
El pull --ff-only de dtd-cerebro falló por divergencia; no se modificó su historia.

## HANDOFF AL DIRECTOR

Esta evidencia sustituye los pendientes de dependencia e interacción del drawer
del handoff task_0a814775824d; aquel registro queda como evidencia histórica.
Sin diferencias funcionales necesarias en producto: solo pruebas, codificación y
documentación. No hay datos reales, montos de negocio ni secretos en los fixtures.

Configuracion focal reproducible (archivo temporal retirado al terminar):

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "incremental": false,
    "paths": {
      "@/*": [
        "./*"
      ],
      "server-only": [
        "./vitest/server-only.stub.ts"
      ]
    }
  },
  "include": [
    "next-env.d.ts",
    "lib/studio/lectura-numero.ts",
    "lib/studio/__tests__/lectura-numero.test.tsx",
    "lib/studio/__tests__/ExpenseDrawer.lectura.test.tsx",
    "app/studio/(app)/gastos/_components/ExpenseDrawer.tsx",
    "app/studio/(app)/gastos/_components/GastosClient.tsx",
    "app/studio/(app)/gastos/_components/GastosKpis.tsx",
    "app/studio/(panel)/ficha-chat/_components/CostoChatCard.tsx",
    "app/studio/(app)/cn/_components/WarehouseKpis.tsx",
    "vitest.setup.ts"
  ]
}
```
