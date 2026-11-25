import { useState } from "react";
import { CopiarCodigo } from "@/app/studio/_components/ui/CopiarCodigo";
import { ShippingMarkChip } from "@/app/studio/(app)/clientes/_components/ShippingMarkChip";
import { ShipmentHeader } from "@/app/studio/(app)/tracking/[id]/_components/ShipmentHeader";
import { envioMigas } from "./migas";

/** Solo datos ficticios. Tracking y chip reales; las otras dos filas son composiciones acotadas. */
export function CopiarCodigoFixture() {
  const [selected, select] = useState(0);
  const [expanded, expand] = useState(false);
  return <main style={{ padding: "var(--s-4)", maxWidth: "100%" }}>
    <section data-caso="envio"><ShipmentHeader shipment={envioMigas} nombresOcultos /></section>
    <section data-caso="factura" style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
      <span>F-FICTICIA-001</span><CopiarCodigo codigo="F-FICTICIA-001" tipo="factura" />
    </section>
    <section data-caso="mark" style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
      <ShippingMarkChip clientId="cliente-ficticio" markbox="DTD-8001" canEdit historial={[
        { id: "anterior-ficticio", markbox: "DTD-8000", reason: "Renombre ficticio", retiredAt: "2026-11-24" },
      ]} />
      <CopiarCodigo codigo="DTD-8001" tipo="Shipping Mark" />
    </section>
    <section data-caso="contenedor" onClick={() => select(n => n + 1)} style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
      <button type="button" aria-expanded={expanded} onClick={() => expand(v => !v)}>CONT-FICTICIO-001</button>
      <CopiarCodigo codigo="CONT-FICTICIO-001" tipo="contenedor" />
      <output aria-label="Selecciones de fila">{selected}</output>
    </section>
    <section data-caso="largo"><p style={{ overflowWrap: "anywhere" }}>{"CODIGO-FICTICIO".repeat(24)}</p>
      <CopiarCodigo codigo={"CODIGO-FICTICIO".repeat(24)} tipo="envío" />
    </section>
    <section data-caso="ausente"><CopiarCodigo codigo={null} tipo="contenedor" /></section>
    <button type="button">Siguiente control</button>
  </main>;
}
