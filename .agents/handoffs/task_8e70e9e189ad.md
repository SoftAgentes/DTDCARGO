# SDD-0688 · Factura y Clientes en Copiar

## OBJETIVO ORIGINAL
Resolver las dos brechas de task_25edd976bc3d. Owner bc17a90b-bce4-4983-8ec3-56befb76b492, dispatch ctx_7c17aef4dc23, rama SoftAgentes/f9-copia-clientes-factura-0688, base 702e5561f76e215c19ef1113843795e753dad348. Guard y claim comprobados. Producto permitido: solo minWidth y maxWidth del span de CopiaActual. Sin servicios reales, DB, instalación, verify global, PR, push ni publicación.

## COMPLETADO
Dictamen por firma: **CONSERVAR** `78aa9e880584357f51234838` (minWidth:0) y **CONSERVAR** `8aa301dc1c6ae69bace75271` (maxWidth:100%). Entrega: testigo funcional focal, sin atribuir necesidad causal a ninguna declaración. No se propone baja universal ni se conceden créditos. Producto final idéntico a la base: mínimos del botón y ancho completo del campo intactos.

Banco externo `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_8e70e9e189ad/`: preparar.mjs, reparar.mjs, panel.mjs, seis montajes, manifests inputs.json con lock y hashes, factura-resultados.json, clientes-resultados.json, chip.json y resumen.json. Reproducción desde este worktree con el proveedor existente `../rebrand-qa-gate-reparado`; sin instalar. La preparación inicial restaura producto en finally; las recompilaciones posteriores aplican la omisión en onLoad de esbuild. Los hashes de inputs describen los bytes físicos; reparar.mjs/panel.mjs describen la transformación compilada, no se confunden ambos.

Factura: Page, InvoiceDetailClient y StudioInvoicePaymentReports reales, layout Studio y gate de Facturación. Estado emitida, saldo positivo, cuenta de caja ficticia y reporte reportado sin comprobante. El DOM acredita Registrar pago, Anular, PDF, Duplicar, selector de cuenta, Confirmar pago y Rechazar. No se accionan. Por código, InvoiceDetailClient precede la fila flex-wrap de código/Copiar/título/badge; reportes aparecen después del desglose. Ambos son hermanos externos, no miembros de esa fila. Se preservan enlaces en dom.links.

Clientes: getStudioAccess devuelve admin con overrides/grants vacíos; el código real evalúa puedeVerEstadoDeCuenta y puedeVerSaldoCliente. getClientAccountState devuelve tipo ok con saldos multimoneda, y el DOM confirma Saldo abierto, Vencido y Estado de cuenta con href de la ficha actual. No es solo una etiqueta de usuario. Pathname corregido a `/studio/clientes/` + código. Nombre, distintivo de documento y nivel, asesor, chip editable e historial son reales. La cuenta está en children después de la franja, separada de la fila de identidad. `.studio-ficha-identidad` aporta flex 1 1 420px y min-width:0; el ancho de página procede del shell. Se monta además ClientDetailPanel + ClientDetailContent(enPanel:true), composición que usa la ruta interceptada real; no se prueba la interceptación Next ni Suspense/streaming.

Presión Clientes: código de 40 caracteres, nombre extenso y tres códigos históricos. Factura conserva la presión sintética heredada (FAC-FICTICIA- + CODIGOLARGO repetido 14 veces); no acredita un límite de persistencia de factura. No se mide Tracking/Embarques de nuevo: se reutiliza el antecedente de 12 montajes/60 muestras/12 controles y la estabilización comunicada en el encargo, sin recertificarlos aquí.

## VALIDACIÓN
PASÓ banco serial: 12 muestras Factura + 24 Clientes (página/panel × 320/1280 × ordinario/presión × base/sin-min/sin-max), cero errores de página o escenarios en los recibos finales. Lock idéntico `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`; fuentes locales Nunito Sans/Sora/JetBrains Mono y estados documentados. Red bloqueada, CSP sin conexiones y datos ficticios.

PASÓ primer clic sintético en centro accionable, foco/Tab, selección exacta, Home/End y reintento Enter en 36/36. El portapapeles se sustituye, no se certifica clipboard del SO. Toque táctil no se ejecutó en este banco focal. Espera de 250 ms antes de geometría normal/foco/Tab para completar transform. Controles minWidth2000 y maxWidth16 discriminan en todas las muestras y restauran su valor/ancho. No son requisitos de dominio. Anchos span/campo iguales por par: Factura 228/630,296875 px; Clientes página 228/560,5 px; Clientes panel 278,1875/630,296875 px. Documento no excede 320/1280 en estos casos. Se conservan rangos, ancestros de overflow, scroll interno, hermanos y receptor de clic. El indicador clipped incluye viewport: el título largo de Factura a320 puede quedar debajo del viewport, y eso no prueba recorte CSS ni solape. No se afirma ausencia universal de solapes de cada acción financiera; se observan sin accionarlas.

Chip: seis recorridos (tres variantes × página/panel) abren historial y editor sin guardar. Escape cierra el diálogo en página; en panel queda montado en las tres variantes (límite heredado, sin atribución a las omisiones). No se modifica ese consumidor.

Intento1 e intento2 del banco de Factura fallaron por dobles incompletos (channel ausente y createClient asíncrono usado como cliente de navegador). Se conservan intento1.json, parcial.json y detenidos-intento2.json; el segundo se detuvo al confirmar la misma causa, cerrando solo su árbol de procesos. Los resultados finales proceden de la corrección síncrona, no de esos intentos.

PASÓ docs:check (697 specs), sdd:check con excepciones históricas, governance:check (29 políticas), diff --check. components:check NO DISPONIBLE: ERR_MODULE_NOT_FOUND ajv en este worktree; no se instala ni se crea junction. verify global y tests de producto NO EJECUTADOS por encargo y ausencia de delta. Sin cambio de producto no corresponde adenda de baja, delta F9, rechazo por catálogo obsoleto ni candidato combinado. Catálogo y autoridad intactos; saldo oficial recibido 90/88, cero créditos y dos obligaciones pendientes permanece sin recertificación.

## COMMITS

`1b2b37ad53a1df7c41fb05420856f77bcba965f8` y `56fddbf20c0257febd3a9b4664502d4e470f3949`. Los commits contienen únicamente este handoff.

## PR / BRANCH
Solo rama local; publicación excluida.

## PENDIENTES DE ESTA TAREA
No se entrega una baja. La paridad focal no constituye demostración universal de redundancia; una futura propuesta debe justificar el dominio de entradas, cubrir solape completo y medir el combinado en cuatro consumidores. Este despacho entrega testigo funcional con alcance explícito; no cierra F9 global ni acredita la necesidad de cada firma.

## FUERA DE ALCANCE DETECTADO
Escape del editor dentro del panel no desmonta el diálogo en este banco; igual en base y omisiones. No se diagnostica producto/Next a partir de ello. Dependencia ajv ausente. Cerebro: pull ff-only, índice y página de pruebas leídos; no se escribe nota/push porque el despacho prohíbe push.

## HANDOFF AL DIRECTOR
Impacto documental: solo este handoff UTF-8. Evidencia externa contiene datos ficticios y módulos compilados; no se copia al repo. Navegadores finales cerrados por finally. Se conserva árbol/rama y se libera claim al cerrar. No se ejecutaron servicios, escrituras financieras, DB, PR, push ni publicación.
