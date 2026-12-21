# SDD-0688 · QA focal de Órdenes de venta

## OBJETIVO ORIGINAL

Corregir los recortes y el copy del recibo sintético de Órdenes de venta, conservando la composición de escritorio y los cinco testigos monetarios de SDD-0687 §21.

- Owner y sesión Orca `61ea2c4e-a708-4092-b366-08601f2e5d3c`. Tarea `task_ffc77e3ea891`, despacho `ctx_36ca6c817724`.
- Worktree `Orca/DTDCARGO/0688-ordenes-venta-qa-ajuste`, rama `SoftAgentes/0688-ordenes-venta-qa-ajuste`, base `9b5f3e445a9fbbb2746503bad5a8362d47c77f13`.
- Alcance efectivo del despacho: `OrdenesVentaClient.tsx`, `OvDrawer.tsx` y este handoff. Banco previo y dependencias vecinas en lectura. Entrega por commit local.

## COMPLETADO

- Listado con scroll horizontal interno, región nombrada y foco de teclado siguiendo el patrón de scroll propio de Studio. Cliente y destino admiten reflujo en el ancho estrecho.
- Prealertas y facturas se reorganizan según el ancho disponible del panel. La descripción de la prealerta se ajusta y el selector de asignación ocupa una fila en móvil. Cada código de factura conserva una línea.
- «Cerrar orden» identifica la transición de estado y «Cerrar panel» identifica la salida. Los handlers y sus guardas conservan el mismo código.
- «Origen de la orden» y la explicación de los datos copiados al convertir el estimado reemplazan los anglicismos. El texto se limita a las facturas vinculadas: el hook de `cn/actions.ts:563` intenta emitir al consolidar, sujeto a requisitos, y `sales-orders/invoicing.ts:122` comprueba la verificación humana de SDD-0072 §12. SDD-0713 también documenta que las altas de recepción probadas no crearon facturas.

## VALIDACIÓN

- **PASÓ — reproducción de base.** Chromium de Orca, 390 × 844. Cliente/destino con 0 px, descripción con 0 px, «Quitar» rebasa 34,4 px, dos códigos en varias líneas y dos botones «Cerrar».
- **PASÓ — candidato a 390 × 844.** Página de 390 px sin desbordamiento global. Región de 342 px, desplazamiento de 379 px hasta mostrar total y estado, columna cliente/destino de 137,3 px. Descripción de 200,3 px, «Quitar» dentro de la tarjeta y selector de asignación de 320,4 px. En la iteración anterior del mismo listado, una pulsación de Flecha derecha desplazó 40 px con el foco en la región.
- **PASÓ — candidato a 1440 × 1000.** Mismos anchos de columnas del listado y mismos rectángulos medidos para prealerta y facturas frente a la base. El texto más breve del encabezado del listado ocupa una línea menos. Se inspeccionó la captura del panel.
- **PASÓ — cinco testigos en ambas resoluciones.** Códigos en una línea y montos, estados y texto de tasa idénticos a la base: FAC-QA-001 USD $1.234,50 · Emitida, FAC-QA-002 $100,00 / VES 3.650,00 · tasa 36,5000 · Borrador, FAC-QA-003 VES 5.220,00 · Sin tasa · Vencida, FAC-QA-004 $125,00 / CNY 901,25 · tasa 7,2100 · Pagada, FAC-QA-005 CNY 8.888,88 · Sin tasa · Parcial.
- **PASÓ — copy y controles.** Estado vacío comprobado con una variante del mismo fixture que devuelve cero referencias. Escenario admin con botones habilitados «Cerrar panel», «Editar datos», «Quitar», «Asignar», «Cerrar orden» y «Cancelar». «Cerrar panel» cerró el panel. La traza solo contiene lecturas sintéticas.
- **PASÓ — pruebas focales.** 10/10 en `MontoFacturaOv.test.tsx` y `monto-factura-ov.test.ts`, con configuración temporal de Vitest para resolver dependencias vecinas. ESLint focal exit 0 con configuración vecina de hash idéntico y aviso de autodetección de versión de React. `git diff --check`, gobernanza, registro de componentes y docs pasaron. El registro de componentes usó resolución temporal de Ajv desde las dependencias vecinas.
- **Evidencia local.** `%TEMP%/sdd-0688-ordenes-qa-ajuste/` contiene `base-lista-390.json`, `base-detalle-390.json`, `base-1440.json`, `final-390.json`, `final-1440.json`, `teclado-390.json`, `vacio.json` y capturas PNG. Se reutilizó `fixture.cjs` del recibo asignado, incluido CSS real de Studio, fuentes locales, loopback y CSP sin conexiones ni submits.
- **NO EJECUTADO.** Build y `pnpm verify` completos. El banco prueba los módulos reales de página, layout y componentes con roles, consultas y server actions simulados. App Router completo, shell global, sesión real, RLS y efectos de mutaciones quedan fuera de esa evidencia.

## COMMITS

Commit local de producto y handoff sobre la base asignada. Usa `git log -1` en la rama indicada para recuperar su SHA.

## PR / BRANCH

Rama local `SoftAgentes/0688-ordenes-venta-qa-ajuste`. Publicación e integración reservadas al Director.

## PENDIENTES DE ESTA TAREA

Ninguna decisión de producto surgió del ajuste. Los gates completos quedan pendientes de una ventana de integración.

## FUERA DE ALCANCE DETECTADO

El flujo de emisión o preorden en almacén conserva sus requisitos vigentes. El ajuste se limita al texto de Órdenes de venta.

## HANDOFF AL DIRECTOR

Revisar el commit local con los JSON y capturas del banco. El impacto documental se registra aquí. SDD-0687 §21 sigue siendo el contrato de presentación monetaria.
