/**
 * SDD-0736 · PDF genérico de reportes contables del Studio.
 *
 * Recibe un `ReporteContablePdfInput` ya calculado (secciones + filtros) y solo
 * pinta: membrete de marca, filtros aplicados, avisos y tablas. Reutilizable
 * para las fases siguientes (P&L general, balance, libro mayor, diario).
 *
 * Colores hardcodeados a valores de luz: react-pdf no lee CSS vars; el PDF es
 * un documento formal, no la app.
 */

import { Document, Page, View, Text, StyleSheet } from "@react-pdf/renderer";
import { PDF, Membrete } from "./pdf-doc";
import type {
  ReporteContablePdfInput,
  ReportePdfColumna,
  ReportePdfSeccion,
} from "@/lib/studio/reports/contables/pdf-types";

function fechaCorta(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 34,
    paddingBottom: 42,
    paddingHorizontal: 32,
    fontSize: 8.5,
    color: PDF.INK,
  },
  subtitulo: { fontSize: 9.5, color: PDF.MUTE, marginTop: 2 },
  filtros: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderWidth: 0.5,
    borderColor: PDF.BORDER,
    paddingVertical: 7,
    paddingHorizontal: 9,
    marginBottom: 10,
  },
  filtro: { width: "50%", marginBottom: 3, paddingRight: 8 },
  filtroLabel: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: PDF.MUTE,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  filtroValor: { fontSize: 8.5, color: PDF.INK },
  aviso: {
    fontSize: 7.8,
    color: PDF.INK,
    marginBottom: 4,
    lineHeight: 1.35,
  },
  seccion: { marginTop: 12 },
  tituloSeccion: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: PDF.NAVY,
    marginBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: PDF.NAVY,
    paddingBottom: 3,
  },
  thead: { flexDirection: "row", marginBottom: 2 },
  th: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: PDF.MUTE,
    textTransform: "uppercase",
    paddingRight: 4,
  },
  tr: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: PDF.BORDER,
    paddingVertical: 3.5,
  },
  td: { fontSize: 7.8, paddingRight: 4 },
  tdRight: { fontSize: 7.8, paddingRight: 4, textAlign: "right" },
  total: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: PDF.NAVY,
    paddingTop: 4,
    marginTop: 1,
  },
  totalTd: { fontSize: 8, fontFamily: "Helvetica-Bold", paddingRight: 4 },
  totalTdRight: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    paddingRight: 4,
    textAlign: "right",
  },
  nota: { fontSize: 7.5, color: PDF.MUTE, marginTop: 4, lineHeight: 1.35 },
  vacio: { fontSize: 8.5, color: PDF.MUTE, marginTop: 4 },
  pie: {
    position: "absolute",
    bottom: 20,
    left: 32,
    right: 32,
    fontSize: 7,
    color: PDF.MUTE,
    textAlign: "center",
  },
});

function ancho(col: ReportePdfColumna): number {
  return col.width && col.width > 0 ? col.width : 1;
}

function Fila({
  valores,
  columnas,
  total = false,
}: {
  valores: string[];
  columnas: ReportePdfColumna[];
  total?: boolean;
}) {
  return (
    <View style={total ? styles.total : styles.tr}>
      {columnas.map((col, i) => (
        <Text
          key={`${col.label}-${i}`}
          style={
            total
              ? col.align === "right"
                ? styles.totalTdRight
                : styles.totalTd
              : col.align === "right"
                ? styles.tdRight
                : styles.td
          }
        >
          {valores[i] ?? ""}
        </Text>
      ))}
    </View>
  );
}

function Seccion({ seccion }: { seccion: ReportePdfSeccion }) {
  return (
    <View style={styles.seccion} wrap>
      <Text style={styles.tituloSeccion}>{seccion.titulo}</Text>
      <View style={styles.thead}>
        {seccion.columnas.map((col, i) => (
          <Text
            key={`${col.label}-${i}`}
            style={[
              styles.th,
              { flexGrow: ancho(col), flexBasis: 0 },
              col.align === "right" ? { textAlign: "right" } : {},
            ]}
          >
            {col.label}
          </Text>
        ))}
      </View>
      {seccion.filas.length === 0 ? (
        <Text style={styles.vacio}>Sin datos para los filtros aplicados.</Text>
      ) : (
        seccion.filas.map((fila, idx) => (
          <View key={`r-${idx}`} style={styles.tr} wrap={false}>
            {seccion.columnas.map((col, i) => (
              <Text
                key={`c-${i}`}
                style={[
                  col.align === "right" ? styles.tdRight : styles.td,
                  { flexGrow: ancho(col), flexBasis: 0 },
                ]}
              >
                {fila[i] ?? ""}
              </Text>
            ))}
          </View>
        ))
      )}
      {seccion.totales && seccion.totales.length > 0 && (
        <Fila valores={seccion.totales} columnas={seccion.columnas} total />
      )}
      {seccion.nota && <Text style={styles.nota}>{seccion.nota}</Text>}
    </View>
  );
}

export function ReporteContableDocument({ input }: { input: ReporteContablePdfInput }) {
  return (
    <Document title={input.titulo} author="DTD Cargo">
      <Page size="A4" orientation="landscape" style={styles.page}>
        <Membrete
          papelBd076
          docTitle={input.titulo}
          metaLines={[
            input.subtitulo ?? "",
            `Emitido: ${fechaCorta(input.generadoEl)} · ${input.filtros
              .find((f) => f.label === "Período")
              ?.value ?? ""}`,
          ].filter(Boolean)}
        />
        {input.filtros.length > 0 && (
          <View style={styles.filtros}>
            {input.filtros.map((f) => (
              <View key={`${f.label}-${f.value}`} style={styles.filtro}>
                <Text style={styles.filtroLabel}>{f.label}</Text>
                <Text style={styles.filtroValor}>{f.value}</Text>
              </View>
            ))}
          </View>
        )}
        {(input.avisos ?? []).map((a, i) => (
          <Text key={`a-${i}`} style={styles.aviso}>
            · {a}
          </Text>
        ))}
        {input.secciones.map((s, i) => (
          <Seccion key={`s-${i}`} seccion={s} />
        ))}
        <Text
          style={styles.pie}
          render={({ pageNumber, totalPages }) =>
            `DTD Cargo · Reporte contable · Página ${pageNumber} de ${totalPages}`
          }
          fixed
        />
      </Page>
    </Document>
  );
}
