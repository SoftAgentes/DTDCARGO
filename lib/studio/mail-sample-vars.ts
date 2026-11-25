/**
 * Sample vars para preview/test de templates de mailing.
 *
 * Usado por:
 *  - sendTestTemplateAction (server, manda email de prueba con datos demo)
 *  - TemplateEditorDrawer (client, render preview en iframe)
 *
 * Cada variable conocida tiene un default representativo. Vars desconocidas
 * caen a "[var_name]" para que sea visible en el preview que falta resolver.
 */

import { fmtAmountPantalla, fmtNumeroPantalla } from "@/lib/shared/cifras";

const DEFAULTS: Record<string, string> = {
  // Cliente / persona
  customer_name: "María Pérez",
  inviter_name: "Sam Maan",
  tenant_name: "DTD Cargo",
  role_label: "Admin",
  invitation_link: "https://dtdcargo.com/invitar/SAMPLE_TOKEN_XYZ",
  expires_in_days: "7",
  agent_name: "Sam",
  reporter_name: "María Pérez",

  // Comercial / estimados
  quote_code: "EST-2026-0042",
  validity_days: "15",
  service: "Puerta a Puerta DDP",

  // Facturación
  invoice_code: "F-2026-0117",
  shipment_code: "S-2026-0089",
  markbox: "DTD-1234",
  issue_date: "2026-05-26",
  due_date: "2026-06-25",
  days_overdue: "5",
  total_usd: fmtAmountPantalla(4250),
  total_original: fmtAmountPantalla(4250),
  moneda_factura: "USD",
  total_ves: fmtAmountPantalla(152000),
  bcv_rate: fmtNumeroPantalla(35.76),

  // Operativo
  origin: "Yiwu, CN",
  destination: "Caracas, VE",
  cbm: "12.5",
  eta: "2026-06-15",
  arrival_date: "2026-06-12",
  customs_eta_days: "3",
  whatsapp_number: "+58 412 166 8021",

  // No-olvidar
  requester_name: "María Pérez",
  requester_email: "maria@example.com",
  reason: "Olvidé mi master password del No-Olvidar.",
  requested_at: "2026-05-26 18:30 UTC",
  expires_at: "2026-05-28 18:30 UTC",
  approvals_required: "2 de 3 admins",
  review_url: "https://dtdcargo.com/studio/no-olvidar/recovery/SAMPLE",

  // Bug reporter
  bug_folio: "BUG-00042",
  bug_title: "Drawer no cierra con ESC",
  bug_state: "Triaje",
  bug_severity: "Crítica",
  notif_type_label: "Bug crítico reportado",
  message_excerpt: "Mensaje de ejemplo del admin sobre tu reporte.",
  bug_url: "https://dtdcargo.com/studio/bugs?focus=sample",
  action_label: "Ver bug",
};

/**
 * Devuelve un map de sample vars para las variables del template.
 * Variables conocidas → default representativo. Desconocidas → "[var_name]".
 */
export function buildSampleVars(
  slug: string,
  variableNames: string[],
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const v of variableNames) {
    result[v] = DEFAULTS[v] ?? `[${v}]`;
  }
  // Slug-specific overrides (placeholder por si en el futuro algún slug
  // necesita defaults distintos)
  if (slug === "team_invitation") {
    result.inviter_name = result.inviter_name || "Sam Maan";
  }
  // La muestra de factura es USD; no inventa un equivalente VES ni tasa.
  if (slug === "invoice_emitted") {
    if ("total_ves" in result) result.total_ves = "—";
    if ("bcv_rate" in result) result.bcv_rate = "—";
  }
  return result;
}

/**
 * Render client-side de un template HTML con variables {{var}}.
 * NO ejecuta JS · solo sustitución de strings.
 */
export function renderTemplateClient(
  html: string,
  vars: Record<string, string>,
): string {
  return html.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => {
    return vars[key] ?? `{{${key}}}`;
  });
}
