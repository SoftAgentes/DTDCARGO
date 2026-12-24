/**
 * Catálogo de acciones rápidas y pantallas favoritas (SDD-0735, fase 1).
 *
 * DATA PURA: la importan el servidor (layout/dashboard para filtrar por
 * permisos), la acción que valida `user_metadata.studio_shortcuts` y el
 * componente cliente que pinta el menú. No importa React ni módulos server-only.
 *
 * Cada entrada declara el módulo RBAC que la habilita. La acción de destino ya
 * tiene su propio guard en el servidor; este catálogo sólo decide qué se
 * muestra y se ofrece en la personalización.
 */

import type { IconName } from "@/app/studio/_components/icons";

export type SeccionAccionRapida = "crear" | "recibir";

/** Ámbito para los botones por defecto: operaciones no arranca con finanzas. */
export type AmbitoAccionRapida = "finanzas" | "comercial" | "operacion";

export interface AccionRapidaDef {
  id: string;
  label: string;
  icon: IconName;
  href: string;
  /** Id del registro de módulos (`lib/studio/modules.ts`) que exige edición. */
  module: string;
  seccion: SeccionAccionRapida;
  ambito: AmbitoAccionRapida;
}

export interface PantallaFavoritaDef {
  id: string;
  label: string;
  icon: IconName;
  href: string;
  /** Id del módulo que exige vista (más flags y scope si aplica). */
  module: string;
}

export const SECCIONES_ACCIONES_RAPIDAS: readonly {
  id: SeccionAccionRapida;
  label: string;
}[] = [
  { id: "crear", label: "Crear" },
  { id: "recibir", label: "Recibir" },
];

/**
 * Las nueve entradas de la fase 1. Los `href` abren las pantallas existentes:
 * `?nuevo=1` / `?view=create` abre el alta que ya vive en cada módulo, nunca un
 * formulario nuevo. "Nota de entrega" es la única entrada de facturación: no
 * existe una factura fiscal separada.
 */
export const ACCIONES_RAPIDAS: readonly AccionRapidaDef[] = [
  {
    id: "nuevo-gasto",
    label: "Nuevo gasto",
    icon: "calc",
    href: "/studio/gastos?nuevo=1",
    module: "expenses",
    seccion: "crear",
    ambito: "finanzas",
  },
  {
    id: "pago-proveedor",
    label: "Pago a proveedor",
    icon: "invoice",
    href: "/studio/tesoreria",
    module: "treasury",
    seccion: "crear",
    ambito: "finanzas",
  },
  {
    id: "cobro-cliente",
    label: "Cobro a cliente",
    icon: "doc",
    href: "/studio/cobranzas",
    module: "collections",
    seccion: "crear",
    ambito: "finanzas",
  },
  {
    id: "nota-entrega",
    label: "Nota de entrega",
    icon: "invoice",
    href: "/studio/facturacion?nuevo=1",
    module: "invoices",
    seccion: "crear",
    ambito: "finanzas",
  },
  {
    id: "cliente-nuevo",
    label: "Cliente nuevo",
    icon: "users",
    href: "/studio/clientes?nuevo=1",
    module: "clients",
    seccion: "crear",
    ambito: "comercial",
  },
  {
    id: "invitacion-portal",
    label: "Invitación al Portal",
    icon: "mail",
    href: "/studio/clientes",
    module: "clients",
    seccion: "crear",
    ambito: "comercial",
  },
  {
    id: "nuevo-estimado",
    label: "Nuevo estimado",
    icon: "calc",
    href: "/studio/cotizador?nuevo=1",
    module: "quotes",
    seccion: "crear",
    ambito: "comercial",
  },
  {
    id: "recepcion-cn",
    label: "Recepción en China",
    icon: "warehouse",
    href: "/studio/cn?view=create",
    module: "cn",
    seccion: "recibir",
    ambito: "operacion",
  },
  {
    id: "consolidado",
    label: "Consolidado",
    icon: "ship",
    href: "/studio/naviera?nuevo=1",
    module: "naviera",
    seccion: "recibir",
    ambito: "operacion",
  },
];

/**
 * Pantallas y reportes frecuentes que cada persona puede marcar como favoritos.
 * El filtro de acceso exige VISTA del módulo (son lecturas) y respeta flags y
 * scope de almacén igual que el menú.
 */
export const PANTALLAS_FAVORITAS: readonly PantallaFavoritaDef[] = [
  {
    id: "cartera-por-vencer",
    label: "Cartera por vencer",
    icon: "invoice",
    href: "/studio/cobranzas",
    module: "collections",
  },
  {
    id: "embarques-sin-facturar",
    label: "Embarques sin facturar",
    icon: "doc",
    href: "/studio/reportes/embarques-sin-facturar",
    module: "reports",
  },
  {
    id: "gastos-por-contenedor",
    label: "Gastos por contenedor",
    icon: "calc",
    href: "/studio/gastos?scope=container",
    module: "expenses",
  },
  {
    id: "cobertura-por-contenedor",
    label: "Cobertura por contenedor",
    icon: "chart",
    href: "/studio/reportes/cobertura-contenedor",
    module: "reports",
  },
  {
    id: "reportes-contables",
    label: "Reportes contables",
    icon: "chart",
    href: "/studio/reportes?cat=mod&rep=estado-resultados",
    module: "reports",
  },
  {
    id: "clientes-por-revisar",
    label: "Clientes por revisar",
    icon: "users",
    href: "/studio/clientes?pending=1",
    module: "clients",
  },
  {
    id: "contenedores-en-camino",
    label: "Contenedores en camino",
    icon: "ship",
    href: "/studio/cn?vista=camino",
    module: "cn",
  },
  {
    id: "estimados",
    label: "Estimados",
    icon: "calc",
    href: "/studio/cotizador",
    module: "quotes",
  },
  {
    id: "bandeja-conversaciones",
    label: "Bandeja de conversaciones",
    icon: "chat",
    href: "/studio/bandeja",
    module: "bandeja",
  },
];

export const ACCION_RAPIDA_POR_ID: ReadonlyMap<string, AccionRapidaDef> = new Map(
  ACCIONES_RAPIDAS.map((a) => [a.id, a]),
);

export const PANTALLA_FAVORITA_POR_ID: ReadonlyMap<string, PantallaFavoritaDef> = new Map(
  PANTALLAS_FAVORITAS.map((p) => [p.id, p]),
);
