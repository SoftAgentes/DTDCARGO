/** SDD-0688 F18. Estado de navegación puro; no consulta ni calcula dinero. */
import type { InvoiceFilters, InvoiceTab } from './invoice-queries';

export const INVOICE_PAGE_SIZE = 50;
export const INVOICE_SORTS = ['created_at', 'invoice_code', 'client_name', 'issued_at', 'due_date', 'total_amount'] as const;
export type InvoiceSort = typeof INVOICE_SORTS[number];
export type InvoiceListState = InvoiceFilters & { page: number; sort: InvoiceSort; direction: 'asc' | 'desc' };
export type InvoicePageMeta = { page: number; pageSize: number; total: number; today?: string };

export function parseInvoiceListState(raw: Record<string, string | string[] | undefined>): InvoiceListState {
  const one = (key: string) => { const value = raw[key]; return Array.isArray(value) ? value[0] : value; };
  const tab = one('tab');
  const sort = one('sort');
  const page = one('page') ?? '';
  return {
    tab: tab === 'pending' || tab === 'overdue' || tab === 'paid' ? tab : 'all',
    q: one('q')?.trim() || undefined,
    clientMarkbox: one('client') || undefined,
    // Límite del parámetro integer de PostgreSQL; el offset SQL usa bigint.
    page: /^[1-9]\d*$/.test(page) && Number.isSafeInteger(Number(page)) ? Math.min(Number(page), 2_147_483_647) : 1,
    sort: INVOICE_SORTS.includes(sort as InvoiceSort) ? sort as InvoiceSort : 'created_at',
    direction: one('dir') === 'asc' ? 'asc' : 'desc',
  };
}

/** Next toma el primer valor de parámetros repetidos; el CSV nuevo hace igual. */
export function parseInvoiceListSearchParams(params: URLSearchParams): InvoiceListState {
  const raw: Record<string, string> = {};
  for (const key of params.keys()) raw[key] = params.get(key) ?? '';
  return parseInvoiceListState(raw);
}

/** Conserva contexto ajeno (rastro, origen) y todos los filtros no modificados. */
export function invoiceListHref(current: string, patch: Partial<InvoiceListState>, resetPage = false): string {
  const params = new URLSearchParams(current);
  const before = parseInvoiceListSearchParams(params);
  const fields = { q: 'q', clientMarkbox: 'client', tab: 'tab', sort: 'sort', direction: 'dir', page: 'page' } as const;
  for (const [field, key] of Object.entries(fields)) {
    if (!(field in patch)) continue;
    const value = patch[field as keyof InvoiceListState];
    if (value == null || value === '' || (field === 'page' && value === 1) || (field === 'tab' && value === 'all')) params.delete(key);
    else params.set(key, String(value).trim());
  }
  const after = parseInvoiceListSearchParams(params);
  const changed = (['q', 'clientMarkbox', 'tab', 'sort', 'direction'] as const).some(key => before[key] !== after[key]);
  // También cubre escribir q y pulsar Siguiente antes de que venza el debounce.
  if (resetPage || changed) params.delete('page');
  return params.size ? `/studio/facturacion?${params}` : '/studio/facturacion';
}

export function invoiceListExportHref(current: string): string {
  const params = new URLSearchParams(current);
  params.set('tipo', 'facturas');
  params.set('vista', 'pagina');
  return `/api/studio/comercial/export?${params}`;
}

export const invoiceTabTotal = (counts: Record<InvoiceTab, number>, tab?: InvoiceTab) => counts[tab ?? 'all'];
