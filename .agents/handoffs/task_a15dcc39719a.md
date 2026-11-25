# SDD-0687 — literal de monto del reporte público

Owner: 0b23abbb-4ed1-40a3-a097-9193205dcc0a; task_a15dcc39719a; dispatch ctx_606a03636cc9.
Hijo Orca reporte-pago-0687-literal; rama SoftAgentes/reporte-pago-0687-literal; base 0f8f5f1ec20e974cbe40a35e6400a7efa18dce05.

## OBJETIVO ORIGINAL

Conservar el literal del monto visible para que validatePaymentReportInput/parseDinero, compartidos con la acción, decidan formato, precisión y rango conforme a SDD-0687 §4.2. Probar entrada por teclas y pegado, comprobante sintético y reintento incierto sin cambiar identidad/payload ni backend.

## Inventario previo y alcance

PaymentReportForm usa input number/decimal/step/min; el navegador transforma o elimina el literal antes de FormData. errorsFor y la acción ya comparten validatePaymentReportInput; este usa parseDinero (dos decimales) y limita a >0 y ≤9.999.999,99. No cambiar esos módulos ni reglas. Recibo previo del Director en LOCALAPPDATA/DTD-rebrand-evidencia/0687-reporte-pago-entrada-director/resultado.json: pegar 12,50→vacío; teclear→1250; exponente 12e2→1200 en jsdom, no incidencia demostrada en producción.

Allowlist exacta antes de producto: `app/portal/(app)/facturas/[code]/reportar/PaymentReportForm.tsx`, `lib/portal/__tests__/payment-report-ui.test.tsx` (expectativa del literal conservado), `lib/portal/__tests__/payment-report-literal-0687.test.tsx` (hidratación/focal), `docs/specs/0687-rebrand-cifras-formato-ve/qa/reporte-pago-literal.cjs` (banco local), `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` y este handoff. Runtime autorizado solo input, placeholder, instrucciones y relación accesible; sin cambios a submit, acciones, auth, DB, documentos, idempotencia ni lógica monetaria.

## COMPLETADO

Campo text con inputMode decimal; conserva texto y el validador existente lo interpreta. Placeholder 0,00 e instrucciones accesibles de separador/precisión, sin step/min nativos que compitan con el contrato compartido. No se añaden conversión, parser, estado o camino de envío alternativos. Focal y banco SSR/hidratado aprobados; producto, pruebas y banco quedan en un commit local.

## VALIDACIÓN

PASÓ focal único autorizado por Dirección msg_165a3c78e54f: **60/60**, dos archivos, maxWorkers=1, 53,37 s; 36 casos nuevos SSR/hidratación y 24 UI existentes. PASÓ ESLint focal y diff --check. Recibo LOCALAPPDATA/DTD-rebrand-evidencia/task_a15dcc39719a/focal.log. Vite emitió advertencia sobre futuro configLoader native; exit final 0. Se usa junction local de node_modules al checkout frozen existente, con lock del hijo/alternativa/instalación idéntico SHA256 FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D; sin instalación ni .env.

PASÓ build del banco: 460 candidatos CSS real. Tras relevo físico F13 msg_05fa7d042517, PASÓ navegador exit0: **80 recorridos** (16 antes y 64 después) + **2 recuperaciones inciertas**, motores seriales. Cero errores de página y peticiones externas; contextos/browser cerrados en finally. Cada caso monta SSR real de PaymentReportForm e hidrata React; baseline se lee por git show de la base y candidato desde archivo propio. Las acciones son callbacks de memoria; el validador compartido real se ejecuta tanto en cliente como en el doble de acción. Archivo sintético con MIME/size, sin afirmar validación backend de firma/contenido. Nunca se carga la acción real.

Windows win32 10.0.26300, Chromium 159.0.8154.6 y WebKit 27.2 (Playwright 1.65.1), headless, viewport390×844; locale solicitado y navigator.language observados es-VE. No es Safari/iOS real. El rótulo nativo de archivo de WebKit apareció en inglés: no se afirma localización de todos los controles del SO. Versiones cotejadas contra lock: React/DOM19.3.1, Tailwind/postcss4.3.5, tsx4.23.15, esbuild0.28.1; recibo dependencias.json. No se instalaron motores.

Antes en Chromium, teclear e insertar 12,50 entregó 1250 y 0,50 entregó050→50; WebKit convirtió esas comas en punto y entregó12.50/0.50. Ambos motores conservaron12e2 y el validador lo rechazó: no reproducen la normalización a1200 de jsdom del recibo original. Después ambos conservan literalmente 12.50/12,50/0,50 y el validador entrega exactamente12.5/12.5/0.5. Exponentes, miles mixtos/repetidos, precisión excedida, incompleto, vacío, cero, negativo y sobretope producen error local con foco y cero calls del doble. El máximo9999999,99 se acepta. La recuperación conserva literal, FormData, proof, request_id y report_id; segundo intento tiene sameData/sameProof=true y recibo sintético concordante.

El pegado del banco se modela mediante portapapeles virtual por documento y Playwright keyboard.insertText, sin asignar value ni leer/escribir Clipboard API o portapapeles del SO. Es inserción por el motor, no prueba de permisos/atajos de pegado del SO. El teclado usa eventos del protocolo por carácter. Se registrará esa distinción junto a locale/plataforma; nunca se afirmará pegado nativo del sistema.

Evidencia local: LOCALAPPDATA/DTD-rebrand-evidencia/task_a15dcc39719a/{focal.log,navegador.log,dependencias.json,banco/manifest.json,banco/navegador.json}. Cuatro PNG de teclas/inserción por motor, escala1; WebKit pegado inspeccionado. El manifest conserva fuente/CSS/lock; recibo-final.json añade SHA de cierre. El parcial es custodia de progreso, no otra corrida. Límites: no teclado virtual, lector de pantalla, Safari físico, servicios, cuenta autenticada, documentos reales ni incidencia productiva. NO EJECUTADO verify/tipos/build Next generales por coordinación con integrador; no duplicarlos.

Reproducción con dependencias frozen propias o --deps-root explícito (locks iguales): `node docs/specs/0687-rebrand-cifras-formato-ve/qa/reporte-pago-literal.cjs --mode build --out <nuevo-directorio> [--deps-root <checkout>]`; luego en turno concedido `--mode serve --out <mismo-directorio>` y `--mode verify --out <mismo-directorio>`. Build rechaza salida ocupada, verify rechaza recibo navegador.json existente. Serve liga127.0.0.1:8793 y verificador aborta toda petición externa; no copiar .env ni usar portapapeles personal. No repetir ahora: recurso ya cedido.

## COMMITS

Un commit selectivo local; SHA exacto en recibo-final.json y mensaje al Director. No cierre global de SDD-0687.

## PR / BRANCH

SoftAgentes/reporte-pago-0687-literal; sin push, PR ni despliegue.

## PENDIENTES DE ESTA TAREA

Revisión independiente e integración del Director; gates conjuntos del integrador. No hay comprobación focal pendiente de este encargo.

## FUERA DE ALCANCE DETECTADO

No inferir pagos históricos erróneos ni incidencia en producción. dtd-cerebro pull ff-only rechazado por divergencia previa, preservada sin rebase/push. No instalar motores ni cambiar servicios.

## HANDOFF AL DIRECTOR

Focal cerrado exit0 y liberado a Compra para su coordinación ligera mediante msg_af85ec9478e1; Dirección avisada msg_ac7a6aa0d70f. Tras banco exit0, servidor Node78700 cotejado por CommandLine y detenido; puerto8793 sin listener; ambos browser/contextos cerrados. Relevo directo a Costing ctx_7aec954da956 mediante msg_0850f9c43b8b y Dirección avisada msg_5ff6dbc7ebd9. No quedan procesos propios intensivos ni se iniciarán nuevas corridas. Claim se libera al cerrar escritura, sin borrar árbol ni rama.

Gobernanza: cumplimiento acotado NUM-01/SDD§4.2 (dinero2, rango preservado), FRM-01 (texto/archivo conservado y corrección), ERR-01/A11Y-01 (error local relacionado y foco). No aplica cambiar NumericInput de Studio: este consumidor Portal conserva su validador compartido existente por alcance explícito. Sin cambio de políticas/cápsula ni promoción de componente. Impacto documental: allowlist y resultado en spec; contrato/banco y límites en este handoff.
