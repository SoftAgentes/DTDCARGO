# OBJETIVO ORIGINAL

CHANGES REQUESTED sobre `b26853a8573937ba9d69706051d7e3aab4436d0e`:
conservar el redondeo anterior de coordenadas mientras se localiza la etiqueta,
con pruebas SSR de signos, empates y cero; comprobar también IVA/kg enteros.
Tarea `task_78df9e9bc0a0`, dispatch `ctx_140e3efe4954`, owner
`601cd3b5-7a19-40bb-9a00-866d7f4f4665`; rama propia
`SoftAgentes/rebrand-0687-portal-cantidades`, ruta
`C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0687-portal-cantidades`.
SDD-0687, allowlist previa de ocho archivos en adenda de reparación.

# COMPLETADO

El recibo independiente `0687-portal-cantidades-director/redondeo-b26853a85.json`
confirma la regresión: Intl y toFixed no redondean todos los empates binarios
igual y difieren ante -0 literal. Se conserva `toFixed(2)` en cada eje y solo
se sustituye su punto decimal por coma al producir el texto humano, separado
por punto y coma. No se realimenta un valor localizado al snapshot ni al mapa.

Kg e IVA conservan `toFixed(0)` antes de su formato compartido de agrupación.
Esto preserva -0 literal como 0 y el texto -0 de un negativo pequeño como -0;
no se cambia el número recibido ni el cálculo, y continúan las guardas anteriores.
Cantidad qty, CBM, unidades y códigos de la entrega previa no se modifican.

Transporte frente a salida humana:

| Datos originales (lat / lng) | Texto anterior al rebrand | Texto corregido |
|---|---|---|
| 1.005 / -1.005 | Posición 1.00, -1.00 | Posición 1,00; -1,00 |
| 2.675 / -2.675 | Posición 2.67, -2.67 | Posición 2,67; -2,67 |
| 10.125 / -10.125 | Posición 10.13, -10.13 | Posición 10,13; -10,13 |
| 0 / -0 | Posición 0.00, 0.00 | Posición 0,00; 0,00 |
| -0.001 / 0.001 | Posición -0.00, 0.00 | Posición -0,00; 0,00 |

El párrafo de Último movimiento es el único consumidor de esa cadena. No se
edita ninguna URL, destino de navegación, coordenada copiable, portapapeles,
normalización, consulta ni dato de tracking. El snapshot ficticio congelado
conserva cada Number exacto, incluidos los signos de cero comprobados con toBe.

# VALIDACIÓN

SSR real de PortalShipmentDetailNorte más su DOM; empates de ambos signos, -0,
cero positivo, negativo pequeño, guardas null, códigos literales y kg enteros.
Dos páginas reales async con consultas ficticias para IVA, cantidades, subtotal,
tenant y aceptación; sin acciones ni rutas remotas. Un worker, tres suites en serie.
Autorización `msg_956d787c41bf`, después del focal del integrador, sin navegador/build.
Dependencias existentes compatibles (Vitest 5.1.0, React 19.3.1, TS 6.0.3).
Recibos locales `LOCALAPPDATA/DTD-rebrand-evidencia/task_78df9e9bc0a0/`.
`antes.json`: 59/63 aprobadas, cuatro fallos esperados que reproducen los dos
empates, -0 de eje y -0 de kg. `despues.json`: PASÓ 63/63 en tres suites, exit 0.
Las aserciones de Posición se ejecutan sobre renderToStaticMarkup del componente
real y también sobre DOM; kg incluye SSR. IVA conserva redondeo 16.5→17,
0.5→1 y 16.49→16 en ambas páginas. No hay instalación o cambios de timeouts.
ESLint de los seis TSX: PASÓ exit 0 (`eslint.log` y `eslint-exit.txt`).
`git diff --check`: PASÓ. Turno ligero cedido directamente a Embarques
`dispatch:ctx_43c1e9848778`, recibo `msg_cf3611579a14`; Director avisado.
NUM-01: el separador cambia después del redondeo de presentación previo;
calculo/dato intactos. VIS-01: sin estilos, jerarquía o controles nuevos.

# COMMITS

Commit selectivo de reparación local; SHA y hashes en `audit.json` de evidencia.
No push ni PR.

# PR / BRANCH

Rama propia anterior; se corrige la revisión sin cambiar base del integrador.

# PENDIENTES DE ESTA TAREA

Revisión independiente del SHA corregido; no quedan reparaciones de este corte.

# FUERA DE ALCANCE DETECTADO

No se actualiza el helper global Intl ni se redefine el redondeo contable. La
corrección es específica de lecturas con contrato previo toFixed, autorizado
por la revisión. SSR/DOM no equivale a verificar layout en navegador ni un mapa.
Verify global, navegador, build y producción no ejecutados por alcance y turno.

# HANDOFF AL DIRECTOR

Revisar los casos de empates contra el recibo independiente y conservar la
separación entre snapshot numérico y etiqueta humana; no localizar el transporte.
