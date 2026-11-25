// Solo datos inventados para el transporte local y pruebas de F18.
import type { Invoice } from '../invoice-types';
export const INVOICE_FIXTURE_DAY = '2026-11-24';
export const INVOICE_FIXTURE_TENANT = 'aaaaaaaa-0000-4000-8000-000000000001';
export function invoicePageSynthetic(count = 201, paidIndex = 200, year = new Date().getFullYear()): Invoice[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    tenant_id: INVOICE_FIXTURE_TENANT, invoice_code: `F-FICTICIO-${String(index + 1).padStart(6, '0')}`,
    client_markbox: 'DTD-FICTICIO', client_name: 'Cliente ficticio F18', client_rif: null, client_doc_kind: null,
    shipment_id: null, shipment_code: 'DTDU-FICTICIO', currency: 'USD', fx_rate: null,
    iva_rate: 0, iva_mode: 'sin_iva', base_amount: 100, iva_amount: 0, total_amount: 100,
    status: index === paidIndex ? 'pagada' : 'emitida', issued_at: `${year}-01-01`, due_date: '2099-01-01',
    paid_amount: index === paidIndex ? 100 : 0, last_payment_at: null,
    lines: [{ desc: 'Servicio ficticio', qty: 1, unitPrice: 100 }], notes: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', deleted_at: null,
  }));
}
