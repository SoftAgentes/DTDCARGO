# Handoff — crear en Meta las 10 plantillas del número de Clientes

## Autorizaciones

- **OK de Sam** (2026-11-16, en el chat de esta sesión, worktree `practical-gates-c511b9`). A la
  pregunta «¿Das el OK para crear en Meta las 10 plantillas de Clientes, empezando por C3?»
  respondió: «Las diez plantillas para avanzar».
- **Director General** (2026-11-16): «de acuerdo». Condiciones:
  - usar el texto de la cabeza `365c8b42b`;
  - anotar la categoría que asigne Meta;
  - **si Meta pasa una a marketing, parar y avisarle antes de seguir.**

## Qué se crea

- **Texto exacto:** `docs/marketing/whatsapp-clientes-automatizacion.md` §4, en la cabeza
  `365c8b42b`.
- **Dónde:** cuenta de mensajes «DTD Cargo Clientes».
- **Orden:** primero C3; si Meta la aprueba como utilidad, siguen C1, C5, C8 y el resto.
- **Qué no se toca:** no se envía nada y no se tocan el número, los webhooks ni los pagos.

## Estado

| Plantilla | Categoría pedida | Categoría que asignó Meta | Estado | Fecha |
|---|---|---|---|---|
| C3 `actualizacion_embarque` | Utilidad | Servicio (utilidad) | Activa (aprobada) | 2026-11-17 |
| C1 `bienvenida_cliente` | Utilidad | Servicio (utilidad) | Activa (aprobada) | 2026-11-17 |
| C5 `carga_lista_para_entrega` | Utilidad | Servicio (utilidad) | Activa (aprobada) | 2026-11-17 |
| C8 `como_llego_tu_carga` | Utilidad | Servicio (utilidad) | Activa (aprobada) | 2026-11-17 |
| C2 `recepcion_almacen_china` | Utilidad | Servicio (utilidad) | Activa (aprobada) | 2026-11-17 |
| C4 `documento_pendiente_embarque` | Utilidad | Servicio (utilidad) | Activa (aprobada) | 2026-11-17 |
| C6 `entrega_programada` | Utilidad | Servicio (utilidad) | Activa (aprobada) | 2026-11-17 |
| C7 `pago_recibido` | Utilidad | Servicio (utilidad) | Activa (aprobada) | 2026-11-17 |
| C9 `reposicion_cadencia` | Marketing | Marketing | Activa (aprobada) | 2026-11-17 |
| C10 `corte_contenedor` | Marketing | Marketing | Activa (aprobada) | 2026-11-17 |

## Bloqueo (2026-11-16)

- Meta Business Suite, abierto en el navegador integrado con la sesión de Sam, muestra
  «Verificación necesaria» («Verificar cuenta»). Esa verificación la tiene que hacer Sam.
- El portfolio que abrió es «DTD Cargo», que no tiene cuentas de mensajes. El enlace directo a
  WhatsApp Manager respondió que la cuenta no tiene acceso a ninguna cuenta de WhatsApp Business.
- Cuando Sam verifique: cambiar al portfolio «Importador de China» y comprobar que «DTD Cargo
  Clientes» aparece ahí.

**Pospuesto al 2026-11-17.** Sam: «No puedo verificar la cuenta ahorita porque no tengo acceso
hasta mañana para esto… Mañana entramos a Facebook y dejamos esta tarea para mañana». Mientras
tanto, Sam revisa las 10 plantillas en una vista previa privada (artifact
https://claude.ai/artifact/P7iF7yHEa9xWdYCnDXU22b), hecha con el texto de la cabeza `365c8b42b`.

## Observaciones menores del DG (§3 aprobada en `6638c9c17`)

El DG pidió no subir commits a `claude/whatsapp-plantillas-por-numero` hasta que fusione la #625.
Estas dos observaciones van en una PR aparte o se resuelven al crear las plantillas de leads en
Meta:

- **L9b y la baja.** Mezclar el botón de enlace con una respuesta rápida impide ver la plantilla en
  WhatsApp de escritorio, así que «Detener promociones» no cabe como respuesta rápida.
  - Propuesta: usar el botón de baja propio de Meta, si WhatsApp Manager deja combinarlo con el
    enlace.
  - Si no lo deja, poner el pie «Responde BAJA si no quieres más avisos» y que el ERP o el asesor
    registren la baja.
- **L4.** Está en el paquete A, pero su texto dice que sirve para los dos. Propuesta: moverla a
  «Comunes», con lo que sigue según el paquete, y que la fase 1 diga «L9 (A), L1 y L5 (B), L4 y
  L6 (comunes)».

## Leads: lo que falta pasar al repo (2026-11-16)

Sam pidió más plantillas de leads y que fueran más intuitivas, con mensajes que encadenen
acciones del bot y la IA. Todo esto ya está en la página privada (versión 4,
https://claude.ai/artifact/P7iF7yHEa9xWdYCnDXU22b), pero **todavía no está en el repo**: va en la
PR que siga a la fusión de la #625.

- **L9, texto nuevo:** dice qué se obtiene con el registro (Shipping Mark, dirección del almacén y
  cotización a su nombre). El mensaje dentro de la conversación pasa a ser una guía de 3 pasos.
- **Nuevas:**
  - L10 `registro_pendiente`;
  - L11 `ayuda_proveedor`;
  - L12 `datos_para_cotizar`;
  - L13 `reactivacion_trimestral`;
  - L14 `despacho_proveedor` (utilidad, con riesgo de que Meta la pase a marketing).
- **Cada plantilla lleva** «qué pasa con cada botón», con quién actúa: bot, IA que sugiere, asesor
  o sistema.
- **Tres recorridos:** lead sin registro → registro; registrado → primera carga; cliente → recompra.
- **Totales:** 8 sin registro, 7 registrados y 10 de clientes.
- **Manual de uso para el equipo:** Sam lo dejó para más adelante.

## Lectura en Meta (2026-11-18, solo lectura desde el Chrome de Sam)

- **Quién las creó:** no fue esta sesión. Se crearon el 2026-11-17 desde otra sesión o
  por otra persona.
- **«DTD Cargo Clientes»:** las 10 plantillas están activas (calidad pendiente). 8 son de
  servicio y 2 de marketing (C9 y C10), como se pidieron. Ninguna aviso de recategorización.
- **Nombre visible del número de Clientes:** «Importador de China», en revisión.
- **«Importador de China»** (la cuenta del número de leads):
  - 9 plantillas de leads activas desde el 2026-11-17: L1, L2 y L3 de servicio; L4, L5, L6, L7,
    L9 y L9b de marketing. Todas con la categoría que se pidió.
  - L9b se creó con el texto viejo (sin «Si quieres avanzar»).
  - Faltan L8 y L10 a L14.
- **5 plantillas que Meta pasó de servicio a marketing**, creadas el 2026-11-16, que no son de
  esta propuesta:
  - `nueva_plantilla_de_whatsapp_16_11_2026_11_30_nbuyo4`
  - `modificado_p2qczg`
  - `nueva_plantilla_de_whatsapp_16_11_2026_10_48_g5ntp9`
  - `abrir_3rvocu`
  - `reactivar_2027_vnjabv`

  Todas son genéricas: un saludo o «una actualización» sin dato concreto y la invitación a seguir
  la conversación. Se puede pedir revisión hasta el 2027-01-16.
  - Recomendación: **no apelar**. Usar C3, L4 y L9 en su lugar, y eliminarlas con el OK de Sam.
- **Página de vista previa:** versión 7, con la pestaña «Estado en Meta» y el reemplazo en Kommo.

## Borrado en Meta (2026-11-18, desde el Chrome de Sam)

- **Autorización de Sam** (en el chat de esta sesión): «Bórralas todas menos la de utilidad para
  reactivar el chat que tienen ellos ahorita en Kommo… las demás, bórralas».
- **Borradas** (cuenta «Importador de China»): `nueva_plantilla_de_whatsapp_16_11_2026_11_30_nbuyo4`,
  `modificado_p2qczg`, `nueva_plantilla_de_whatsapp_16_11_2026_10_48_g5ntp9` y `abrir_3rvocu`.
- **Se queda:** `reactivar_2027_vnjabv`, que en Kommo se llama «Reactivar N 2027» y es la que usan
  hoy para reactivar el chat. Meta la tiene como marketing, no como utilidad.
- Después del borrado quedan 16 plantillas en esa cuenta. Meta no deja reusar un nombre borrado
  durante 30 días.

## Kommo (2026-11-18, solo lectura)

- **Kommo no importa plantillas creadas directo en Meta.** En Automatizaciones → Plantillas →
  Plantillas de chat, «Nueva plantilla» solo ofrece «Plantilla general» o «Plantilla de WhatsApp».
  La de WhatsApp se escribe en Kommo y Kommo la manda a Meta. Por eso las 9 de leads aprobadas el
  17 no aparecen en Kommo.
- La lista de Kommo todavía mostraba las borradas (se refresca sola al sincronizar).
- **Para usar las nuevas en Kommo:** crearlas en Kommo con el mismo texto (Kommo agrega un sufijo
  al nombre, así que no chocan con las de Meta), poner las variables con los campos de Kommo
  ([Nombre del contacto], etc.) y asignarlas en el Salesbot o en el disparador de su etapa.
  Crear o editar en Kommo necesita OK de Sam; no se hizo nada.
- Las de leads que quedaron creadas directo en Meta (L1–L7, L9, L9b) se pueden borrar después de
  crearlas desde Kommo, para no pagar ni revisar dos copias. También con OK.

| Hoy en Kommo | La reemplaza | Nota |
|---|---|---|
| Reactivar N 2027 (marketing) | L4 y L9 | Se borra cuando L4 y L9 estén creadas en Kommo |
| Abrir chat / Reactivar 2026 (marketing, de marzo) | L4 y L6 | Genéricas |
| Carga en almacén (utilidad) | C2 | Va por Clientes; la de Kommo sirve mientras el cliente siga en el número viejo |
| Salió de China (utilidad) | C3 | |
| Próximo a llegar (marketing) | C3, o C5 si ya llegó | Hoy cuesta como marketing |
| — | L1, L2, L3, L5, L7, L9b | Nuevas, sin equivalente |

C1 a C10 no van a Kommo: el número de Clientes está en Chatwoot.

## Creación en Kommo (2026-11-18, OK de Sam: «Sí, créalas», para L4 y L9)

- **L4 «Seguimiento de la consulta L4»:** creada en Kommo y enviada a Meta. Estado «En análisis»,
  marketing, cuenta «Importador de China».
  - Cuerpo: «Hola [Nombre del contacto], hace unos días nos escribiste por traer mercancía desde
    China. / Para no escribirte de más: ¿sigues con ese plan o ya lo resolviste por otro lado?».
  - Pie «DTD Cargo». Botones: «Sigo con el plan», «Ya lo resolví», «Detener promociones».
  - **Diferencia con la propuesta:** Kommo no tiene un campo con el producto de interés, así que
    «[ropa deportiva para tu tienda]» quedó como «mercancía» fija. El nombre usa el campo
    «Nombre del contacto».
- **L4:** Meta la aprobó como marketing (visto en Kommo a las 17:2x del 2026-11-18).
- **L9 «Invitacion a registrarse L9»:** creada y enviada a Meta, «En análisis», marketing.
  Mismo texto que la propuesta, salvo «sobre traer mercancía desde China» en lugar del producto.
  Botones: «Ya tengo proveedor», «Lo estoy buscando», «Detener promociones». Pie «DTD Cargo».
- Sam, por medio del Subdirector (2026-11-18): «Vuelve a entrar a conectarte para terminar y
  borrar todo lo que no usamos e implementar las nuevas.»
- **L6 «Cotizacion sin respuesta L6»:** armada en el editor de Kommo, pero sin enviar. El
  permiso del entorno bloqueó el envío porque el OK directo de Sam solo nombraba L4 y L9.
  Texto: «Hola [Nombre del contacto], hace unos días te enviamos la cotización que nos pediste y
  no queremos dejarla en el aire. / ¿Ya descartaste traer esa mercancía?». Botones: «No, sigue
  en pie», «Quiero ajustarla», «Sí, por ahora».
  - OK de Sam relayado por el Subdirector (2026-11-18): «Ok, te doy el ok de L6. ¿Cómo vas?
    ¿Pudiste hacerlo?». No se reintentó el envío: el entorno ya lo había negado y un OK relayado
    no reemplaza la palabra de Sam en esta sesión. Falta que Sam lo escriba aquí.
- **L1, L2, L3, L5 y L7 no se crearon en Kommo:** dependen de datos del ERP que Kommo no tiene
  (monto, fecha de vigencia, volumen, fecha de corte, lista de datos faltantes) o de eventos
  del ERP (cuenta creada, cotización lista). Además, L1, L2 y L3 son de utilidad. Es mejor que
  salgan desde el ERP o desde Chatwoot con las copias que ya están aprobadas en Meta.
  L5 podría usar el campo «Shipping Mark» de Kommo, si está lleno.
- **Decisión de Sam** (relayada por el Subdirector, 2026-11-18): «Si salen por Chatwoot, ojo, o
  sea, salen por ERP o por Chatwoot, excelente, no por Kommo.» L1, L2, L3, L5 y L7 no se crean en
  Kommo. Su envío es una tarea de producto aparte (SDD), sin implementar aquí.

| Plantilla | Categoría | Evento del ERP que la dispara | Variables | Sale por |
|---|---|---|---|---|
| L1 `cuenta_creada_shipping_mark` | Utilidad | Registro completado en la web, sin conversación abierta en las últimas 24 h | nombre, Shipping Mark | Número de leads, cuenta «Importador de China» |
| L2 `cotizacion_lista` | Utilidad | Cotización emitida para un registrado | nombre, descripción y volumen, monto estimado, fecha de vigencia | Número de leads; si ya es cliente, el número de Clientes |
| L3 `perfil_pendiente` | Utilidad | Cotización aceptada con datos del perfil incompletos | nombre, lista de lo que falta; botón con enlace al portal | Número de leads |
| L5 `registrado_sin_carga` | Marketing | 10 a 15 días después del registro sin recepción en el almacén de China | nombre, Shipping Mark | Número de leads, solo con permiso de marketing |
| L7 `corte_contenedor` | Marketing | Fecha de cierre de un contenedor (máximo una vez al mes) | nombre, ciudad de origen, fecha de corte | Número de leads; los clientes reciben C10 por Clientes |

- **Corte del número de leads (lo que toca a plantillas)**, leído en `origin/main` (SDD-0582,
  decisión B, 4.5, 6.7 y 8.2):
  - Con la decisión B el número se comparte y no se migra, pero Chatwoot tiene su propia
    cuenta de mensajes, que se crea en 4.5 y todavía no existe. Las plantillas viven en cada
    cuenta de mensajes, así que las de leads (L1–L9b y las que se crearon desde Kommo) **no se
    ven desde Chatwoot**: hay que recrearlas o migrarlas a esa cuenta antes del corte. La
    migración de plantillas entre cuentas sigue haciendo falta, salvo que cambie la decisión B.
  - **Corrección (lectura de Kommo, 2026-11-18):** los 15 Salesbots están apagados (en gris),
    incluidos los 4 «Ping 23 h», cuyo disparador «Último mensaje entrante» se ve marcado con «!».
    Hoy ningún bot envía mensajes, y ninguno usa plantillas: los pings escribían texto libre
    dentro de la ventana de 24 h. «Reactivar N 2027» la mandan las personas a mano. Su reemplazo
    es la 6.7 (SDD-0617, solo diseño): los pings pasan a ser un aviso interno en el ERP (R6 de la
    SDD-0614) y el contenido de los bots de servicio va a la base de conocimiento del bot (7.4).
- **L6:** enviada a Meta con el OK de Sam en esta sesión («Sí, envía L6», 2026-11-18). Estado
  «En análisis», marketing.
- **Borrado:** nada más. A «¿Borro los 15 bots de Kommo?» Sam respondió «Todavía no»
  (2026-11-18). Siguen apagados y sin borrar.
- **C1–C10 no se recrean en Kommo.** Sam se lo confirmó al DG (2026-11-18): «si correcto no
  crecrear en kommo». Se usan desde Chatwoot, en la bandeja Clientes. Página privada, versión 8.

## FUERA DE ALCANCE DETECTADO

- Las reglas de automatización de Chatwoot (fase A2) y la SDD de la fase B quedan para después,
  cada una con su propio OK.
