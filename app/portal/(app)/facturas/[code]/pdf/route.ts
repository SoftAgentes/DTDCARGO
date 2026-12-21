/**
 * SDD-0281 · GET /portal/facturas/[code]/pdf — el cliente se lleva su factura.
 *
 * El portal ya dejaba VER la factura y reportar su pago (SDD-0134), pero no
 * TENERLA. Para un importador la factura es el documento que va a su contador y
 * a su banco: sin PDF, el equipo la armaba a mano o mandaba una captura.
 *
 * ⚠️ **Un route handler NO ejecuta el layout `(app)`.** El gate de sesión del
 * portal vive en ese layout, así que acá no protege nada. Quien protege es el
 * principal Portal (SDD-0462): `getPortalClientPrincipal` exige sesión, vínculo
 * activo y cliente vivo del mismo tenant, y se resuelve ANTES de leer la
 * factura. Sin principal responde 404 sin consultar facturas. Con principal,
 * `getMyInvoiceForPrincipal` filtra por código + tenant + Shipping Mark +
 * `neq borrador`. Fail-closed por construcción, no por el layout.
 *
 * Los tres casos —no existe, no es tuya, es un borrador interno— responden el
 * MISMO 404. Distinguirlos le confirmaría a cualquiera qué códigos existen.
 *
 * Sale como `attachment` (a diferencia del Studio, que abre el visor): el
 * cliente entra a esto para guardar el archivo, no para leerlo en pantalla —
 * la pantalla ya la tiene en `/portal/facturas/[code]`.
 */

import { createElement, type ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import {
  getMyInvoiceForPrincipal,
  getPortalClientPrincipal,
} from "@/lib/portal/portal-queries";
import { getCompanyDataForTenant } from "@/lib/studio/company-queries";
import { FacturaDocument } from "@/lib/studio/pdf/factura-pdf";
import { noEncontrado, nombreSeguro, respuestaPdf } from "@/lib/studio/pdf/pdf-response";
import { codigoNotaEntrega } from "@/lib/studio/invoice-numbering";
import { getInvoiceNumberingForTenant } from "@/lib/studio/numbering-queries";
import { shippingMarkDeNota } from "@/lib/studio/markbox-history-queries";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: raw } = await params;
  const code = decodeURIComponent(raw);

  const supabase = await createClient();

  // SDD-0462 · Primero el principal: su tenant gobierna la factura y el emisor.
  // El Shipping Mark sólo es único dentro de un tenant, así que la factura nunca
  // decide de qué empresa se leen los datos.
  const principal = await getPortalClientPrincipal(supabase);
  if (!principal) return noEncontrado("Nota de entrega");

  const inv = await getMyInvoiceForPrincipal(supabase, principal, code);
  if (!inv) return noEncontrado("Nota de entrega");

  // La propiedad ya quedó probada arriba (principal + factura de su tenant);
  // los datos del emisor y el historial se leen con admin, acotados al tenant
  // DEL PRINCIPAL y al Shipping Mark de su ficha.
  const admin = createAdminClient();
  const [company, numbering, shipping] = await Promise.all([
    getCompanyDataForTenant(admin, principal.tenantId).catch(() => null),
    getInvoiceNumberingForTenant(admin, principal.tenantId),
    shippingMarkDeNota(admin, principal.tenantId, principal.client.markbox),
  ]);
  const codigoVisible = codigoNotaEntrega(inv.code, numbering);

  const doc = createElement(FacturaDocument, {
    invoice: {
      code: codigoVisible,
      clientName: inv.clientName,
      clientMarkbox: principal.client.markbox,
      clientMarkboxActual: shipping.actual,
      clientMarkboxHistorial: shipping.anteriores.map((h) => h.markbox),
      shipmentCode: inv.shipmentCode,
      currency: inv.currency,
      fxRate: inv.fxRate,
      fxRateSource: inv.fxRateSource ?? null,
      fxRateValidOn: inv.fxRateValidOn ?? null,
      ivaRate: inv.ivaRate,
      base: inv.base,
      ivaAmount: inv.ivaAmount,
      total: inv.total,
      paid: inv.paid,
      status: inv.status,
      issuedAt: inv.issuedAt,
      dueDate: inv.dueDate,
      lines: inv.lines,
      notes: inv.notes,
    },
    emisor: company
      ? {
          tradeName: company.identity.tradeName,
          legalName: "",
          rif: "",
          email: company.identity.commercialEmail,
          phone: company.identity.phone,
          website: company.identity.website,
          cuentas: company.bankAccounts.map((b) => ({
            bankName: b.bankName,
            accountType: b.accountType,
            currency: b.currency,
            accountNumber: b.accountNumber,
          })),
        }
      : undefined,
  }) as ReactElement<DocumentProps>;

  return respuestaPdf(doc, {
    nombreArchivo: `nota-entrega-${nombreSeguro(codigoVisible)}.pdf`,
    disposicion: "attachment",
  });
}
