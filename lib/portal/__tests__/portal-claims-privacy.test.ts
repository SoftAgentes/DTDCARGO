// @vitest-environment node
/**
 * SDD-0722 · Soporte/Reclamos no serializa el número de contenedor al navegador.
 *
 * `listMyClaims` devolvía `container_code` como `containerCode` y `soporte/page.tsx`
 * lo pasaba al componente cliente `PortalClaims`, que lo recibía serializado en las
 * props aunque nunca lo pintaba. Esta prueba siembra un reclamo con `container_code`
 * poblado (y otros identificadores sensibles del embarque) y comprueba que la
 * respuesta —lo único que viaja al navegador— no los contiene: ni como clave, ni
 * como valor, ni en la serialización completa.
 */
import { describe, expect, it } from "vitest";
import { listMyClaims } from "../portal-claims";
import {
  MARKBOX,
  TENANT_A,
  TENANT_B,
  portalDouble,
  portalMembership,
  type Row,
} from "./portal-tenant-double";

const LEGACY_RPC = {
  get_portal_client_markbox: MARKBOX,
  get_portal_client_tenant: TENANT_A,
};

/**
 * Fila de `client_claims` con el contenedor y los demás identificadores sensibles
 * del embarque poblados. El doble no modela la RLS pero sí aplica los filtros,
 * así que sólo la fila del tenant A y el Shipping Mark del principal pasa.
 */
function claim(row: Partial<Row> = {}): Row {
  return {
    id: "claim-priv",
    tenant_id: TENANT_A,
    client_markbox: MARKBOX,
    claim_code: "RC-PRIV",
    claim_type: "danio",
    description: "Llegó una caja con daño",
    status: "abierto",
    amount_usd: 10,
    insured: false,
    shipment_code: "DTD-0001-0007",
    container_code: "MSCU-1234567",
    // Campos que NO existen en `client_claims` pero que conviene fijar por si una
    // regresión los trajera: la respuesta no debe contenerlos tampoco.
    seal: "SEAL-0001",
    vessel: "COSCO FORTUNE",
    voyage: "V-2026-041",
    bl_number: "BL-123456",
    booking: "BKG-0009",
    carrier: "COSCO",
    resolution_note: null,
    created_at: "2026-10-01T00:00:00Z",
    deleted_at: null,
    ...row,
  };
}

describe("SDD-0722 · Reclamos del Portal sin contenedor", () => {
  it("la respuesta no contiene containerCode ni identificadores sensibles, aunque la fila los tenga", async () => {
    const { db } = portalDouble({
      tables: {
        client_users: [portalMembership()],
        client_claims: [
          claim(),
          // Fila de otro tenant con el mismo Shipping Mark: no debe aparecer
          // (filtro por tenant), y menos su contenedor.
          claim({
            id: "claim-ajeno",
            tenant_id: TENANT_B,
            client_markbox: MARKBOX,
            claim_code: "RC-AJENO",
            container_code: "TCLU-9999999",
          }),
        ],
      },
      rpc: LEGACY_RPC,
    });

    const claims = await listMyClaims(db);
    expect(claims.map((c) => c.code)).toEqual(["RC-PRIV"]);

    const own = claims[0];
    // 1) La clave `containerCode` ya no existe en el objeto devuelto.
    expect(own).not.toHaveProperty("containerCode");
    // 2) Whitelist exacta de claves: lo único que se serializa es lo de la lista.
    expect(Object.keys(own).sort()).toEqual([
      "amountUsd",
      "code",
      "createdAt",
      "description",
      "id",
      "insured",
      "resolutionNote",
      "shipmentCode",
      "status",
      "type",
    ]);
    // 3) Los valores sensibles sembrados no viajan en la serialización.
    const json = JSON.stringify(claims);
    for (const sensible of [
      "MSCU-1234567",
      "TCLU-9999999",
      "SEAL-0001",
      "COSCO FORTUNE",
      "V-2026-041",
      "BL-123456",
      "BKG-0009",
    ]) {
      expect(json).not.toContain(sensible);
    }
    // 4) Ni como clave: una regresión que re-agregara el campo (aunque vacío)
    //     aparecería acá.
    expect(json).not.toMatch(
      /"containerCode"|"container_code"|"seal"|"vessel"|"voyage"|"booking"|"carrier"|"naviera"|"bl_number"/i,
    );
  });

  it("sin principal no consulta reclamos y devuelve lista vacía", async () => {
    const { db } = portalDouble({
      userId: null,
      tables: { client_users: [portalMembership()], client_claims: [claim()] },
      rpc: LEGACY_RPC,
    });
    const claims = await listMyClaims(db);
    expect(claims).toEqual([]);
  });
});
