import { createElement, type ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import { createClient } from "@/lib/db/server";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarVentasPorProducto } from "@/lib/studio/reports/contables/queries";
import { parseFiltrosVentas } from "@/lib/studio/reports/contables/ventas";
import { buildVentasProductoPdf } from "@/lib/studio/reports/contables/export";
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
  const { filtros, errores } = parseFiltrosVentas(raw, hoy);
  if (errores.length > 0) {
    return new Response(errores.join(" "), {
      status: 400,
      headers: { "Cache-Control": "private, no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const grupoRaw = raw.grupo;
  const grupo = typeof grupoRaw === "string" && grupoRaw.trim() ? grupoRaw.trim() : null;

  const consulta = await consultarVentasPorProducto(supabase, filtros);
  const input = buildVentasProductoPdf(consulta.resultado, consulta.opciones, hoy, { grupo });
  const doc = createElement(ReporteContableDocument, { input }) as ReactElement<DocumentProps>;
  return respuestaPdf(doc, {
    nombreArchivo: `dtd-cargo-ventas-por-producto-${hoy}.pdf`,
    disposicion: "attachment",
  });
}
