/**
 * Últimas actualizaciones (SDD-0738).
 *
 * Vista de solo lectura dentro de Mi perfil: muestra los cambios del Studio
 * agrupados por día y por tipo, con la versión diaria y enlaces a la pantalla
 * y a la PR cuando aplica. Los datos llegan ya validados y agrupados desde
 * `lib/studio/actualizaciones`.
 */

import { Badge, type BadgeTone } from "@/app/studio/_components/ui/Badge";
import { formatearFechaDia } from "@/lib/studio/actualizaciones/formato";
import { numeroDePr } from "@/lib/studio/actualizaciones/agrupar";
import type {
  DiaActualizacionesAgrupado,
  TipoCambio,
} from "@/lib/studio/actualizaciones/types";

const TONO_POR_TIPO: Record<TipoCambio, BadgeTone> = {
  "nueva-funcionalidad": "info",
  mejora: "neutral",
  correccion: "success",
};

const ESTILO_ENLACE = {
  font: "600 12px/1.3 var(--f-sans)",
  color: "var(--accion-text)",
  textDecoration: "underline",
  textUnderlineOffset: 2,
} as const;

export function UltimasActualizaciones({
  dias,
}: {
  dias: DiaActualizacionesAgrupado[];
}) {
  if (dias.length === 0) {
    return (
      <p
        style={{
          margin: 0,
          font: "500 12.5px/1.5 var(--f-sans)",
          color: "var(--ink-soft)",
        }}
      >
        Todavía no hay actualizaciones registradas.
      </p>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <p
        style={{
          margin: 0,
          font: "500 12.5px/1.5 var(--f-sans)",
          color: "var(--ink-soft)",
        }}
      >
        Estos son los cambios entregados en el Studio, agrupados por día y por
        tipo. Cada día de trabajo suma una versión nueva.
      </p>

      {dias.map((dia) => {
        const idTitulo = `actualizaciones-dia-${dia.fecha}`;
        return (
          <section
            key={dia.fecha}
            aria-labelledby={idTitulo}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              padding: "14px 16px",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              borderRadius: "var(--r-md)",
            }}
          >
            <header
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "baseline",
                justifyContent: "space-between",
                gap: "6px 12px",
              }}
            >
              <h3
                id={idTitulo}
                style={{
                  margin: 0,
                  font: "700 14px/1.3 var(--f-sans)",
                  color: "var(--ink)",
                }}
              >
                <time dateTime={dia.fecha}>{formatearFechaDia(dia.fecha)}</time>
              </h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {dia.versiones.map((version) => (
                  <span
                    key={version}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "2px 8px",
                      borderRadius: "var(--r-pill, 999px)",
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      font: "600 12px/1.4 var(--f-mono)",
                      color: "var(--ink-soft)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    v{version}
                  </span>
                ))}
              </div>
            </header>

            {dia.grupos.map((grupo) => (
              <div
                key={grupo.tipo}
                style={{ display: "flex", flexDirection: "column", gap: 8 }}
              >
                <h4 style={{ margin: 0 }}>
                  <Badge tone={TONO_POR_TIPO[grupo.tipo]} size="sm">
                    {grupo.etiqueta}
                  </Badge>
                </h4>
                <ul
                  style={{
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  {grupo.cambios.map((cambio, i) => {
                    const numeroPr = numeroDePr(cambio.pr);
                    const mostrarVersion = dia.versiones.length > 1;
                    return (
                      <li
                        key={`${cambio.version}-${i}`}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                          paddingTop: i > 0 ? 10 : 0,
                          borderTop:
                            i > 0 ? "1px solid var(--border)" : undefined,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "baseline",
                            gap: "2px 8px",
                          }}
                        >
                          <strong
                            style={{
                              font: "600 13px/1.35 var(--f-sans)",
                              color: "var(--ink)",
                            }}
                          >
                            {cambio.titulo}
                          </strong>
                          {mostrarVersion && (
                            <span
                              style={{
                                font: "600 12px/1.3 var(--f-mono)",
                                color: "var(--ink-soft)",
                              }}
                            >
                              v{cambio.version}
                            </span>
                          )}
                        </div>
                        <p
                          style={{
                            margin: 0,
                            font: "500 12.5px/1.5 var(--f-sans)",
                            color: "var(--ink-soft)",
                          }}
                        >
                          {cambio.descripcion}
                        </p>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            gap: "4px 12px",
                          }}
                        >
                          <span
                            style={{
                              font: "600 12px/1.3 var(--f-sans)",
                              color: "var(--ink-soft)",
                            }}
                          >
                            {cambio.modulo}
                          </span>
                          {cambio.enlace && (
                            <a
                              href={cambio.enlace}
                              aria-label={`Abrir en el Studio: ${cambio.modulo}`}
                              style={ESTILO_ENLACE}
                            >
                              Abrir en el Studio
                            </a>
                          )}
                          {cambio.pr && numeroPr && (
                            <a
                              href={cambio.pr}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={ESTILO_ENLACE}
                            >
                              Ver PR #{numeroPr}
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
