/**
 * lib/i18n/es-VE/expenses.ts · Módulo Gastos CN (SDD-0039).
 *
 * Cubre /studio/gastos: page, tabs por scope, KPIs, drawer 2-pasos,
 * categorías (viaje + op_*), fx CNY/USD, export.
 */

export const expenses = {
  // ── Page ─────────────────────────────────────────────────
  "expenses.page.eyebrow": "Finanzas · Gastos",
  "expenses.page.title": "Gastos",
  "expenses.page.subtitle":
    "Consulta y registra gastos de embarque y gastos operativos.",
  "expenses.new_btn": "+ Nuevo gasto",
  "expenses.export_btn": "Exportar mes",
  "expenses.exporting": "Exportando…",

  // ── Tabs por scope ───────────────────────────────────────
  "expenses.tab.container": "Por contenedor",
  "expenses.tab.shipment": "Por embarque",
  "expenses.tab.external": "Operativos",

  // ── KPIs ─────────────────────────────────────────────────
  "expenses.kpi.container_total": "Por contenedor",
  "expenses.kpi.month_total_usd": "Total del mes (USD)",
  "expenses.kpi.month_total_sub": "Normalizado a dólar",
  "expenses.kpi.shipment_total": "Por embarque",
  "expenses.kpi.external_total": "Operativos",
  "expenses.kpi.count": "Gastos cargados",
  "expenses.kpi.pending_alerts": "Contenedores esperando gastos",

  // ── Filtros / tabla ──────────────────────────────────────
  "expenses.filter.search_label": "Buscar",
  "expenses.filter.search_ph": "Código, nota, proveedor…",
  "expenses.filter.month_label": "Mes",
  "expenses.table.col_container": "Contenedor",
  "expenses.table.col_code": "Código",
  "expenses.table.col_date": "Fecha",
  "expenses.table.col_shipment": "Embarque",
  "expenses.table.col_category": "Categoría",
  "expenses.table.col_note": "Detalle",
  "expenses.table.col_amount": "Monto",
  "expenses.table.col_amount_usd": "USD",
  "expenses.table.col_method": "Método",
  "expenses.table.col_receipt": "Recibo",
  "expenses.table.col_actions": "Acciones",
  "expenses.table.no_receipt": "—",
  "expenses.table.view_receipt": "Ver recibo",

  // ── Empty states ─────────────────────────────────────────
  "expenses.empty.container_desc": "Aquí aparecen los gastos compartidos del contenedor.",
  "expenses.empty.container_title": "Sin gastos generales de contenedor",
  "expenses.empty.shipment_title": "Sin gastos de embarque",
  "expenses.empty.shipment_desc":
    "Aquí aparecen los gastos vinculados a un embarque, como transporte o aduana.",
  "expenses.empty.external_title": "Sin gastos operativos",
  "expenses.empty.external_desc":
    "Alquiler, servicios, sueldos y demás overhead de la oficina CN van acá.",
  "expenses.empty.filtered": "No hay gastos que coincidan con el filtro.",

  // ── Drawer · paso 1 scope ────────────────────────────────
  "expenses.drawer.title": "Nuevo gasto",
  "expenses.drawer.edit_title": "Editar gasto",
  "expenses.drawer.step1_legend": "¿Qué tipo de gasto es?",
  "expenses.scope.container_desc": "Para un costo del contenedor completo, como transporte local o aduana.",
  "expenses.scope.container": "Gasto general de contenedor",
  "expenses.scope.shipment": "Gasto de embarque",
  "expenses.scope.shipment_desc":
    "Atribuible a un embarque: transporte local, aduana, etc.",
  "expenses.scope.external": "Gasto operativo",
  "expenses.scope.external_desc":
    "Overhead de oficina/bodega: alquiler, servicios, sueldos.",

  // ── Drawer · campos ──────────────────────────────────────
  "expenses.field.expense_client_retained": "Cliente registrado",
  "expenses.field.expense_client_none": "Sin atribuir a un cliente",
  "expenses.field.expense_client": "Cliente para atribución (opcional)",
  "expenses.field.container_retained": "Contenedor registrado",
  "expenses.field.container": "Contenedor",
  "expenses.field.container_ph": "Elige el contenedor…",
  "expenses.field.without_container": "Embarque sin contenedor",
  "expenses.field.container_unavailable": "No pudimos cargar los contenedores y embarques. Vuelve a abrir la página para elegir un embarque.",
  "expenses.field.shipment_retained": "Se conserva el embarque registrado en este gasto.",
  "expenses.field.shipment": "Embarque",
  "expenses.field.shipment_ph": "Elige el embarque…",
  "expenses.field.category": "Categoría",
  "expenses.field.amount": "Monto",
  "expenses.field.currency": "Moneda",
  "expenses.field.method": "Método de pago",
  "expenses.field.note": "Detalle / descripción",
  "expenses.field.note_ph": "Ej: flete local Yiwu → puerto",
  "expenses.field.location": "Ubicación (opcional)",
  "expenses.field.location_ph": "Ej: Yiwu, CN",
  "expenses.field.occurred_at": "Fecha del gasto",
  "expenses.field.receipt": "Adjuntar recibo / foto",
  "expenses.field.receipt_hint":
    "Factura del transporte, foto del recibo del almacén, etc.",
  "expenses.field.receipt_secure": "Comprobante protegido",
  "expenses.field.receipt_secure_hint":
    "Guarda el gasto y vuelve a abrirlo para usar la subida reanudable.",
  "expenses.attachment.limits":
    "JPG, PNG o WebP hasta 8 MB; PDF hasta 25 MB. Si se corta la conexión, la copia local queda pendiente para reintentar.",
  "expenses.attachment.status.queued": "Pendiente",
  "expenses.attachment.status.uploading": "Subiendo",
  "expenses.attachment.status.uploading_progress": "Subiendo {progress}%",
  "expenses.attachment.status.finalizing": "Verificando",
  "expenses.attachment.status.completed": "Guardado",
  "expenses.attachment.status.failed": "Requiere reintento",
  "expenses.attachment.retry": "Reintentar",
  "expenses.attachment.close": "Cerrar",
  "expenses.field.billable": "Cobrable al cliente",

  // ── fx CNY/USD ───────────────────────────────────────────
  "expenses.fx.label": "Tipo de cambio ({pair})",
  "expenses.fx.prefill_recent": "Último usado el {date}. ¿Sigue vigente?",
  "expenses.fx.prefill_old": "Tipo de cambio viejo, valida antes de guardar.",
  "expenses.fx.no_history": "Búscalo en xe.com o equivalente.",
  "expenses.fx.preview": "= {usd}",
  "expenses.fx.sanity_warning":
    "Tipo de cambio fuera del rango histórico ({min}–{max}). ¿Es correcto?",

  // ── Drawer · submit ──────────────────────────────────────
  "expenses.drawer.submit": "Guardar gasto",
  "expenses.drawer.saving": "Guardando…",
  "expenses.drawer.saved": "Gasto guardado",

  // ── Row actions ──────────────────────────────────────────
  "expenses.row.edit": "Editar",
  "expenses.row.void": "Anular gasto",
  "expenses.row.void_title": "Anular gasto {code}",
  "expenses.row.void_message":
    "El registro y su recibo se conservarán. El asiento contable asociado quedará anulado y dejará de afectar los saldos.",
  "expenses.row.void_confirm": "Anular gasto",
  "expenses.row.void_reason": "Motivo de la anulación",
  "expenses.row.void_reason_placeholder": "Ej: gasto duplicado después de conciliación",
  "expenses.row.void_hold": "Mantén presionado para anular",
  "expenses.row.void_alternative":
    "Entiendo que el registro se conservará y prefiero anular con un clic",
  "expenses.row.voided": "Gasto {code} anulado",
  "expenses.row.void_replayed": "La anulación de {code} ya estaba confirmada",

  // ── Toasts ───────────────────────────────────────────────
  "expenses.toast.created": "Gasto {code} guardado",
  "expenses.toast.updated": "Gasto {code} actualizado",

  // ── Alertas de consolidado (B.8) ─────────────────────────
  "expenses.alert.banner_title_one": "1 contenedor esperando gastos",
  "expenses.alert.banner_title_many": "{count} contenedores esperando gastos",
  "expenses.alert.banner_sub":
    "Consolidados sin gastos cargados. Carga los gastos o marca cuando termines.",
  "expenses.alert.load_btn": "Cargar gasto",
  "expenses.alert.close_btn": "Marcar cargado",
  "expenses.alert.closing": "Cerrando…",
  "expenses.alert.closed_toast": "Contenedor {code} marcado como cargado",
  "expenses.alert.chip": "Pendiente gastos",
  "expenses.alert.no_destination": "sin destino",

  // ── Categorías · viaje (shipment) ────────────────────────
  "expenses.category.taxi": "Taxi / transfer",
  "expenses.category.comida": "Comida",
  "expenses.category.hotel": "Hotel",
  "expenses.category.vuelo": "Vuelo",
  "expenses.category.peaje": "Peaje",
  "expenses.category.combustible": "Combustible",
  "expenses.category.aduana": "Aduana",
  "expenses.category.cliente": "Visita cliente",
  "expenses.category.otro": "Otro",
  // ── Categorías · operativas (external) ───────────────────
  "expenses.category.op_rent": "Alquiler bodega",
  "expenses.category.op_utilities": "Servicios (luz/agua/internet)",
  "expenses.category.op_salaries": "Sueldos locales",
  "expenses.category.op_supplies": "Suministros / packing",
  "expenses.category.op_equipment": "Equipamiento",
  "expenses.category.op_local_transport": "Transporte local",
  "expenses.category.op_customs_local": "Aduana local CN",

  // ── Métodos de pago ──────────────────────────────────────
  "expenses.method.cash": "Efectivo",
  "expenses.method.card": "Tarjeta",
  "expenses.method.transfer": "Transferencia",
  "expenses.method.usdt": "USDT",

  // ── SDD-0739 · tercero y liquidación ─────────────────────
  "expenses.party.label": "Cliente o proveedor (opcional)",
  "expenses.party.placeholder": "Código, nombre o documento…",
  "expenses.settlement.legend": "Liquidación",
  "expenses.settlement.paid": "Pagado desde banco",
  "expenses.settlement.bill_created": "A crédito (crear CxP)",
  "expenses.settlement.bill_linked": "Vincular CxP abierta",
  "expenses.settlement.bank": "Cuenta de salida",
  "expenses.settlement.bank_ph": "Elige banco, caja o tarjeta.",
  "expenses.settlement.bank_group_bank": "Bancos y caja",
  "expenses.settlement.bank_group_card": "Tarjetas de crédito",
  "expenses.settlement.method_note": "Método (referencia)",
  "expenses.settlement.method_hint": "Si eliges una cuenta de salida, el método no decide el asiento.",
  "expenses.settlement.due_date": "Fecha de vencimiento (opcional)",
  "expenses.settlement.due_date_hint": "Si la dejas vacía, vence el mismo día del gasto.",
  "expenses.settlement.open_bill": "CxP abierta",
  "expenses.settlement.open_bill_ph": "Elige la CxP abierta.",
  "expenses.settlement.open_bill_loading": "Cargando CxP abiertas…",
  "expenses.settlement.open_bill_empty": "No hay CxP abiertas de este proveedor.",
  "expenses.settlement.open_bill_error": "No se pudieron cargar las CxP abiertas.",
  "expenses.settlement.restricted": "Solo contabilidad o administración pueden crear o vincular CxP.",
  "expenses.settlement.locked": "Este gasto está vinculado a una CxP viva. Anula y vuelve a crear para cambiar monto, moneda, proveedor, cuenta o contenedor.",
  "expenses.settlement.balance": "Saldo",
} as const satisfies Record<string, string>;

export type ExpensesDict = Record<keyof typeof expenses, string>;
