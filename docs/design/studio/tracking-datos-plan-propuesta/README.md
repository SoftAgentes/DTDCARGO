# DTD-FICTICIO · propuesta local Datos / Plan

Propuesta de task_7db2ae990a88 desde c80cde253. Pendiente de evaluación de Sam; no promueve un patrón ni cambia producto.

`tracking-propuesta.html` se genera con `node scripts/fixtures/tracking-propuesta-build.mjs`, sin servidor. Incluye React, los consumidores reales de Datos/Plan, Ficha, NumericInput, tokens y fuentes locales. No depende de red. El manifiesto conserva sus huellas y la de la muestra de referencia tracking-muestra-7e02504f.html.

El envoltorio propone lectura inicial e inicio único Editar datos/Editar plan, secciones y Guardar/Cancelar. Intercepta submit: éxito/error son locales, Cancelar desmonta el formulario y restaura el snapshot, y devuelve foco al disparador. En error no se resetea el formulario real. Ningún callback de negocio está disponible para escribir. El mapa conserva nombre/href/disponibilidad del consumidor y su activación se intercepta para no abrir un servicio externo.

En «Condiciones de la muestra» se elige antes/propuesta, consulta sin edición, contenedor con/sin corrección, privacidad regional y casos terrestres con/sin GPS. No son controles de producto. Cada caso parte del mismo envío ficticio; los casos terrestres varían solo los campos necesarios y se identifican expresamente. ModuleEditGate tracking decide Datos/Plan; la capacidad de corregir medidas es independiente. Esto reproduce las props filtradas del consumidor, sin acreditar permisos server-side.

Adaptaciones visuales locales: mover Cambiar destino después del campo para alinear las etiquetas; GPS neutro y enlace discreto; categorías con radios nativos y etiquetas completas que envuelven, conservando el value/name del select original para la simulación. El consumidor no se modifica; la anotación de DOM y el pie externo son parte exclusiva del prototipo. Se requiere implementación y validación productiva aparte si Sam acepta el patrón.

Validada con ocho escenarios React/DOM, tipos focales y lint suplementario (el lint canónico conserva un fallo de configuración previo del registro de react-hooks para scripts). Recorrido físico Orca concluido en 1280×900, 320×700 y 390×844, claro/oscuro, sin servidor ni servicios reales: teclado, error conservado, cancelación/foco, éxito de Plan, privacidad y consulta. Son viewports CSS/DPR=1, sin afirmar zoom nativo ni equivalencia con móviles físicos. Capturas y recibos: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0688-propuesta-datos-plan/task_7db2ae990a88/`; detalle, limitaciones y UI-CHECK en `.agents/handoffs/task_7db2ae990a88.md`.

HTML final SHA-256 `916d7321bbd856832fb5cec893ee6ed1b4b2d5fdb4361a8d5b0bf85a4c9b6b08`, 502298 bytes. La revisión física corrigió únicamente el lugar donde se inserta el título Medidas, antes del grid completo, porque el DOM de NumericInput tiene envoltorios internos. Ningún cambio productivo. El listado completo de categorías mejora la lectura a 320 y aumenta la altura: Sam debe evaluar ese intercambio, además del patrón de edición.
