# Candidata posterior al banco visual

Base evidencia 01b247e26, padre aprobado f2f197879. Rama hija SoftAgentes/rebrand-0688-costing-agentes-reflujo; owner c49749fb-48cf-4982-b238-3c69f70ce693. Autorización Director msg_71102aa2b72a. Sin cargas pesadas/navegador durante las ventanas del integrador, relevo enviado msg_c50a770d9c4c.

CANDIDATA PREPARADA, NO VALIDADA EN RUNTIME:
- CostingClient header permite wrap del grupo de moneda/acciones; Overview limita la mínima columna al ancho disponible; raíz/Card locales min-width:0.
- Tablas de ranking, ruta, contenedores, templates y forecast tienen región nombrada tabIndex=0 y scroll horizontal local con wrapper de ancho intrínseco. Conserva columnas, valores y controles, sin overflow global oculto ni cambios al formateador.
- Editor tiene container query local en su formulario: resumen/campos apilados bajo 480px disponibles; resumen puede envolver todas las cifras, sin tocar inputs/acciones/precisiones. El shell de diálogo global y su hook permanecen intactos.
- Costing captura el elemento activo antes de abrir el editor (antes de deshabilitar ActionButton). Cuando editor pasa a null, timer de un turno restaura al disparador conectado después de cleanup del drawer. Se cubren apertura del header y botón de ranking. No se cambia el pending/guardado ni el cierre canónico.
- KPI Agentes usa auto-fit con mínimo acotado al contenedor y permite envolver valores, preservando las cuatro columnas cuando hay ancho suficiente. RunsTable/modal se conserva como control sin cambios.

Pruebas nuevas preparadas CostingClient.reflow.test.tsx: foco header/ranking al Escape con acciones mockeadas pero diálogo real; regiones nombradas/foco y monto completo. NO EJECUTADAS aún por ventana reservada; tampoco tsc/ESLint/Vitest/build ni navegador de candidata. Sí se comprueba sintaxis por transpileModule aislado y diff --check (no equivale a tipos/resolución ni layout).

Pendiente: repetir matriz real desde este hijo, viewport/ancestros/última columna/teclado, control modal Agentes y caso dark390 de retorno de foco faltante en evidencia anterior. Zoom nativo pendiente de método compatible, según msg_71102aa2b72a. Luego focales seriales y revisión independiente; no declarar aprobado por preparación.

BCV debe quedar en commit posterior separado con fmtNumeroPantalla(rate), sin redondear la tasa ni alterar FX/exportes; su lectura literal previa conservaba la precisión del Number, así que se conserva la llamada sin opciones. Se agregará regresión de etiqueta, y las pruebas esperarán turno.


CORTES LOCALES: evidencia 01b247e26; candidata de reflujo/foco 4bbfcb7d6; etiqueta BCV en commit posterior. El arreglo BCV usa fmtNumeroPantalla(rate) sin cambiar el valor que consume money/resolveDisplayRate. Regresión preparada 1234.56789 -> Moneda · BCV 1.234,56789; sin toFixed ni cambio de fuente. No se ejecuta aún por turno reservado. Diff --check y transpilación sintáctica sí se revisan; no sustituyen focales/tipos/browser.
