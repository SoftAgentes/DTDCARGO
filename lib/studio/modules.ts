/**
 * Registro canónico de módulos del Studio.
 *
 * Fuente única de verdad de {id, slug, group, label, icon} para:
 *   - StudioSidebar (navegación + active state + pathToModuleLabel)
 *   - lib/studio/rbac.ts (matriz de acceso por rol — SDD-0085)
 *
 * Es DATA PURA (sin React, sin server-only) → importable desde client y server.
 * Los `icon` son nombres (string literal), no componentes; el render los
 * resuelve vía el objeto `Icon`. Los `labelKey` son claves del catálogo i18n.
 *
 * Slugs definidos en SDD-0007 §4.1. Extraído de StudioSidebar.tsx en SDD-0085
 * para romper el ciclo "registro de módulos ↔ matriz RBAC" sin arrastrar el
 * componente client a los helpers de rol.
 */

import type { IconName } from "@/app/studio/_components/icons";
import type { I18nKey } from "@/lib/i18n";

export type Group =
  | "OPERACIÓN"
  | "COMERCIAL"
  | "FINANZAS"
  | "MARKETING"
  | "SISTEMA";

export interface ModuleDef {
  id: string;
  group: Group;
  /** Label en es-VE · fallback si no hay labelKey o si la key no traduce. */
  label: string;
  /** Key del catálogo i18n. Cuando exista, el render usa `t(labelKey)`. */
  labelKey?: I18nKey;
  /**
   * Rótulo propio del menú cuando difiere del nombre del módulo en RBAC,
   * accesos y búsqueda (DTD-AGT-038: `treasury` se muestra como «Cuentas por
   * pagar» sin renombrar el módulo ni su clave de permisos).
   */
  menuLabel?: string;
  icon: IconName;
  slug: string; // ruta bajo /studio
  badge?: string; // Pendiente de cablear contra data real — ver SDD-0014/dashboard-queries
  /** Solo admin (la matriz RBAC también lo gatea con []). Ej: Dirección (SDD-0048). */
  adminOnly?: boolean;
  /**
   * Sub-grupo anidado (cluster) dentro de su `group`. Clave de `PARENTS`. NO
   * cambia routing ni RBAC — solo la presentación: el sidebar agrupa estos
   * módulos bajo un encabezado. Los hijos siguen
   * siendo módulos normales. Vacío = ítem suelto (hoja).
   */
  parent?: string;
  /**
   * Oculto del sidebar (no se renderiza como ítem de navegación), pero sigue
   * siendo un módulo conocido para RBAC/guards y `moduleIdForPath`. Ej: Legal —
   * su contenido vive dentro de Administración (parity Norte), pero sus rutas
   * (`/studio/legal/expediente|evidencia`) conservan `requireModuleView("legal")`.
   */
  hidden?: boolean;
  /**
   * Oculta SOLO la entrada del menú lateral (DTD-AGT-038: Rendiciones se abre
   * desde Centro de reportes). A diferencia de `hidden`, el módulo sigue
   * visible en la búsqueda universal, el Mapa de accesos y GRANTABLE_MODULES.
   */
  menuHidden?: boolean;
  /**
   * Vive como pestaña de otro módulo (su `id`) y no como ítem propio del menú
   * (SDD-0655: la Bandeja dentro de CRM). A diferencia de `hidden`, sigue en el
   * mapa de accesos de Usuarios y en la matriz de permisos: se da y se quita
   * como siempre.
   */
  dentroDe?: string;
}

/** Group label → I18nKey para localización en sidebar headers. */
export const GROUP_LABEL_KEYS: Record<Group, I18nKey> = {
  "OPERACIÓN": "chrome.sidebar.group.operation",
  "COMERCIAL": "chrome.sidebar.group.commercial",
  "FINANZAS": "chrome.sidebar.group.finance",
  "MARKETING": "chrome.sidebar.group.marketing",
  "SISTEMA": "chrome.sidebar.group.system",
};

/**
 * Sub-grupos anidados (parents) dentro de un `group`. Portado del Norte vigente
 * (`docs/design/studio/_norte/erp/shell.jsx`, registro `PARENTS`). El encabezado
 * puede ser fijo o colapsable; ambos conservan las rutas.
 */
export interface ParentDef {
  id: string;
  label: string;
  labelKey?: I18nKey;
  icon: IconName;
  /** El menú abierto muestra todos los hijos bajo un encabezado fijo. */
  siempreAbierto?: true;
}

export const PARENTS: Record<string, ParentDef> = {
  embarquesGrp: {
    id: "embarquesGrp",
    label: "Embarques",
    labelKey: "chrome.sidebar.operation.embarquesGrp",
    icon: "box",
    siempreAbierto: true,
  },
  almacenes: {
    id: "almacenes",
    label: "Almacenes",
    labelKey: "chrome.sidebar.operation.almacenes",
    icon: "warehouse",
    siempreAbierto: true,
  },
  despachogrp: {
    id: "despachogrp",
    label: "Transporte y despacho",
    labelKey: "chrome.sidebar.operation.despachogrp",
    icon: "truck",
    siempreAbierto: true,
  },
  seguimientoGrp: {
    id: "seguimientoGrp",
    label: "Control y reclamos",
    labelKey: "chrome.sidebar.operation.seguimientoGrp",
    icon: "shield",
    siempreAbierto: true,
  },
  agendaGrp: {
    id: "agendaGrp",
    label: "Agenda",
    labelKey: "chrome.sidebar.operation.agendaGrp",
    icon: "clock",
    siempreAbierto: true,
  },
  facturacionCobro: {
    id: "facturacionCobro",
    label: "Facturación y cobro",
    labelKey: "chrome.sidebar.finance.billing",
    icon: "invoice",
    siempreAbierto: true,
  },
  gastosCaja: {
    id: "gastosCaja",
    label: "Gastos y caja",
    labelKey: "chrome.sidebar.finance.cash",
    icon: "calc",
    siempreAbierto: true,
  },
  contabilidadFiscal: {
    id: "contabilidadFiscal",
    label: "Contabilidad y fiscal",
    labelKey: "chrome.sidebar.finance.accounting",
    icon: "doc",
    siempreAbierto: true,
  },
  analisisFinanciero: {
    id: "analisisFinanciero",
    label: "Análisis",
    labelKey: "chrome.sidebar.finance.analysis",
    icon: "chart",
    siempreAbierto: true,
  },
  finanzasPersonal: {
    id: "finanzasPersonal",
    label: "Personal",
    labelKey: "chrome.sidebar.finance.payroll",
    icon: "users",
    siempreAbierto: true,
  },
};

export const MODULES: ModuleDef[] = [
  // ─── OPERACIÓN · sigue el viaje de la carga ──────────────────
  { id: "dashboard", group: "OPERACIÓN", label: "Dashboard", labelKey: "chrome.sidebar.dashboard", icon: "dashboard", slug: "/studio/dashboard" },
  { id: "shipments", group: "OPERACIÓN", label: "Embarques", labelKey: "chrome.sidebar.shipments", icon: "box", slug: "/studio/embarques", parent: "embarquesGrp" },
  { id: "tracking", group: "OPERACIÓN", label: "Tracking", labelKey: "chrome.sidebar.tracking", icon: "radar", slug: "/studio/tracking", parent: "embarquesGrp" },
  { id: "naviera", group: "OPERACIÓN", label: "Naviera & Consolidación", icon: "ship", slug: "/studio/naviera", parent: "embarquesGrp" },
  { id: "seniat", group: "OPERACIÓN", label: "Aduana SENIAT", labelKey: "chrome.sidebar.customs_seniat", icon: "shield", slug: "/studio/seniat", parent: "embarquesGrp" },
  { id: "cn", group: "OPERACIÓN", label: "Almacén CN", labelKey: "chrome.sidebar.warehouse_cn", icon: "warehouse", slug: "/studio/cn", parent: "almacenes" },
  { id: "qrqueue", group: "OPERACIÓN", label: "Cola de QR", labelKey: "chrome.sidebar.qr_queue", icon: "tag", slug: "/studio/cola-qr", parent: "almacenes" },
  { id: "labels", group: "OPERACIÓN", label: "Etiquetas CN", labelKey: "chrome.sidebar.labels_cn", icon: "tag", slug: "/studio/etiquetas", parent: "almacenes" },
  { id: "ve", group: "OPERACIÓN", label: "Almacén VE", labelKey: "chrome.sidebar.warehouse_ve", icon: "warehouse", slug: "/studio/ve", parent: "almacenes" },
  { id: "inventory", group: "OPERACIÓN", label: "Inventario · WMS", icon: "warehouse", slug: "/studio/inventario", parent: "almacenes" },
  { id: "tms", group: "OPERACIÓN", label: "TMS · Transporte", labelKey: "chrome.sidebar.tms", icon: "truck", slug: "/studio/tms", parent: "despachogrp" },
  { id: "despacho", group: "OPERACIÓN", label: "Despacho", labelKey: "chrome.sidebar.dispatch", icon: "truck", slug: "/studio/despacho", parent: "despachogrp" },
  { id: "despacho-rules", group: "OPERACIÓN", label: "Reglas despacho", labelKey: "chrome.sidebar.dispatch_rules", icon: "shield", slug: "/studio/despacho/reglas", parent: "despachogrp" },
  { id: "despacho-dashboard", group: "OPERACIÓN", label: "Dashboard despacho", labelKey: "chrome.sidebar.dispatch_dashboard", icon: "chart", slug: "/studio/despacho/dashboard", parent: "despachogrp" },
  { id: "admin-rutas", group: "OPERACIÓN", label: "Rutas y ciudades", labelKey: "chrome.sidebar.routes_cities", icon: "radar", slug: "/studio/admin/rutas", parent: "despachogrp" },
  { id: "inspecciones", group: "OPERACIÓN", label: "Inspecciones", icon: "check", slug: "/studio/inspecciones", parent: "seguimientoGrp" },
  { id: "reclamos", group: "OPERACIÓN", label: "Reclamos", icon: "shield", slug: "/studio/reclamos", parent: "seguimientoGrp" },
  { id: "calendar", group: "OPERACIÓN", label: "Calendario", labelKey: "chrome.sidebar.calendar", icon: "clock", slug: "/studio/calendario", parent: "agendaGrp" },
  { id: "bitacora", group: "OPERACIÓN", label: "Bitácora", icon: "clipboard", slug: "/studio/bitacora", parent: "agendaGrp" },

  // ─── COMERCIAL · cliente → CRM → órdenes → catálogo → lealtad ─
  { id: "quotes", group: "COMERCIAL", label: "Estimados", labelKey: "chrome.sidebar.quotes", icon: "calc", slug: "/studio/cotizador" },
  { id: "clients", group: "COMERCIAL", label: "Clientes", labelKey: "chrome.sidebar.clients", icon: "users", slug: "/studio/clientes" },
  // CRM / relación
  { id: "conversaciones", group: "COMERCIAL", label: "Soporte", icon: "mail", slug: "/studio/conversaciones", dentroDe: "kommo" },
  // Bandeja de Chatwoot dentro de Studio (SDD-0585). Detrás del flag `chatwoot_inbox`.
  // SDD-0655: salió del menú; es una pestaña de CRM (`dentroDe`). Sigue siendo
  // módulo (RBAC, flag, guard de `/studio/bandeja`, matriz y mapa de accesos). El
  // ítem «CRM» la abre a quien solo ve la Bandeja (`lib/studio/crm-acceso.ts`).
  { id: "bandeja", group: "COMERCIAL", label: "Bandeja", labelKey: "chrome.sidebar.inbox", icon: "chat", slug: "/studio/bandeja", dentroDe: "kommo" },
  // Una sola entrada de CRM (founder 2026-08-11). El rótulo es neutro respecto
  // al proveedor: si mañana cambiamos de herramienta, sobrevive. El `id` sigue
  // siendo "kommo" a propósito — es la clave de RBAC y de las tablas, plomería.
  { id: "kommo", group: "COMERCIAL", label: "CRM", labelKey: "chrome.sidebar.crm", icon: "radar", slug: "/studio/crm" },
  // Órdenes: venta al cliente → sourcing (proveedores → compra)
  { id: "sales-orders", group: "COMERCIAL", label: "Órdenes de venta", icon: "invoice", slug: "/studio/ordenes-venta" },
  // Renombre founder 2026-07-03: son solicitudes de servicio (prealertas), no
  // un catálogo de proveedores. id/slug NO cambian (contrato interno).
  { id: "suppliers", group: "COMERCIAL", label: "PreAlertas de servicios", labelKey: "chrome.sidebar.suppliers_cn", icon: "cn", slug: "/studio/proveedores" },
  // Renombre founder 2026-07-03: "Compras asistidas" (DTD compra al proveedor
  // por encargo del cliente) — "OC" no se entendía. id/slug NO cambian.
  { id: "purchase-orders", group: "COMERCIAL", label: "Compras asistidas", icon: "box", slug: "/studio/ordenes-compra" },
  // Catálogo + precios
  { id: "service-catalog", group: "COMERCIAL", label: "Servicios", icon: "tag", slug: "/studio/servicios" },
  { id: "rates", group: "COMERCIAL", label: "Tarifas", labelKey: "chrome.sidebar.rates", icon: "tag", slug: "/studio/tarifas" },
  // Lealtad / formación
  { id: "fidelizacion", group: "COMERCIAL", label: "Fidelización", icon: "star", slug: "/studio/fidelizacion" },
  { id: "club", group: "COMERCIAL", label: "Club DTD", icon: "users", slug: "/studio/club" },
  { id: "academia", group: "COMERCIAL", label: "Academia · Formación", icon: "star", slug: "/studio/academia" },

  // ─── FINANZAS · flujo de cobro, caja, libros, análisis y nómina ─
  { id: "invoices", group: "FINANZAS", label: "Facturación", labelKey: "chrome.sidebar.invoices", icon: "invoice", slug: "/studio/facturacion", parent: "facturacionCobro" },
  { id: "collections", group: "FINANZAS", label: "Cobranzas", icon: "invoice", slug: "/studio/cobranzas", parent: "facturacionCobro" },
  { id: "expenses", group: "FINANZAS", label: "Gastos", labelKey: "chrome.sidebar.expenses", icon: "calc", slug: "/studio/gastos", parent: "gastosCaja" },
  // DTD-AGT-038: se quita «Tesorería» como rótulo de menú, no como módulo. La
  // ruta `/studio/tesoreria` (con sus pestañas Cuentas por pagar, Pagos,
  // Pagos previos y Proveedores) y su guard `requireModuleView("treasury")`
  // siguen intactos; el `id` también es la clave de RBAC y de los enlaces.
  { id: "treasury", group: "FINANZAS", label: "Tesorería", menuLabel: "Cuentas por pagar", icon: "calc", slug: "/studio/tesoreria", parent: "gastosCaja" },
  // DTD-AGT-038: Rendiciones (SDD-0069, informe quincenal a la Operadora) sale
  // del menú y su acceso vive en Centro de reportes (`/studio/reportes`),
  // solo admin/plataforma. `menuHidden` quita únicamente la entrada del menú:
  // sigue en búsqueda universal, Mapa de accesos y GRANTABLE_MODULES, con la
  // misma ruta, guard y candados RBAC.
  { id: "renditions", group: "FINANZAS", label: "Rendiciones", icon: "doc", slug: "/studio/rendiciones", adminOnly: true, menuHidden: true, parent: "gastosCaja" },
  { id: "financiero-china", group: "FINANZAS", label: "Financiero China", icon: "cn", slug: "/studio/financiero-china", adminOnly: true, parent: "gastosCaja" },
  { id: "accounting", group: "FINANZAS", label: "Contabilidad", icon: "calc", slug: "/studio/contabilidad", parent: "contabilidadFiscal" },
  { id: "fiscal", group: "FINANZAS", label: "Fiscal · SENIAT", icon: "doc", slug: "/studio/fiscal", parent: "contabilidadFiscal" },
  { id: "direccion", group: "FINANZAS", label: "Dirección", icon: "chart", slug: "/studio/direccion", adminOnly: true, parent: "analisisFinanciero" },
  { id: "costing", group: "FINANZAS", label: "Costing & Margen", labelKey: "chrome.sidebar.costing", icon: "star", slug: "/studio/costing", parent: "analisisFinanciero" },
  { id: "reports", group: "FINANZAS", label: "Reportes", menuLabel: "Centro de reportes", labelKey: "chrome.sidebar.reports", icon: "chart", slug: "/studio/reportes", parent: "analisisFinanciero" },
  { id: "nomina", group: "FINANZAS", label: "Nómina · RRHH", icon: "users", slug: "/studio/nomina", parent: "finanzasPersonal" },

  // ─── MARKETING ───────────────────────────────────────────────
  { id: "marketing", group: "MARKETING", label: "Marketing", icon: "spark", slug: "/studio/marketing" },
  { id: "noticias-web", group: "MARKETING", label: "Noticias Web", labelKey: "chrome.sidebar.noticias_web", icon: "doc", slug: "/studio/marketing/noticias-web" },
  // Lector read-only de docs/marketing (SDD-0158): para que el equipo no olvide
  // que esta documentación existe. Vive en el menú del ERP.
  { id: "marketing-docs", group: "MARKETING", label: "Documentos", icon: "doc", slug: "/studio/marketing/docs" },

  // ─── SISTEMA · utilidades (todos) primero, config/admin al final ─
  { id: "mentions", group: "SISTEMA", label: "Menciones", icon: "bell", slug: "/studio/menciones" },
  // Documentos: hub polimórfico de todas las áreas (RBAC = todos los roles),
  // no es módulo de dinero → vive con las utilidades transversales, no en FINANZAS.
  { id: "documents", group: "SISTEMA", label: "Documentos", labelKey: "chrome.sidebar.documents", icon: "doc", slug: "/studio/documentos" },
  { id: "mis-bugs", group: "SISTEMA", label: "Mis reportes", labelKey: "chrome.sidebar.my_reports", icon: "flag", slug: "/studio/mis-bugs" },
  { id: "bugs", group: "SISTEMA", label: "Bug Tracker", labelKey: "chrome.sidebar.bugs", icon: "shield", slug: "/studio/bugs" },
  // Config / administración
  { id: "operarios", group: "SISTEMA", label: "Operarios PWA", labelKey: "chrome.sidebar.operarios_pwa", icon: "users", slug: "/studio/operarios" },
  { id: "users", group: "SISTEMA", label: "Usuarios", labelKey: "chrome.sidebar.users", icon: "shield", slug: "/studio/usuarios" },
  { id: "admin", group: "SISTEMA", label: "Administración", labelKey: "chrome.sidebar.administration", icon: "cog", slug: "/studio/admin" },
  { id: "mailing", group: "SISTEMA", label: "Mailing", labelKey: "chrome.sidebar.mailing", icon: "mail", slug: "/studio/mailing" },
  // Legal salió del sidebar: su contenido vive dentro de Administración →
  // INTERMEDIO ("Documentación legal" + "Aceptaciones T&C"), parity Norte. Se
  // conserva como módulo (RBAC + guard de las rutas expediente/evidencia).
  { id: "legal", group: "SISTEMA", label: "Legal · T&C", icon: "doc", slug: "/studio/legal", adminOnly: true, hidden: true },
  { id: "no-olvidar", group: "SISTEMA", label: "No-Olvidar", labelKey: "chrome.sidebar.no_olvidar", icon: "lock", slug: "/studio/no-olvidar" },
];

export const GROUP_ORDER: Group[] = [
  "OPERACIÓN",
  "COMERCIAL",
  "FINANZAS",
  "MARKETING",
  "SISTEMA",
];
