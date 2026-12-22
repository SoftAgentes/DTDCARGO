import { createElement, type ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import { createClient } from "@/lib/db/server";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarAging } from "@/lib/studio/reports/contables/queries";
import {
  parseFiltrosReporte,
  TRAMOS_AGING,
  type TramoAging,
} from "@/lib/studio/reports/contables/types";
import { buildAgingPdf } from "@/lib/studio/reports/contables/export";
import { ReporteContableDocument } from "@/lib/studio/pdf/reporte-contable-pdf";
import { respuestaPdf } from "@/lib/studio/pdf/pdf-response";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const supabase = await createClient();
  const denial = await denegacionLecturaReportesContables(supabase);
  if (denial) {
    return new Response(denial, {
      status: 403,
      headers: { "Cache-Control": "private, no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const url = new URL(req.url);
  const raw = Object.fromEntries(url.searchParams.entries());
  const hoy = fechaCaracas();
  const { filtros, errores } = parseFiltrosReporte(raw, hoy);
  if (errores.length > 0) {
    return new Response(errores.join(" "), {
      status: 400,
      headers: { "Cache-Control": "private, no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const lado = raw.lado === "cxc" || raw.lado === "cxp" ? raw.lado : null;
  const grupo = typeof raw.grupo === "string" && raw.grupo.trim() ? raw.grupo.trim() : null;
  const tramo =
    typeof raw.tramo === "string" && TRAMOS_AGING.some((t) => t.id === raw.tramo)
      ? (raw.tramo as TramoAging)
      : null;
  const consulta = await consultarAging(supabase, filtros);
  const input = buildAgingPdf(consulta.resultado, consulta.opciones, { lado, grupo, tramo }, hoy);
  const doc = createElement(ReporteContableDocument, { input }) as ReactElement<DocumentProps>;
  return respuestaPdf(doc, {
    nombreArchivo: `dtd-cargo-aging-${lado ?? "cxc-cxp"}-${hoy}.pdf`,
    disposicion: "attachment",
  });
}
