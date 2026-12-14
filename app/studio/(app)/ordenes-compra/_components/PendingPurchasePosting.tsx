"use client";

import { useState } from "react";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import { retryPurchaseOrderPosting } from "../actions";

export function PendingPurchasePosting({ orderId, billId, onDone }: {
  orderId: string;
  billId: string;
  onDone: () => void;
}) {
  const toast = useToast();
  const [message, setMessage] = useState("La cuenta por pagar está vinculada. Falta confirmar su asiento.");

  return (
    <>
      <Aviso tono="atencion" titulo="Causación pendiente" compacto>{message}</Aviso>
      <ActionButton
        variant="dark"
        size="sm"
        idleLabel="Reintentar causación"
        loadingLabel="Contabilizando…"
        successLabel={null}
        onAction={async () => {
          try {
            const result = await retryPurchaseOrderPosting(orderId, billId);
            if (result.outcome === "pending") {
              setMessage(result.message);
              return;
            }
            toast.success(`Asiento ${result.entryCode} confirmado.`);
            onDone();
          } catch {
            setMessage("No pudimos confirmar el asiento. Puedes volver a intentar con esta cuenta por pagar.");
          }
        }}
      />
    </>
  );
}
