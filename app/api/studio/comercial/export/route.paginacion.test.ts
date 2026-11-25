// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';
import { invoicePageSynthetic } from '@/lib/studio/fixtures/invoice-page-synthetic';
const state = vi.hoisted(() => ({ db: {}, allowed: true, sessionError: null as NextResponse | null, legacy: vi.fn(), page: vi.fn() }));
vi.mock('@/lib/http/studio-session', () => ({ requireStudioSession: vi.fn(async () => state.sessionError ?? { supabase: state.db }) }));
vi.mock('@/lib/studio/rbac-guard', () => ({ getStudioAccess: vi.fn(async () => ({ role: 'admin', overrides: {}, grants: {} })) }));
vi.mock('@/lib/studio/rbac', () => ({ canAccessModule: vi.fn(() => state.allowed) }));
vi.mock('@/lib/studio/quote-queries', () => ({ listQuotes: vi.fn(), parseQuoteFiltersFromSearchParams: vi.fn() }));
vi.mock('@/lib/studio/invoice-queries', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/studio/invoice-queries')>(), listInvoices: state.legacy, listInvoicePage: state.page,
}));
import { GET } from './route';
beforeEach(() => {
  state.allowed = true; state.sessionError = null;
  state.legacy.mockReset().mockResolvedValue([]);
  state.page.mockReset().mockResolvedValue({ invoices: invoicePageSynthetic().slice(200), counts: { all: 201, pending: 200, overdue: 0, paid: 1 }, total: 1, page: 1, pageSize: 50, today: '2026-11-24' });
});
describe('F18: export de página y API histórica', () => {
  it('opt-in respeta parser, orden y página reales en vez del prefijo legado', async () => {
    const response = await GET(new Request('http://ficticio.invalid/api/studio/comercial/export?tipo=facturas&vista=pagina&tab=paid&page=5&sort=invoice_code&dir=asc&q=Primero&q=Segundo'));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('F-FICTICIO-000201');
    expect(state.page).toHaveBeenCalledWith(state.db, expect.objectContaining({ q: 'Primero', tab: 'paid', page: 5, sort: 'invoice_code', direction: 'asc' }));
    expect(state.legacy).not.toHaveBeenCalled();
    expect(response.headers.get('content-disposition')).toContain('pagina-1.csv');
    expect(response.headers.get('cache-control')).toContain('no-store');
  });
  it('sin opt-in conserva la API anterior, incluidos page/sort/dir ignorados', async () => {
    const response = await GET(new Request('http://ficticio.invalid/api/studio/comercial/export?tipo=facturas&tab=paid&page=5&sort=invoice_code&dir=asc'));
    expect(response.status).toBe(200); expect(await response.text()).not.toContain('F-FICTICIO-000201');
    expect(state.legacy).toHaveBeenCalledOnce(); expect(state.page).not.toHaveBeenCalled();
    expect(Object.keys(state.legacy.mock.calls[0][1]).sort()).toEqual(['clientMarkbox', 'q', 'tab']);
  });
  it('el modo nuevo no evita los gates de sesión ni de módulo', async () => {
    state.sessionError = NextResponse.json({ error: 'Sin sesión' }, { status: 401 });
    expect((await GET(new Request('http://ficticio.invalid/api/studio/comercial/export?tipo=facturas&vista=pagina'))).status).toBe(401);
    state.sessionError = null; state.allowed = false;
    expect((await GET(new Request('http://ficticio.invalid/api/studio/comercial/export?tipo=facturas&vista=pagina'))).status).toBe(403);
    expect(state.page).not.toHaveBeenCalled(); expect(state.legacy).not.toHaveBeenCalled();
  });
});
