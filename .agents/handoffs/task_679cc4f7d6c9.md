# QA hidratada y senales Studio - SDD-0687

Owner: 54135a93-f062-41fd-91e6-28edfb4af073. Base b6f8e9261. Rama y worktree propios conservados. Sin push/PR ni verify general.

## Alcance
Matriz local de las siete superficies, SSR con hydrateRoot, componentes de producto, CSS de globals/studio/tokens y fuentes locales Sora, Nunito Sans y JetBrains Mono. Transporte en memoria, navegacion y servicios reemplazados; todas las escrituras lanzan error y aumentan contador. Rutas del fixture /fixture/InvoiceDrawer, InvoiceDetailClient, StudioInvoicePaymentReports, detalle, CobranzaDrawer, IdentifyPaymentDrawer, PendingReportsNotice. Detalle usa pagina y getInvoiceByCode reales; reportes usan listInvoiceReports y mapper reales.

## Correcciones autorizadas durante QA
- Mensaje vacio de Identificar elimina dolar literal. Prueba exacta USD/CNY sin opciones; seleccion y confirmacion desde DTO de consulta real.
- Renglones: query agrega senales opcionales precio/cantidad antes de coaccion. Pagina detalle usa senales para precio y total de linea. Numeros y entradas se conservan.
- Reportes: mapPaymentReportRow conserva su contrato y normalizacion. Solo listInvoiceReports, lector Studio, agrega importeDisponiblePantalla antes de Number. Tipo extendido vive en Studio; Portal no recibe el metadato. Consumidor y dialogo Studio muestran no disponible con bandera falsa.

## Evidencia en curso
LOCALAPPDATA/DTD-rebrand-evidencia/0687-hidratado contiene server.cjs, fixture.jsx, client.jsx, services.js y run.cjs; root.json fija este checkout. Dependencias existentes mediante junction local, sin instalar. Siete rutas iniciales respondieron 200, hidratacion sin errores. El script serial registra results.json y capturas por moneda/tema/viewport; manifiesto final y resultados se agregaran al cierre.

## Limites
Es fixture focal con pagina/componentes reales; no reproduce middleware, permisos o routing Next de produccion. Servicios y router son dobles en memoria. CSS de producto se carga con @theme sin compilar Tailwind; Studio usa clases propias del CSS y variables del repositorio. No es evidencia de compilacion general ni acceptance de produccion. Drawer editor reconstruye entradas desde valores canonicos normalizados: senales de renglones se usan en lectura de detalle, sin cambiar entradas por instruccion expresa.

## Pendientes
Completar matriz, inspeccion visual y manifiesto con SHA y hashes; actualizar cierre documental. No publicar ni ejecutar mutaciones.
