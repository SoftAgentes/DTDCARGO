/** Datos ficticios y expectativas literales; independientes de los formatters. */
import type { AnnualBillingRead } from "@/lib/shared/annual-billing";

export const casosAnuales: { billing: AnnualBillingRead; monto: string; estado: string }[] = [
  { billing: { state: "completo", subtotalUsd: "9876.50", sinTasaCount: 0 }, monto: "$9.876,50", estado: "Facturación completa" },
  { billing: { state: "completo", subtotalUsd: "0.00", sinTasaCount: 0 }, monto: "$0,00", estado: "Facturación completa" },
  { billing: { state: "completo", subtotalUsd: "-50.01", sinTasaCount: 0 }, monto: "−$50,01", estado: "Facturación completa" },
  { billing: { state: "completo", subtotalUsd: "900719925474099312345.67", sinTasaCount: 0 }, monto: "$900.719.925.474.099.312.345,67", estado: "Facturación completa" },
  { billing: { state: "sin_tasa", subtotalUsd: "100.01", sinTasaCount: 1200 }, monto: "$100,01", estado: "Subtotal parcial · 1.200 facturas sin tasa" },
  { billing: { state: "sin_tasa", subtotalUsd: "0.00", sinTasaCount: 1 }, monto: "$0,00", estado: "Subtotal parcial · 1 factura sin tasa" },
  { billing: { state: "datos_invalidos", subtotalUsd: null, sinTasaCount: 1200 }, monto: "—", estado: "Datos de facturación inválidos · 1.200 sin tasa" },
  { billing: { state: "no_disponible", subtotalUsd: null, sinTasaCount: null }, monto: "—", estado: "Facturación anual no disponible" },
];

export const leadFicticio = {
  id: 1, name: "Caso ficticio anual", status_id: 142, pipeline_id: 1, price: 9876.5,
  responsible_user_id: 10, kommo_created_at: null, kommo_updated_at: null, closed_at: null,
  last_inbound_at: null, last_outbound_at: null, last_message_origin: null,
};
export const pipelinesFicticios = [{ id: 1, name: "Ventas ficticias", sort: 0, is_main: true }];
export const statusesFicticios = [{ id: 142, pipeline_id: 1, name: "Ganado ficticio", color: null, sort: 1, type: 0 }];
