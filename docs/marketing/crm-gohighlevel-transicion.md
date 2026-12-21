# CRM: transición de Kommo a GoHighLevel — DTD Cargo

> **Qué es:** el informe de decisión y el plan de transición para mover el CRM de DTD Cargo de Kommo a
> GoHighLevel (GHL), canal por canal, sin perder la operación comercial que hoy corre por WhatsApp.
> Cubre el plan y los costos, la estructura de cuentas para varias empresas, cómo seguir viendo el CRM
> dentro de Studio, la frontera con el ERP (incluida la facturación), la migración de datos, la
> privacidad y las fases.
>
> **Documentos hermanos:** la guía paso a paso de configuración está en
> [`crm-gohighlevel-configuracion.md`](crm-gohighlevel-configuracion.md); el catálogo de funciones y las
> recetas de automatización, en [`crm-gohighlevel-automatizaciones.md`](crm-gohighlevel-automatizaciones.md);
> la evaluación de privacidad del proveedor, en
> [`../legal/privacidad/evaluacion-proveedor-gohighlevel.md`](../legal/privacidad/evaluacion-proveedor-gohighlevel.md);
> la actualización fiscal, en
> [`../specs/0073-fiscal-seniat-libros-iva/assets/seniat-research-2026-10.md`](../specs/0073-fiscal-seniat-libros-iva/assets/seniat-research-2026-10.md).
>
> **Base:** inventario del repo (integración Kommo, captura de leads, Studio, facturación) y cuatro
> investigaciones web del 2026-10-13 con verificación adversarial contra fuente primaria (help center y
> páginas de precios de HighLevel, documentación de la API, Meta, Kommo, Stripe). Cada cifra lleva su
> fuente al final; lo que no se pudo comprobar dice **NO VERIFICADO**.
>
> **Decisiones de Sam (2026-10-13):** GoHighLevel en plan Starter de US$97; DTD Cargo primero; migración
> paso a paso; fecha de corte a decidir después. **Ruta de cuenta elegida:** arrancar ya en la subcuenta
> que entregó la agencia «Imperio Digital» y abrir la agencia propia después.
>
> **Estado:** propuesto · 2026-10-13. Nada de esto está configurado ni conectado todavía.

---

## 0 · Resumen ejecutivo

**La recomendación.** GoHighLevel sirve a DTD si se usa como sistema de **relación y conversación**
(WhatsApp, Instagram, Facebook, email, IA, automatizaciones, reseñas) y Studio sigue siendo la fuente de
verdad de clientes, estimados, embarques, facturas, saldo, referidos y fidelización. El cambio se hace
**canal por canal**: primero Instagram y Facebook, después email y datos, y WhatsApp al final, el día del
corte, porque un número de WhatsApp solo puede vivir en un proveedor a la vez.

**Lo que se gana frente a Kommo.**
- Usuarios ilimitados: cada persona del equipo con su propio acceso, en vez de una licencia compartida.
- Workflows completos, IA conversacional con traspaso a humano, email marketing, reseñas de Google por
  WhatsApp, calendarios, cursos y comunidad, dentro del mismo plan.
- Una sola cuenta de agencia para varias empresas (subcuentas), cuando Sam abra la agencia propia.

**Lo que se pierde o cuesta.**
- WhatsApp solo por la API oficial de Meta, con plantillas aprobadas y cobro por mensaje.
- El historial de chats de Kommo no pasa a GHL sin desarrollo propio.
- Los 4 agentes de IA y los 4 salesbots se reconstruyen como bots y workflows.
- La interfaz está en español, pero partes del sistema (correos, IA) salen en inglés si no se configuran.
- Los datos viven en EE. UU. y el soporte opera desde India: hay que corregir la política de privacidad
  antes de cargar clientes reales.

**Costo mensual de referencia** (agencia propia; en la subcuenta de Imperio Digital los precios los pone
Imperio):

| Concepto | Monto |
|---|---|
| Plan Starter | US$97 |
| WhatsApp | US$10 por subcuenta (Imperio cobra US$11) |
| Mensajes de Meta | variable: US$0,0740 por plantilla de marketing y US$0,0113 por utilidad en Venezuela |
| IA por uso | estimado bajo US$50 con el volumen actual (NO VERIFICADO hasta medir 30 días) |
| Email | US$0,675 por cada 1.000 correos |

Kommo hoy cuesta unos US$74 al mes (1 licencia Pro más el paquete de IA). GHL no es más barato en
bruto: gana cuando el equipo usa varios accesos, cuando se automatiza lo que hoy se hace a mano y cuando
entran otras empresas de Sam.

**Lo que hace falta ahora mismo** (detalle en la sección 10):
1. Acuerdo escrito con Imperio Digital antes de cargar clientes reales.
2. Verificación de Meta Business de DTD.
3. Saber cómo está conectado el WhatsApp en Kommo y cuándo vence su prepago.
4. Pruebas técnicas del día 1 en la subcuenta (token de API, mensajes de WhatsApp, MCP).
5. Política de privacidad actualizada (tarea Worker con SDD).

---

## 1 · Punto de partida: Kommo hoy

Datos del repo; las cifras de volumen son mediciones fechadas que trae la propia documentación.

| Tema | Estado | Fuente |
|---|---|---|
| Plan | Kommo Pro, US$45 por licencia, **1 licencia** compartida (hasta 5 sesiones abiertas) | [`kommo-estado-y-pendientes.md`](kommo-estado-y-pendientes.md) |
| IA | Paquete de 5.000 créditos por US$29/mes; se agotó dos veces en agosto; recomendación pendiente de subir a US$99 | ídem |
| Volumen | ~3.046 leads (2.402 perdidos, 243 ganados), ~3.228 contactos, ~460 leads nuevos al mes, ~50 activos | runbook de consolidación, specs 0245 y 0270 |
| Embudo | Uno solo, «Ventas DTD», de 7 etapas: Incoming leads, Contacto inicial, Recontacto, Estimado enviado, Negociación, Logrado con éxito, Ventas perdidos | [`../runbooks/kommo-consolidacion-embudo-unico.md`](../runbooks/kommo-consolidacion-embudo-unico.md) |
| Canales | WhatsApp por la API oficial de Meta (número principal y un segundo número sin uso desde enero de 2026), Instagram y Facebook (mensajes y comentarios) | ídem |
| IA y bots | 4 agentes (Entrada, Cotizador, Reenganche, Post-venta) con tope de 2 respuestas; 4 salesbots de «ping 23 h»; 11 salesbots viejos apagados | [`kommo-estado-y-pendientes.md`](kommo-estado-y-pendientes.md), [`../runbooks/kommo-salesbots-inventario.md`](../runbooks/kommo-salesbots-inventario.md) |
| Integración con Studio | Bidireccional: sync diario, webhook en tiempo real (incluye cada mensaje con su fecha), cola de escritura cada 15 min, alta de clientes desde `/registro` (todavía en modo ensayo) | specs 0043, 0083, 0084, 0244, 0256, 0270 |

**Lo que este punto de partida implica.**
- El equipo comercial es, en la práctica, una persona. Un CRM caro en funciones no rinde si nadie lo opera:
  la automatización tiene que reemplazar trabajo, no agregarlo.
- Casi toda la captura del sitio termina en `wa.me` sin guardar nada. El valor de GHL está en que cada
  conversación nazca como contacto con su origen.
- El 94,5 % de los leads de Kommo no tiene email. El canal es WhatsApp; el email es complemento.

---

## 2 · GoHighLevel frente a Kommo, con crítica

| Dimensión | Kommo (hoy) | GoHighLevel | Comentario |
|---|---|---|---|
| Precio | Por usuario, prepago mínimo de 6 meses; Pro US$45 | Plano: Starter US$97/mes con usuarios ilimitados | Con 1 usuario Kommo es más barato; con 3 o más, GHL empata o gana |
| WhatsApp | API oficial y «WhatsApp Lite» no oficial gratis | Solo API oficial de Meta, US$10/mes por subcuenta más Meta | Sin cambio de costo por mensaje si hoy ya es API oficial |
| Instagram y Facebook | Mensajes y comentarios | Mensajes, comentarios con respuesta automática y DM | Equivalentes |
| Automatización | Salesbot y Digital Pipeline (desde Advanced) | Workflows completos (~80 disparadores, ~90 acciones) en todos los planes | GHL más potente; curva de aprendizaje mayor |
| IA conversacional | Agentes por créditos | Conversation AI por uso, Growth US$50 o Unlimited US$97 | GHL tiene tope de mensajes y traspaso a humano nativos |
| Email marketing | Básico | Completo, US$0,675 por cada 1.000 | Gana GHL |
| Reseñas de Google | No | Pedido por WhatsApp y respuesta con IA | Gana GHL |
| Cursos y comunidad | No | Incluidos | Útil para Academia y Club DTD |
| Reportes | Pobres | Dashboards ilimitados; sin fórmulas ni reporte por asesor en Starter | Las tasas se calculan en Studio |
| API y eventos | API v4, 7 llamadas/s, webhooks | API v2; webhooks solo con app OAuth (plan en duda en Starter) | Ver sección 5 |
| Español | Interfaz y ayuda en español | Interfaz en español; correos e IA requieren configuración | Revisar en la prueba |
| Cobros | No aplica en Venezuela | No aplica en Venezuela (sin pasarela nativa para entidades venezolanas) | Empate: el cobro sigue en Studio |
| Varias empresas | Una cuenta por empresa | Agencia con subcuentas | Gana GHL |
| Datos | Ubicación no declarada en el inventario de terceros | EE. UU. (GCP y AWS), soporte desde India | Exige actualizar la política |

**Cuándo GHL pierde.** Si DTD dependiera del WhatsApp Lite gratuito, si el español completo en todo fuera
requisito, si se necesitara cobrar dentro del CRM o si quedara un prepago largo en Kommo sin usar.

**Alternativas consideradas como control** (precios de terceros, NO VERIFICADOS en detalle): Bitrix24
Basic (unos US$49 planos, 5 usuarios, WhatsApp incluido), Zoho Bigin (US$7-18 por usuario), HubSpot
Starter (US$20 por asiento, WhatsApp limitado a planes superiores), respond.io y Wati (fuertes en
WhatsApp, débiles como CRM). Ninguna cubre a la vez varias empresas, automatización e IA al precio de
Starter.

---

## 3 · Estructura de cuentas para varias empresas

**Recomendación de fondo:** una sola **agencia propia** con una **subcuenta por empresa**. Starter da 3
subcuentas; la 4.ª obliga a Unlimited (US$297). Cuentas independientes solo para una empresa con socios
distintos o que convenga aislar.

| Empresas | Agencia Starter | Agencia Unlimited | Cuentas Starter separadas |
|---|---|---|---|
| 2 | US$117 | US$317 | US$214 |
| 3 | US$127 | US$327 | US$321 |
| 4 | no aplica | US$337 | US$428 |
| 5 | no aplica | US$347 | US$535 |

Montos con WhatsApp de US$10 por empresa, sin mensajes ni IA.

**Qué se comparte y qué se aísla.** La agencia comparte facturación, wallet, usuarios de agencia,
snapshots y dominios por defecto. Cada subcuenta aísla contactos, conversaciones, pipelines, workflows,
WhatsApp (un WABA por subcuenta), integraciones de Meta y Google, y su dominio de envío.

**Riesgos de una sola agencia.** Una subcuenta con spam puede arrastrar la suspensión de toda la agencia.
Un pago rechazado deja 21 días de acceso y bloquea a los 30 para todas las empresas. Al cancelar, los datos
se borran a los 90 días. Mitigación: opt-in estricto en todas las empresas, tarjeta de respaldo, segundo
administrador y exportaciones mensuales.

### 3.1 · La cuenta de hoy: subcuenta de Imperio Digital

Revisado en la cuenta el 2026-10-13, sin cambiar nada:

| Qué | Estado |
|---|---|
| Tipo | Subcuenta «DTD Cargo, Valencia, Carabobo» de la agencia «Imperio Digital»; no hay vista de agencia |
| Plan | No visible: es el de Imperio Digital |
| Gasto | US$0, ninguna factura; tarjeta registrada en la subcuenta |
| Token de API | Disponible: el botón «Crear Nueva Integración» está activo |
| WhatsApp | Disponible a US$11/mes (HighLevel cobra US$10: Imperio lo revende con recargo) |
| Usuarios | Uno, con rol de administrador de la subcuenta; puede añadir usuarios |
| Interfaz | En español |

**Sirve para arrancar, con límites de control.** Imperio Digital ve los datos, decide qué funciones se
activan, fija los precios de lo que se paga por uso y puede suspender la subcuenta. Cada empresa adicional
la tendría que crear Imperio. Lo que solo hace una agencia (menús personalizados, snapshots propios, apps de
agencia) queda en sus manos.

**Condición para cargar clientes reales: acuerdo escrito con Imperio Digital** con cinco puntos:
1. Plan y funciones activas: WhatsApp, IA, API, workflows premium.
2. Precio mensual y recargo sobre WhatsApp, IA y email; tarjeta y fechas de cobro.
3. Confidencialidad: su personal no entra a la subcuenta sin autorización de DTD.
4. Salida: a pedido de DTD, transfieren la subcuenta o entregan un snapshot y la exportación completa, sin
   conservar datos.
5. Costo de crear subcuentas para las otras empresas.

Sin ese acuerdo, la subcuenta sirve para configurar y probar con datos internos del equipo.

### 3.2 · La agencia propia, después

- Sam no pudo pagar con su tarjeta en el alta. Opciones: la página de alta de afiliados de HighLevel, que
  según su ayuda oficial soporta mejor la verificación 3DS; una tarjeta emitida fuera de Venezuela; o el
  chat de soporte de HighLevel.
- Como nunca le pagó directamente a HighLevel, Sam cuenta como cliente nuevo y le corresponde la prueba
  oficial de 14 días (solo para clientes nuevos según la ayuda oficial).
- **No** abrir varias cuentas para encadenar pruebas: los términos permiten vetar a la persona.
- **No** usar formularios de afiliado de 30 días si ya se es cliente: pueden pasar la cuenta a Agency Pro
  (US$497).
- Lista para el alta: plan Starter **mensual**; correo distinto al de la subcuenta de Imperio; tarjeta y una
  de respaldo; zona horaria de Caracas; idioma español; 2FA con app autenticadora; segundo administrador;
  recordatorios el día 11 y el 12 de la prueba.
- Al abrir la agencia propia, la configuración de la subcuenta de Imperio puede viajar por un snapshot
  compartido por enlace (si Imperio lo genera); los contactos, por exportación CSV. Después se retira la
  tarjeta de la subcuenta de Imperio.

---

## 4 · Plan, add-ons y costos que corren por uso

| Concepto | Precio | Nota |
|---|---|---|
| Starter | US$97/mes o US$970/año | 3 subcuentas, usuarios y contactos ilimitados. Pagar **mensual** hasta que el corte esté estable |
| WhatsApp | US$10/mes por subcuenta, a la tarjeta de la agencia | Más Meta por mensaje entregado |
| Meta, «Rest of Latin America» (incluye Venezuela) | Marketing US$0,0740; utilidad y autenticación US$0,0113 | Tarjeta de Meta vigente desde el 2026-07-01. HighLevel dice cobrar con 5 % extra, en duda |
| Mensajes de servicio | Desde 2026-10-01 Meta los cobra a tarifa de utilidad | HighLevel afirma 1.000 gratis por número al mes; Meta no lo menciona. Presupuestar el peor caso |
| IA (AI Employee) | Pago por uso; Growth US$50 por subcuenta (1.000 respuestas); Unlimited US$97 | Empezar por uso con tope de gasto con bloqueo |
| Ejecuciones premium (Inbound/Custom Webhook, Custom Code, Sheets, Slack) | 100 gratis de por vida por subcuenta, luego US$0,01 | Workflow Pro desde US$10/mes por 10.000 |
| Email | US$0,675 por cada 1.000 | Verificación de emails US$2,50 por cada 1.000 |
| SMS y telefonía | No aplica en Venezuela | Sin números locales; SMS a +58 a US$0,2257 por segmento y sin respuesta |

**Trampas.** La recarga automática de la wallet no se puede desactivar: si el saldo queda en negativo se
detienen WhatsApp, email e IA a la vez. La IA no trae tope de gasto por defecto. Subir de plan cobra al
instante. HIPAA no se debe activar nunca: es irreversible.

**Estimado mensual para DTD** (inferencia con el volumen actual, no medición):
- Cadencia de seguimiento: hasta 4 plantillas de marketing por lead que no responde (~US$0,30). Con 460
  leads al mes y la mitad sin responder, unos US$70.
- Avisos de embarque: ~5 plantillas de utilidad por embarque (~US$0,06).
- Respuestas libres dentro de la ventana: gratis o US$0,0113 según cuál regla resulte vigente.
- IA: pocos dólares por uso con ~2 respuestas por lead.

Conviene medir el primer mes en la wallet antes de elegir plan de IA o de ejecuciones.

---

## 5 · Ver el CRM dentro de Studio

Hoy Studio muestra el CRM (`/studio/crm`: Dirección, Tablero, Asesor, Recuperación) porque guarda un espejo
de Kommo. Con GHL se reconstruye así.

**Respuesta corta:** el **MCP** de GoHighLevel sirve para que **Claude opere el CRM**, no para que Studio
vea los movimientos. El espejo se arma con **consultas periódicas a la API** (seguro en Starter) y, si la
prueba lo permite, con **avisos en tiempo real** de una app privada. Además, Studio puede aparecer dentro
de GHL como un menú.

### 5.1 · Qué necesita la pantalla de Studio

Embudos y etapas; oportunidades con etapa, estado ganado/perdido, valor, asesor, contacto y fechas;
usuarios; contactos con teléfono y email; y las fechas del último mensaje entrante y saliente. El texto de
los chats nunca se guardó: se abre en el CRM.

La parte de **lectura** del módulo es casi neutra (embudo, etapa, valor, asesor, fechas). Lo atado a Kommo
son los IDs numéricos (GHL usa texto), los estados fijos 142/143, los campos en JSON, la bandeja
«unsorted» y toda la **escritura** (acciones, cola y función), que se reescribe.

### 5.2 · Opciones evaluadas

| Opción | Qué es | Cubre | Costo | Esfuerzo | Veredicto |
|---|---|---|---|---|---|
| A · Webhooks de app privada | App OAuth privada del Marketplace con 77 eventos firmados (contactos, oportunidades, mensajes entrantes y salientes, notas, tareas, usuarios) | Todo lo que Kommo da hoy, en segundos | US$0 por evento | Alto | Recomendada si la app se instala en Starter (en duda) |
| B · Consultas periódicas | Token de subcuenta; oportunidades, contactos y el feed de mensajes cada 2-5 min | Todo, con minutos de demora | US$0; 3.000-5.000 llamadas al día de 200.000 | Medio | **Recomendada para arrancar** |
| C · Acciones de workflow | «Webhook» estándar hacia Studio desde disparadores | Etapas, respuestas del cliente, notas, tareas; no mensajes salientes ni borrados | US$0 la estándar; US$0,01 la Custom | Bajo | Respaldo |
| D · Sin código | Zapier, Make, n8n | Menos que A o B | Se suma al plan | Bajo-medio | Descartada |
| E · GHL dentro de Studio | Iframe o enlaces | Iframe imposible (GHL lo bloquea); enlaces «Abrir en GHL» sí | US$0 | Bajo | Enlaces, complementaria |
| F · Studio dentro de GHL | Menú personalizado (Custom Menu Link) en modo iframe | Vista de búsqueda de cliente con embarques y saldo | US$0 | Bajo-medio | Complementaria; solo la crea una agencia |
| G · MCP | Servidores oficiales de pregunta y respuesta | No avisa cambios | US$0 de tarifa | Bajo | Para operar con Claude, no para el espejo |

### 5.3 · Recomendación en tres capas

1. **Espejo en Studio:**
   - Consultas cada 2-5 minutos con el token de la subcuenta (`POST /opportunities/search`,
     `POST /contacts/search`, `GET /conversations/messages/export`) y recarga diaria de pipelines,
     usuarios, campos y tareas.
   - Si la app privada se instala en la subcuenta, se suman los webhooks y las consultas quedan como
     reconciliación diaria.
   - El receptor vive en `app/api/webhooks/ghl/route.ts`, con el patrón de Resend inbound: firma en
     cabecera, nunca secreto en la URL, adaptador del proveedor y núcleo neutro.
   - Se escribe en tablas `crm_*` neutras con IDs de texto y estado abierto/ganado/perdido, para que el
     módulo deje de depender del proveedor.
2. **Operar con IA:** conector oficial de HighLevel para Claude
   (`https://services.leadconnectorhq.com/mcp/anthropic/v2`), con permisos de solo lectura al inicio, para
   preguntar por el embudo, resumir conversaciones y crear tareas. Si no conecta en la subcuenta, el
   endpoint `/mcp/` con el token de subcuenta es la alternativa.
3. **Studio dentro de GHL:** un menú «Studio · Cliente» con una vista de búsqueda por teléfono o correo
   (embarques, saldo, nivel). Lo crea la agencia: mientras DTD esté en la subcuenta de Imperio, hay que
   pedírselo o esperar a la agencia propia.

### 5.4 · Pruebas del día 1 en la subcuenta

1. Crear el token de integración y llamar a `POST /opportunities/search` y
   `GET /conversations/messages/export`. Mandar un WhatsApp de prueba y ver con qué tipo y dirección llega.
2. Crear una cuenta gratuita de desarrollador y una app privada con un solo evento (`ContactUpdate`),
   instalarla en la subcuenta y ver si llega el aviso firmado. Si falla, se quedan las consultas
   periódicas.
3. Conectar el conector de Claude con solo lectura y listar el pipeline.
4. Crear un workflow con «Customer Replied» y la acción «Webhook» estándar hacia un endpoint de prueba, y
   confirmar que no lleva etiqueta Premium ni descuenta de la wallet.
5. Leer las cabeceras `X-RateLimit-*` de la primera respuesta.
6. Abrir los tres enlaces profundos (contacto, oportunidad, conversación) con IDs reales.

**Si algo falla:** sin app privada, consultas periódicas más acciones de workflow para las alertas; sin
token, acciones de workflow y enlaces como mínimo viable, y pedir confirmación escrita a soporte antes de
pensar en otro plan. No se paga Agency Pro solo por los webhooks.

---

## 6 · Frontera CRM–ERP y facturación

| Vive en GHL | Vive en Studio |
|---|---|
| Contacto y su conversación, oportunidad (etapa, valor, asesor), marketing, reseñas, citas, cursos y comunidad | Cliente maestro, Shipping Mark, estimados y tarifas, embarques y tracking, facturas, cobros, saldo, referidos, fidelización, documentos |

GHL recibe de Studio solo lo que necesita para avisar y segmentar: fecha del último embarque, estado y
número de guía, saldo y su vencimiento, nivel, CBM y USD cotizado. Nunca documentos de identidad completos
ni facturas.

### 6.1 · Facturación: ¿conviene emitir la factura al recibir la mercancía?

**Hoy.**
- Las facturas de Studio **no son fiscales**: no tienen número de control y el módulo fiscal está apagado.
- El modelo legal cobra el flete en nombre de la Operadora con un recibo que «NO constituye factura
  fiscal». Aun así, el PDF de Studio se titula «Factura» y lleva el RIF de DTD Services: hay que revisarlo
  con el contador y la abogada.
- El precio sale de la medida en el almacén de China.
- El cobro arranca 5 a 10 días antes de que la carga llegue al puerto.

**Norma** (resumen; detalle y fuentes en la
[investigación fiscal de octubre](../specs/0073-fiscal-seniat-libros-iva/assets/seniat-research-2026-10.md)):
- En servicios, el IVA nace con lo primero entre factura, ejecución, pago, exigibilidad o entrega (Ley de
  IVA, art. 13).
- Desde agosto de 2026 ya no hace falta homologar el software propio (Providencia SNAT/2026/00084), pero
  el número de control sigue viniendo de una imprenta autorizada.

**Postura:**
1. **Facturar al liquidar la llegada tiene base legal** con «Pagas al llegar». Regla a validar con el
   contador: **factura fiscal en el primer evento entre el cobro y la liquidación de llegada.** Quien paga
   con el aviso anticipado recibe la factura al pagar; quien recibe a crédito, al entregar.
2. **Antes de la factura, una liquidación marcada «Documento no fiscal»** con el monto exacto, que alimenta
   el aviso de cobro.
3. **Studio emite y GHL avisa:**
   - Studio llama a la API de una imprenta digital, guarda el número de control y el PDF, y lo envía.
   - Studio avisa a GHL por una cola de salida.
   - GHL actualiza el valor y el saldo y manda plantillas de utilidad («tu carga llegó», «recibimos tu
     pago», «saldo vencido»).
   - GHL no factura: no cobra en Venezuela, no es fiscal y duplicaría la verdad.
4. **Antes de construir:** reunión con el contador (con las 11 preguntas de la investigación) y con la
   abogada. Sam aclara dónde se emite hoy la factura fiscal real.

---

## 7 · Migración de datos

**Qué migra.**
- Contactos vivos con su teléfono en formato internacional (+58 y 10 dígitos).
- Oportunidades abiertas y ganadas, con su etapa y valor.
- Etiquetas y campos personalizados.
- Notas, como texto con su fecha original al inicio («[2026-03-04 · asesor] …»).

**Qué no migra o se decide aparte.**
- El historial de chats de WhatsApp e Instagram: GHL no tiene importador. La API de Kommo lo permite en
  planes Pro y GHL acepta mensajes entrantes con fecha por API, pero exige desarrollo. Mientras tanto,
  Kommo queda en lectura hasta su vencimiento.
- Los adjuntos.
- Los salesbots y agentes, que se reconstruyen.
- Los **2.402 leads perdidos viejos:** el 79 % tiene más de un año. Migrarlos completos choca con el
  principio de temporalidad de la revisión de privacidad. Se propone importar solo los que tengan
  consentimiento o interacción reciente, y reactivar al resto por email antes de decidir.

**Reglas del importador de GHL.**
- Teléfonos en formato E.164: un teléfono mal formado deja al contacto sin número, y en DTD eso es perder
  el WhatsApp.
- Deduplica automáticamente por email y teléfono. Ojo con empresas que comparten teléfono de oficina.
- Una sola nota de hasta 5.000 caracteres por contacto.
- No tiene deshacer.
- Exige crear antes pipelines, etapas, campos y usuarios.
- Límite por archivo: 20-30 MB según el artículo; probar con un lote pequeño.

**Orden.**
1. Exportar Kommo por API a una tabla intermedia, no por los archivos de 500 leads.
2. Limpiar y deduplicar.
3. Piloto de 20-50 contactos y revisión en pantalla.
4. Olas: activos primero, ganados después.
5. Delta final el día del corte.

---

## 8 · WhatsApp: el corte

- **Un número vive en un solo proveedor.** No hay periodo paralelo para el canal principal: el día del
  corte Kommo deja de recibirlo.
- **Ruta para el número principal:** «Migrating from an existing BSP» en GHL. Exige el negocio verificado
  en Meta, la verificación en dos pasos del número apagada y el nombre visible aprobado. Conserva el
  nombre, la calidad, los límites y las plantillas aprobadas; el historial no viaja. Meta dice que el
  registro es inmediato; el «enfriamiento de semanas» que menciona HighLevel no aparece en Meta (NO
  VERIFICADO).
- **Ensayo sin riesgo:** mover primero a GHL el **segundo número**, que no se usa desde enero de 2026.
- **Coexistencia** (app y CRM en el mismo número) existe, pero solo para números que están en la app de
  WhatsApp Business, no en la API: no aplica al número principal.
- **Límites de Meta:** por portafolio de negocio, compartidos por todos sus números. 250 destinatarios
  únicos al día sin verificar y 2.000 con el negocio verificado; luego escala.
- **Plantillas:** se aprueban antes del corte. Los avisos de embarque y de saldo, en tono transaccional
  para que Meta los clasifique como utilidad y no como marketing.
- **Fecha:** fuera de Black Friday (27-nov) y de la temporada alta. Hay dos ventanas candidatas: la semana
  del 30-nov o después del cierre por Año Nuevo Chino (6-feb-2027). La decide Sam.

---

## 9 · Privacidad y cumplimiento

Resumen; el detalle con veredictos está en la
[evaluación del proveedor](../legal/privacidad/evaluacion-proveedor-gohighlevel.md).

- La política pública (`app/privacidad/page.tsx`) dice que los datos identificatorios se tratan en
  Venezuela y no nombra ningún CRM. **Hay que corregirla antes de cargar clientes reales** en GHL. Es una
  tarea Worker con SDD.
- En la subcuenta de Imperio Digital hay **dos terceros**: HighLevel (EE. UU., soporte en India, IA con
  OpenAI) e Imperio Digital, que tiene acceso de agencia. Los dos van al inventario de terceros.
- **Minimización:**
  - A GHL van nombre, teléfono, email, Shipping Mark, ciudad, tipo comercial, origen y los campos de
    embarque y saldo.
  - No van la cédula o el RIF completos (hoy `kommo-push-client` los manda: no repetirlo), ni fotos de
    documentos, ni facturas.
- **Consentimiento:** el opt-in de marketing por WhatsApp existe como columna en Studio pero nada lo
  escribe. Las campañas de marketing por WhatsApp esperan a que exista.
- **Borrado:** el borrado en Studio tiene que propagarse a GHL. El sync de Kommo nunca borró; no se repite.

---

## 10 · Plan de transición por fases

S1 = semana del 2026-10-19. Las semanas son orientativas.

| Fase | Semanas | Qué se hace | Quién | Datos reales |
|---|---|---|---|---|
| 0 · Verificaciones | S1 | La lista de abajo | Sam | No |
| 1 · Privacidad (bloqueante) | S1-S2 | Evaluación cerrada; política publicada nombrando GHL y la transferencia; acuerdo con Imperio | Tarea Worker + Sam | — |
| 2 · Cimientos | S1-S2 | Subcuenta en español, zona Caracas, usuarios nominales, pipeline, campos, etiquetas, deduplicación por teléfono, permisos de WhatsApp, email con SPF/DKIM/DMARC, topes de gasto | Sam con la guía | No |
| 3 · Primer canal: Instagram y Facebook | S2 | Conectarlos a GHL y apagar ese mismo día los bots de Kommo en esos canales; captura de comentarios; Reviews AI | Sam | Sí, tras la fase 1 |
| 4 · Email y datos | S3-S5 | Piloto de importación y olas; recompra y reactivación por email; newsletter; Black Friday por email e Instagram | Sam o Worker | Sí |
| 5 · Puente Studio→GHL | S1-S6 | Studio escribe por API los campos de contacto y oportunidad; espejo `crm_*` | Tareas Worker con SDD | Sí |
| 6 · Ensayo de WhatsApp | S3-S6 | Segundo número en GHL, plantillas aprobadas, «Manuel – Entrada» en modo sugerido, alerta de 24 h, cadencia | Sam con la guía | No |
| 7 · Corte de WhatsApp | A decidir | Congelar Kommo, delta final, migrar el número, encender los workflows, apagar las funciones de Kommo en Studio, Kommo en lectura | Sam + Director | Sí |
| 8 · Después del corte | Corte +1 a +6 sem. | Avisos de embarque y saldo, reseñas, reactivación por WhatsApp, tablero semanal, Cotizador | Sam + Worker | Sí |

**Fase 0, lista para Sam:**
1. Acuerdo escrito con Imperio Digital (los cinco puntos de la sección 3.1).
2. Pruebas del día 1 de la sección 5.4.
3. Tarjeta de respaldo y segundo administrador con app autenticadora.
4. Meta Business de DTD: verificado o no, y nombre visible aprobado. Si no, iniciar la verificación con
   acta constitutiva y RIF.
5. WhatsApp en Kommo: confirmar en WhatsApp Manager la WABA del número y quién es el socio; contar los
   mensajes salientes de 3 meses.
6. Kommo: fecha de fin del prepago; preguntar por escrito cuánto conservan los datos al vencer; descargar
   el respaldo.
7. Empresas del primer año.
8. Portafolio de Meta: uno por persona jurídica o uno compartido (una WABA no se mueve de portafolio
   después).
9. Búsqueda OFAC de cada razón social y de Sam, con captura.
10. Fecha candidata del corte.

---

## 11 · Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| La subcuenta es de un tercero que controla datos, precios y acceso | Acuerdo escrito; datos internos hasta firmarlo; agencia propia como objetivo |
| API o webhooks no disponibles en el plan | Consultas periódicas y acciones de workflow; pruebas del día 1 antes de construir |
| Wallet en cero corta WhatsApp, email e IA a la vez | Umbral holgado, tarjeta de respaldo, alerta de saldo, revisión semanal el primer mes |
| Gasto de IA sin tope | Límite con «Block AI at the limit» antes de encender bots |
| Plantillas reclasificadas de utilidad a marketing (6,5 veces más caras) | Redacción transaccional, sin promoción |
| Corte de WhatsApp en temporada alta | Fecha fuera de Black Friday y diciembre; ensayo con el segundo número |
| Instagram y Facebook duplicados con Kommo | Apagar los bots de Kommo el mismo día en cada canal |
| Pérdida del historial de chats | Kommo en lectura hasta su vencimiento; exportación por API si se aprueba |
| Precio cambiado sin aviso por HighLevel | Pago mensual; revisión trimestral del costo |
| Suspensión de la agencia por una empresa con spam | Opt-in documentado en todas las empresas |
| Política de privacidad en falso | Corregirla antes de cargar datos reales |
| Pedido de reseñas filtrado por satisfacción | Prohibido por Google: pedir a todos, encuesta aparte |

---

## 12 · Decisiones pendientes de Sam

1. Firmar el acuerdo con Imperio Digital, o descartar la subcuenta.
2. Fecha del corte de WhatsApp.
3. Empresas que entran el primer año y portafolio de Meta.
4. Si los 2.402 leads perdidos viejos se migran, se reactivan por email o se descartan.
5. Lista única de «Tipo comercial» (propuesta en la guía de configuración).
6. Si la Academia y el Club van a GHL (el cliente tendría dos accesos) o se quedan en Studio.
7. Si «Manuel» se presenta como asistente virtual o como persona.
8. Reunión con el contador y la abogada sobre facturación.

---

## 13 · Fuentes principales (consultadas el 2026-10-13)

**HighLevel**
- Precios y planes: https://www.gohighlevel.com/pricing · términos (junio 2026): https://www.gohighlevel.com/terms-of-service
- API por plan (2026-08-18): https://help.gohighlevel.com/support/solutions/articles/48001060529-highlevel-api-documentation
- Integraciones privadas (2026-09-29): https://help.gohighlevel.com/support/solutions/articles/155000003054-private-integrations-everything-you-need-to-know
- Guía de precios (2026-08-22): https://help.gohighlevel.com/support/solutions/articles/155000001156-highlevel-pricing-guide
- WhatsApp, precios y cobro (2026-09-22): https://help.gohighlevel.com/support/solutions/articles/155000001428-whatsapp-pricing-billing-and-rebilling-guide
- Onboarding de WhatsApp (2026-07-16): https://help.gohighlevel.com/support/solutions/articles/155000008043-redesigned-whatsapp-onboarding-experience-in-highlevel
- Coexistencia (2026-09-02): https://help.gohighlevel.com/support/solutions/articles/155000003417-whatsapp-coexistence-feature
- Wallet y recarga (2026-08-12): https://help.gohighlevel.com/support/solutions/articles/155000005620-wallet-auto-recharge-and-smart-adjustment-settings
- Rebilling y wallets (2026-09-30): https://help.gohighlevel.com/support/solutions/articles/155000002095-rebilling-reselling-and-wallets-explained
- Funciones premium de workflows (2026-09-28): https://help.gohighlevel.com/support/solutions/articles/155000005678-how-to-enable-and-rebill-premium-features-for-workflows
- IA, precios (2026-09-28): https://help.gohighlevel.com/support/solutions/articles/155000006652-ai-product-pricing
- Importación CSV (2026-09-16): https://help.gohighlevel.com/support/solutions/articles/155000003905-importing-contacts-and-opportunities-via-csv
- Deduplicación (2026-04-07): https://help.gohighlevel.com/support/solutions/articles/48001181714-allow-duplicate-contacts-contact-deduplication-preferences-
- Reseñas por WhatsApp (2026-08-26): https://help.gohighlevel.com/support/solutions/articles/155000004326-how-to-send-review-request-via-whatsapp
- Idiomas (2026-06-29): https://help.gohighlevel.com/support/solutions/articles/155000000566-the-internationalization-of-highlevel-has-begun-
- Facturación de agencias (2026-09-16): https://help.gohighlevel.com/support/solutions/articles/48001208376-billing-related-questions-for-agencies
- Prueba solo para clientes nuevos (2026-04-09): https://help.gohighlevel.com/support/solutions/articles/48001212884-how-can-i-refer-affiliate-customers-to-highlevel-pro-
- MCP para Claude (2026-08-06 y 2026-08-07): https://help.gohighlevel.com/support/solutions/articles/155000008360-highlevel-mcp-multi-account-support-for-claude · https://help.gohighlevel.com/support/solutions/articles/155000008391-highlevel-mcp-for-anthropic-increased-scopes
- Documentación de la API: https://marketplace.gohighlevel.com/docs/Authorization/authorization_doc · https://marketplace.gohighlevel.com/docs/other/rate-limits · https://marketplace.gohighlevel.com/docs/webhook/WebhookIntegrationGuide · https://marketplace.gohighlevel.com/docs/oauth/SandboxPIT · https://marketplace.gohighlevel.com/docs/other/mcp
- Changelog, apps de agencia en Starter (sin fecha): https://ideas.gohighlevel.com/changelog/agency-distributed-marketplace-apps-now-available-on-starter-97-plan

**Meta**
- Precios de WhatsApp: https://developers.facebook.com/docs/whatsapp/pricing · mensajes sin plantilla: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages
- Límites de mensajería: https://developers.facebook.com/docs/whatsapp/messaging-limits

**Kommo**
- Precios: https://www.kommo.com/es/buy/tariff/ · planes (2026-09-08): https://support.kommo.com/docs/kommo-subscription-plans-overview · exportación: https://support.kommo.com/docs/data-export.md

**Otros**
- Países de Stripe: https://stripe.com/global
