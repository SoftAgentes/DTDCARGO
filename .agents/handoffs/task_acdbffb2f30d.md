# OBJETIVO ORIGINAL

Reproducir los fallos focales reportados sobre 62787ff61 en apertura de
Cobranzas, Bs, fondos sin tasa, claridad-t5c y cifra KPI en tinta; corregir
contratos obsoletos sin invadir paneles/drawers móviles ni producción.

Owner/sesión: 601cd3b5-7a19-40bb-9a00-866d7f4f4665.
Task task_acdbffb2f30d / dispatch ctx_1e071f0fab5b.
Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0687-dolares-pantalla.
Rama SoftAgentes/rebrand-0687-dolares-pantalla; base 4821a9a7232c6dfddd747807f3a791f790c310ec.

# COMPLETADO

Los cinco tests y CobranzasClient de la base propia coinciden byte a byte con
62787ff61. Se reprodujeron 10 fallos / 49 pruebas con Vitest 5.1.0, TypeScript
6.0.3 y React 19.3.1, versiones compatibles con ambos manifiestos. La primera
exploración usó el enlace de dependencias antiguo (Vitest 4 / TS 5.9) y NO se
cuenta como cierre: se conservan sus recibos solo como diagnóstico.

No se comprobó defecto de producto en este corte. Cambian únicamente cinco
archivos de pruebas, la adenda documental de 0603, la allowlist de 0687 y este
handoff. No se edita CobranzasClient ni paneles/drawers, ni se cambian cálculos.

- Abrir: texto visible normalizado, nombre accesible exacto, semántica de tabla
  con encabezados scope=col y acción en la última celda. Tab desde la región
  atraviesa solo los botones en orden; Enter y Espacio seleccionan la misma
  factura que el clic de fila. No se exige gridTemplateColumns ni un espacio
  irrelevante del icono. La fila tr es no enfocable por defecto, el contenedor
  desplazable sí entra al foco.
- Bs: los fixtures aportan DTO de presentación, como la página real. USD es
  $1.000,00; el equivalente Bs y la tasa conservan sus formatos históricos.
  Se separan tasa del día, vieja, no disponible, cero conocido y total parcial
  o importe ausente. Un parcial canónico no se usa como total completo para Bs.
  Cero conocido se prueba con saldo nativo CNY pequeño que convierte a USD cero,
  conservando un caso abierto legítimo.
- Sin tasa: se usa fundsSeparationSummary real con transporte ficticio y opción
  de presentación. Un rubro sin conversión no se vuelve cero; el rubro local
  independiente conserva $20,00. Solo se espera subtotal parcial cuando el mismo
  rubro contiene una parte convertible. Cero y población vacía son conocidos.
- Claridad: mantiene cuentas de los demás archivos; Cobranzas declara cero
  tabIndex negativos explícitos y se vigila por AST que su tr identificado no
  adquiera una parada positiva. Mutante insertado en la fila real, no reemplazo
  de texto inexistente.
- Color: el mutante encuentra por AST la única tarjeta real con label Vencido
  (KpiMonetario), preserva la cantidad de tarjetas e inserta un solo valueColor.
  El detector señala esa ruta. Se conserva además la comprobación de render
  de cifra en tinta y estado de peligro aparte.

# ALLOWLIST EXACTA

- app/studio/(app)/cobranzas/_components/CobranzasClient.abrir.test.tsx
- app/studio/(app)/cobranzas/_components/CobranzasClient.bs.test.tsx
- app/studio/(app)/cobranzas/_components/CobranzasClient.sin-tasa.test.tsx
- app/studio/_components/__tests__/claridad-t5c-contract.test.ts
- app/studio/_components/__tests__/kpi-cifra-en-tinta-contract.test.tsx
- docs/specs/0603-claridad-controles/tramo-5c.md
- docs/specs/0687-rebrand-cifras-formato-ve/spec.md
- .agents/handoffs/task_acdbffb2f30d.md

# VALIDACIÓN

PASÓ control compatible: 55/55, antes y después de mutantes. PASÓ ESLint focal
de los cinco tests. Sin cambio de timeout: 20 s por prueba, igual al config
vigente. No verify global, instalación, push, PR, merge o servicios reales.

Los tres timeouts de inventario reportados NO SE REPRODUJERON en serie:
4,04 s / 5,54 s / 1,99 s en control anterior. Se conserva una fotografía
compartida del mismo inventario para control y mutantes, cargada de forma
perezosa dentro de la primera prueba medida (no se esconde el costo en import).
Resultado de control actualizado: aproximadamente 1,78 s / 0,89 s / 0,01 s.
Los tres directorios, filtros y excepciones originales se conservan; no se
silencian errores de lectura. Estos tiempos focales no garantizan una corrida
global bajo contención.

Cuatro mutantes externos por transformador Vite, sin tocar producto en disco:

| Mutante | Objetivos | Resultado |
|---|---:|---|
| tabIndex=0 en la fila de datos | 1 | MUERTO: propiedad DOM y orden real de Tab |
| Abrir detiene propagación pero no selecciona | 1 | MUERTO: Enter y Espacio no abren detalle |
| Bs usa porCobrarUsd canónico parcial | 1 | MUERTO: casos sin tasa documental y ausente |
| valueColor semántico en Vencido real | 1 | MUERTO: detector de atributo prohibido |

Cada muerte requiere exit 1, prueba ejecutada y aserción propia fallida; un
timeout o un fallo de carga no cuenta. Hash del fuente productivo antes/después
idéntico. Un primer intento del corredor reutilizó caché de otra variante y
ejecutó los tests antiguos: se descartó, no se contabilizó como muerte; el
corredor definitivo aísla cacheDir y nombre de plugin por variante.

Evidencia local antes/después, mutaciones, tiempos, versión y navegador:
LOCALAPPDATA/DTD-rebrand-evidencia/task_acdbffb2f30d/INFORME.md.
Los paneles/drawers son dobles en la comprobación de selección; no se revisan
sus interfaces ni se ejecutan acciones de negocio. La revisión de accesibilidad
ya asignada conserva su alcance independiente.

Dependencias: enlace local node_modules a
LOCALAPPDATA/Temp/dtd-lecturas-test-YuBqRN/node_modules, conjunto ya instalado.
No se instalaron dependencias ni se copió configuración privada.

# COMMITS / PR / BRANCH

SHA de entrega en git log de la rama y en el informe local. Commit selectivo
solo de la allowlist. Sin push ni integración.

# PENDIENTES DE ESTA TAREA

Revisión independiente sobre el SHA entregado e integración por el Director en
su composición; el corte propio no incorpora cambios ajenos de 62787ff61.
Verificación global y producción quedan fuera del encargo. No se declara
resuelto un timeout global que no se reprodujo focalmente.

# FUERA DE ALCANCE DETECTADO

Los formatos históricos de Bs y tasa no se migran por la elección de USD.
No se modifica accesibilidad de overlays ni paneles móviles de otra sesión.

# HANDOFF AL DIRECTOR

Cherry-pick/revisión del commit de pruebas y documentación sobre su candidato,
conservar las otras sesiones escritoras y su turno de carga. Consultar recibos
compatibles, no la exploración inicial con dependencias antiguas.
