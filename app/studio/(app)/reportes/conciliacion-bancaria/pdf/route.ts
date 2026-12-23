import { createElement, type ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import { createClient } from "@/lib/db/server";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarConciliacionBancaria } from "@/lib/studio/reports/contables/queries-conciliacion";
import { parseFiltrosConciliacion } from "@/lib/studio/reports/contables/conciliacion";
import { buildConciliacionPdf } from "@/lib/studio/reports/contables/export-conciliacion";
import { ReporteContableDocument } from "@/lib/studio/pdf/reporte-contable-pdf";
import { respuestaPdf } from "@/lib/studio/pdf/pdf-response";

export const dynamic = "force-dynamic";

const SIN_CACHE = {
  "Cache-Control": "private, no-store",
  "Content-Type": "text/plain; charset=utf-8",
};

export async function GET(req: Request) {
  const supabase = await createClient();
  const denial = await denegacionLecturaReportesContables(supabase);
  if (denial) {
    return new Response(denial, { status: 403, headers: SIN_CACHE });
  }

  const url = new URL(req.url);
  const raw = Object.fromEntries(url.searchParams.entries());
  const hoy = fechaCaracas();
  const { filtros, errores } = parseFiltrosConciliacion(raw, hoy);
  if (errores.length > 0) {
    return new Response(errores.join(" "), { status: 400, headers: SIN_CACHE });
  }

  const consulta = await consultarConciliacionBancaria(supabase, filtros);
  if (consulta.reporte.moduloNoDisponible) {
    return new Response(
      "El módulo de conciliación bancaria no está disponible en este entorno.",
      { status: 400, headers: SIN_CACHE },
    );
  }
  if (consulta.reporte.cuentaFiltradaNoEncontrada) {
    return new Response(
      "La cuenta filtrada no existe o no tiene extractos bancarios cargados.",
      { status: 400, headers: SIN_CACHE },
    );
  }
  if (consulta.reporte.sinExtractos) {
    return new Response(
      "No hay extractos bancarios para la cuenta y el período seleccionados.",
      { status: 400, headers: SIN_CACHE },
    );
  }

  const input = buildConciliacionPdf(consulta.reporte, hoy);
  const doc = createElement(ReporteContableDocument, { input }) as ReactElement<DocumentProps>;
  return respuestaPdf(doc, {
    nombreArchivo: `dtd-cargo-conciliacion-bancaria-${hoy}.pdf`,
    disposicion: "attachment",
  });
}
