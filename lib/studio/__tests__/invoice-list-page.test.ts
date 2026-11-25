import { describe, it, expect, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { listInvoicePage, invoiceKpis } from '../invoice-queries';
import { computeBalance, isOverdue } from '../invoice-types';
import { parseInvoiceListState, parseInvoiceListSearchParams, invoiceListHref, invoiceListExportHref } from '../invoice-list-page';
import { invoicePageSynthetic, INVOICE_FIXTURE_DAY } from '../fixtures/invoice-page-synthetic';

describe('F18: contrato paginado de lectura', () => {
  it('normaliza URL y restaura cliente, búsqueda, tab, dirección y contexto ajeno', () => {
    const state = parseInvoiceListState({ q: ' Cliente ', client: 'DTD-FICTICIO', tab: 'paid', page: '5', sort: 'invoice_code', dir: 'asc' });
    expect(state).toMatchObject({ q: 'Cliente', clientMarkbox: 'DTD-FICTICIO', tab: 'paid', page: 5, sort: 'invoice_code', direction: 'asc' });
    const url = invoiceListHref('q=Cliente&client=DTD-FICTICIO&tab=paid&sort=invoice_code&dir=asc&page=5&origen=prueba', { tab: 'overdue' }, true);
    expect(url).toContain('client=DTD-FICTICIO'); expect(url).toContain('origen=prueba'); expect(url).not.toContain('page=');
    for (const page of ['0', '-1', '3x', 'NaN', '1.2']) expect(parseInvoiceListState({ page }).page).toBe(1);
    expect(parseInvoiceListState({ sort: 'total;drop', dir: 'otro', tab: 'otro' })).toMatchObject({ sort: 'created_at', direction: 'desc', tab: 'all' });
  });
  it('q pendiente no puede saltar a página 2 al pulsar antes del debounce', () => {
    const url = invoiceListHref('q=Anterior&page=1&client=DTD-FICTICIO', { q: 'Nuevo', page: 2 });
    const params = new URL(url, 'http://ficticio.invalid').searchParams;
    expect(parseInvoiceListSearchParams(params)).toMatchObject({ q: 'Nuevo', page: 1, clientMarkbox: 'DTD-FICTICIO' });
    const unchanged = invoiceListHref('q=Nuevo&page=1', { q: 'Nuevo', page: 2 });
    expect(parseInvoiceListSearchParams(new URL(unchanged, 'http://ficticio.invalid').searchParams).page).toBe(2);
  });
  it('el enlace opt-in exporta la misma página y parser de la vista, incluso con parámetros repetidos', () => {
    const url = invoiceListExportHref('q=Primero&q=Segundo&page=3&sort=invoice_code&dir=asc&tab=paid&client=DTD-FICTICIO');
    const params = new URL(url, 'http://ficticio.invalid').searchParams;
    expect(params.get('vista')).toBe('pagina');
    expect(parseInvoiceListSearchParams(params)).toMatchObject({ q: 'Primero', page: 3, sort: 'invoice_code', direction: 'asc', tab: 'paid' });
  });
  it('recibe una sola página y conserva conteos completos aunque pagada esté fuera de ella', async () => {
    const rows = invoicePageSynthetic();
    const rpc = vi.fn().mockResolvedValue({ data: { rows: rows.slice(0, 50), page: 1, pageSize: 50, total: 201, counts: { all: 201, pending: 200, overdue: 0, paid: 1 } }, error: null });
    const page = await listInvoicePage({ rpc } as unknown as SupabaseClient, parseInvoiceListState({}), INVOICE_FIXTURE_DAY);
    expect(page.invoices).toHaveLength(50); expect(page.invoices.some(row => row.status === 'pagada')).toBe(false);
    expect(page.counts.paid).toBe(1); expect(page.total).toBe(201); expect(page.today).toBe(INVOICE_FIXTURE_DAY);
    expect(rpc).toHaveBeenCalledOnce(); expect(rpc).toHaveBeenCalledWith('studio_invoice_page', expect.objectContaining({ p_page: 1, p_page_size: 50, p_today: INVOICE_FIXTURE_DAY }));
  });
  it('no degrada a una lectura capada ni inventa totales si falla el transporte', async () => {
    const missing = { rpc: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST202' } }) };
    await expect(listInvoicePage(missing as unknown as SupabaseClient, parseInvoiceListState({}))).rejects.toMatchObject({ code: 'PGRST202' });
    const wrong = { rpc: vi.fn().mockResolvedValue({ data: { rows: [], page: 1, pageSize: 50, total: 1, counts: { all: 1, pending: 1, overdue: 0, paid: 0 } }, error: null }) };
    await expect(listInvoicePage(wrong as unknown as SupabaseClient, parseInvoiceListState({}))).rejects.toThrow(/no coinciden/);
  });
  it('conserva semántica de saldo y vencida incluso en borrador o sin saldo', () => {
    const base = invoicePageSynthetic(1, -1)[0];
    const cases = [
      { status: 'borrador', due_date: '2026-11-23', total_amount: 0, pending: false, overdue: true },
      { status: 'borrador', due_date: null, total_amount: 100, pending: true, overdue: false },
      { status: 'pagada', due_date: '2026-11-23', total_amount: 100, pending: false, overdue: false },
      { status: 'anulada', due_date: '2026-11-23', total_amount: 100, pending: false, overdue: false },
      { status: 'emitida', due_date: '2026-11-23', total_amount: 0, pending: false, overdue: true },
      { status: 'vencida', due_date: '2026-11-25', total_amount: 100, pending: true, overdue: false },
      { status: 'emitida', due_date: '2026-11-24', total_amount: 100, pending: true, overdue: false },
    ] as const;
    for (const c of cases) {
      const row = { ...base, ...c };
      const overdue = isOverdue(row, INVOICE_FIXTURE_DAY);
      const pending = computeBalance(row) > 0 && row.status !== 'pagada' && row.status !== 'anulada' && !overdue;
      expect({ overdue, pending }).toEqual({ overdue: c.overdue, pending: c.pending });
    }
    expect(computeBalance({ total_amount: 999999999999.99, paid_amount: 999999999999.98 })).toBe(0.01);
  });
  it('el KPI financiero sigue agregando toda su población y no la página visible', async () => {
    const allRows = invoicePageSynthetic();
    const client = { from: () => {
      let page = allRows;
      const q = { select: () => q, is: () => q, order: () => q,
        range: (from: number, to: number) => { page = allRows.slice(from, to + 1); return q; },
        then: (resolve: (result: unknown) => void) => Promise.resolve({ data: page, error: null }).then(resolve),
      };
      return q;
    } } as unknown as SupabaseClient;
    const result = await invoiceKpis(client, true);
    expect(result).toMatchObject({ billedYtd: 20100, outstanding: 20000, overdue: 0 });
    expect(result.presentacionMonetaria?.billedYtd.documentos).toBe(201);
  });
});
