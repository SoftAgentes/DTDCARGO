import { Badge } from "@/app/studio/_components/ui/Badge";
import { montoFacturaOv } from "@/lib/studio/sales-orders/monto-factura-ov";
import type { SalesOrderInvoiceRef } from "@/lib/studio/sales-orders/queries";

/**
 * SDD-0687 (addendum OV, migración 0575) · El monto de una factura en la lista
 * del drawer de la OV: en dólares con su tasa, o en su moneda con «Sin tasa».
 * La regla vive en `montoFacturaOv`; aquí solo se pinta.
 */
export function MontoFacturaOv({
  inv,
}: {
  inv: Pick<SalesOrderInvoiceRef, "total_amount" | "currency" | "fx_rate">;
}) {
  const m = montoFacturaOv(inv);
  return (
    <div style={{ textAlign: "right", minWidth: 0 }}>
      <div
        style={{
          font: "700 12px/1 var(--f-mono)",
          color: "var(--ink)",
          whiteSpace: "nowrap",
        }}
      >
        {m.principal}
      </div>
      {m.sinTasa ? (
        <div style={{ marginTop: 4 }}>
          <Badge tone="neutral" size="sm">
            Sin tasa
          </Badge>
        </div>
      ) : m.detalle ? (
        <div
          style={{
            font: "500 10.5px/1.3 var(--f-mono)",
            color: "var(--ink-soft)",
            marginTop: 4,
            whiteSpace: "nowrap",
          }}
        >
          {m.detalle}
        </div>
      ) : null}
    </div>
  );
}
