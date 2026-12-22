"use client";

/**
 * «Pasar a otro cliente» (SDD-0645) en el detalle del embarque.
 *
 * Panel «Cliente» con el Shipping Mark actual y un botón. El botón abre la
 * ventana flotante `AsignarClienteDialog` (buscar, vista previa, motivo y
 * guardar). Sólo lo monta quien tiene la acción `reassign_shipment_owner`; la
 * base repite el candado.
 *
 * SDD-0662 · con `sinCliente` (embarque en el Shipping Mark comodín) el panel lo
 * dice y el botón pasa a ser la acción principal, «Asignar cliente»; la ventana
 * usa la asignación rápida (motivo de un clic y «Guardar»).
 */

import { useState } from "react";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { AsignarClienteDialog } from "./AsignarClienteDialog";

export function ReassignClientPanel({
  shipmentId,
  shipmentCode,
  currentMarkbox,
  sinCliente = false,
  puedeCrearCliente = false,
}: {
  shipmentId: string;
  shipmentCode: string;
  currentMarkbox: string | null;
  /** El embarque todavía no tiene dueño: se pide asignarlo. */
  sinCliente?: boolean;
  /** SDD-0740 · el rol puede crear clientes (permiso de edición de Clientes). */
  puedeCrearCliente?: boolean;
}) {
  const verbo = sinCliente ? "Asignar cliente" : "Pasar a otro cliente";
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="studio-ficha-embarque-cliente">
        <div>
          <div className="studio-eyebrow">Cliente</div>
          <strong className="studio-ficha-embarque-cliente-marca">
            {currentMarkbox ?? "Sin Shipping Mark"}
          </strong>
        </div>
        {sinCliente && (
          <Aviso tono="atencion" compacto>
            Este embarque no tiene cliente asignado.
          </Aviso>
        )}
        <button
          type="button"
          className={`studio-btn ${sinCliente ? "studio-btn-primary" : "studio-btn-ghost"} studio-btn-sm`}
          onClick={() => setOpen(true)}
        >
          {verbo}
        </button>
      </div>

      {open && (
        <AsignarClienteDialog
          cola={[{ id: shipmentId, code: shipmentCode }]}
          sinCliente={sinCliente}
          puedeCrearCliente={puedeCrearCliente}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
