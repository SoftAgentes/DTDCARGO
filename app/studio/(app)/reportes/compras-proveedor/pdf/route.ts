import { createElement, type ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import { createClient } from "@/lib/db/server";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarComprasPorProveedor } from "@/lib/studio/reports/contables/queries";
import { parseFiltrosCompras } from "@/lib/studio/reports/contables/compras";
import { buildComprasProveedorPdf } from "@/lib/studio/reports/contables/export";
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
  const { filtros, errores } = parseFiltrosCompras(raw, hoy);
  if (errores.length > 0) {
    return new Response(errores.join(" "), {
      status: 400,
      headers: { "Cache-Control": "private, no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const consulta = await consultarComprasPorProveedor(supabase, filtros);
  const input = buildComprasProveedorPdf(consulta.resultado, consulta.opciones, hoy);
  const doc = createElement(ReporteContableDocument, { input }) as ReactElement<DocumentProps>;
  return respuestaPdf(doc, {
    nombreArchivo: `dtd-cargo-compras-por-proveedor-${hoy}.pdf`,
    disposicion: "attachment",
  });
}
