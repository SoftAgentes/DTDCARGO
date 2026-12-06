import type { Metadata } from "next";
import Link from "next/link";
import { listMyShipments } from "@/lib/portal/portal-queries";
import { COPY } from "@/lib/portal/soporte-casos/copy";
import { listarMisCasos } from "@/lib/portal/soporte-casos/lecturas";
import { esUuid } from "@/lib/portal/soporte-casos/rutas";
import { NuevoCasoForm } from "../_components/NuevoCasoForm";
import { entradaDeCasos } from "../_lib/entrada";

export const metadata: Metadata = { title: COPY.titulos.nuevo };

/**
 * «Nuevo caso» (SDD-0719 §4.7): pantalla propia, con el recorrido de un ticket.
 *
 * `?anterior=<caso>` llega desde un caso cerrado hace más de 7 días: la descripción empieza
 * con el número de ese caso. El número se busca entre los casos de la sesión; el texto nunca
 * sale de la URL.
 */
export default async function NuevoCasoPage({
  searchParams,
}: {
  searchParams: Promise<{ anterior?: string }>;
}) {
  const { anterior } = await searchParams;
  const { sesion } = await entradaDeCasos();

  const [envios, anteriorCodigo] = await Promise.all([
    listMyShipments(sesion),
    esUuid(anterior)
      ? listarMisCasos(sesion).then(({ casos }) => casos?.find((c) => c.id === anterior)?.codigo ?? null)
      : Promise.resolve(null),
  ]);

  return (
    <div className="max-w-[640px]">
      <Link
        href="/portal/soporte"
        className="inline-flex min-h-[44px] items-center text-[13.5px] font-semibold text-accion-text hover:text-accion-hover"
      >
        <span aria-hidden className="mr-1.5">
          ←
        </span>
        {COPY.nuevo.volver}
      </Link>
      <h1 className="mt-2 h-display" style={{ fontSize: "clamp(28px, 4.2vw, 44px)" }}>
        {COPY.nuevo.titulo}
      </h1>
      <p className="mt-3 text-[14.5px] text-grey-700 leading-[1.55]">{COPY.nuevo.loLeeUnaPersona}</p>

      <NuevoCasoForm
        envios={envios.map((e) => ({ id: e.id, code: e.code }))}
        descripcionInicial={anteriorCodigo ? COPY.nuevo.continuacion(anteriorCodigo) : undefined}
      />
    </div>
  );
}
