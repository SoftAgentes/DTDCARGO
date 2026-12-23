import { createElement, type ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import { createClient } from "@/lib/db/server";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarEstadoFlujosEfectivo } from "@/lib/studio/reports/contables/queries";
import { parseFiltrosFlujo } from "@/lib/studio/reports/contables/flujo";
import { buildEstadoFlujosPdf } from "@/lib/studio/reports/contables/export";
import { ReporteContableDocument } from "@/lib/studio/pdf/reporte-contable-pdf";
import { respuestaPdf } from "@/lib/studio/pdf/pdf-response";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const supabase = await createClient();
  const denial = await denegacionLecturaReportesContables(supabase);
  if (denial) {
    return new Response(denial, {
      status: 403,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  }

  const url = new URL(req.url);
  const raw = Object.fromEntries(url.searchParams.entries());
  const hoy = fechaCaracas();
  const { filtros, errores } = parseFiltrosFlujo(raw, hoy);
  if (errores.length > 0) {
    return new Response(errores.join(" "), {
      status: 400,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  }

  const consulta = await consultarEstadoFlujosEfectivo(supabase, filtros);
  if (consulta.reporte.cuentaFiltradaNoEncontrada) {
    return new Response("La cuenta filtrada no existe o no es una cuenta de efectivo.", {
      status: 400,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  }
  if (consulta.reporte.sinCuentasEfectivo) {
    return new Response("No hay cuentas de efectivo en el plan de cuentas.", {
      status: 400,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  }
  const input = buildEstadoFlujosPdf(consulta.reporte, hoy);
  const doc = createElement(ReporteContableDocument, { input }) as ReactElement<DocumentProps>;
  return respuestaPdf(doc, {
    nombreArchivo: `dtd-cargo-estado-flujos-efectivo-${hoy}.pdf`,
    disposicion: "attachment",
  });
}
