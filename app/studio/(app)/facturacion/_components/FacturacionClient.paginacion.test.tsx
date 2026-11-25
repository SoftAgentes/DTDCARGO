import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { invoicePageSynthetic } from '@/lib/studio/fixtures/invoice-page-synthetic';
import { parseInvoiceListState } from '@/lib/studio/invoice-list-page';
const navigation = vi.hoisted(() => ({ query: '', push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: navigation.push }), useSearchParams: () => new URLSearchParams(navigation.query) }));
vi.mock('./InvoiceDrawer', () => ({ InvoiceDrawer: () => null }));
vi.mock('@/app/studio/_components/ui/useRowHighlight', () => ({ useRowHighlight: () => () => '' }));
import { FacturacionClient } from './FacturacionClient';
afterEach(() => { cleanup(); navigation.push.mockReset(); navigation.query = ''; vi.useRealTimers(); });
describe('F18: controles de página real', () => {
  it('muestra conteo completo, una página y navegación restaurable con cliente/sort', () => {
    navigation.query = 'q=Cliente&client=DTD-FICTICIO&sort=invoice_code&dir=asc&page=2&origen=prueba';
    render(<FacturacionClient invoices={invoicePageSynthetic().slice(50, 100)} filters={parseInvoiceListState(Object.fromEntries(new URLSearchParams(navigation.query)))}
      counts={{ all: 201, pending: 200, overdue: 0, paid: 1 }} pagination={{ page: 2, pageSize: 50, total: 201 }}
      kpis={{ billedYtd: 20100, outstanding: 20000, overdue: 0 }} ivaOn={false} />);
    expect(screen.getAllByRole('row')).toHaveLength(51);
    expect(screen.getByRole('status').textContent).toContain('201 facturas');
    expect(screen.getByRole('button', { name: /Pagadas 1/ })).toBeTruthy();
    const csvUrl = screen.getByRole('link', { name: 'Exportar página de facturas en CSV' }).getAttribute('href');
    expect(csvUrl).toContain('vista=pagina'); expect(csvUrl).toContain('page=2'); expect(csvUrl).toContain('sort=invoice_code');
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(navigation.push).toHaveBeenLastCalledWith(expect.stringContaining('page=3'));
    expect(navigation.push).toHaveBeenLastCalledWith(expect.stringContaining('client=DTD-FICTICIO'));
    fireEvent.click(screen.getByRole('button', { name: /Pagadas 1/ }));
    const tabUrl = navigation.push.mock.calls.at(-1)?.[0];
    expect(tabUrl).toContain('tab=paid'); expect(tabUrl).not.toContain('page='); expect(tabUrl).toContain('sort=invoice_code'); expect(tabUrl).toContain('origen=prueba');
    expect(screen.getByRole('columnheader', { name: 'Factura' }).getAttribute('aria-sort')).toBe('ascending');
  });
  it('volver con otro query restaura búsqueda/tab y límites de la última página', () => {
    const rows = invoicePageSynthetic().slice(200);
    navigation.query = 'q=Cliente&page=2';
    const initial = <FacturacionClient invoices={invoicePageSynthetic().slice(50, 100)} filters={parseInvoiceListState({ q: 'Cliente', page: '2' })}
      counts={{ all: 201, pending: 200, overdue: 0, paid: 1 }} pagination={{ page: 2, pageSize: 50, total: 201 }}
      kpis={{ billedYtd: 20100, outstanding: 20000, overdue: 0 }} ivaOn={false} />;
    const view = render(initial);
    navigation.query = 'q=F-FICTICIO&tab=paid&page=5';
    const filters = parseInvoiceListState({ q: 'F-FICTICIO', tab: 'paid', page: '5' });
    view.rerender(<FacturacionClient invoices={rows} filters={filters} counts={{ all: 201, pending: 200, overdue: 0, paid: 1 }}
      pagination={{ page: 1, pageSize: 50, total: 1 }} kpis={{ billedYtd: 20100, outstanding: 20000, overdue: 0 }} ivaOn={false} />);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'F-FICTICIO');
    expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Pagadas 1/ }).getAttribute('aria-pressed')).toBe('true');
    navigation.query = 'q=Cliente&page=2';
    view.rerender(initial);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'Cliente');
    expect(screen.getByRole('button', { name: 'Página siguiente' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: /Todas 201/ }).getAttribute('aria-pressed')).toBe('true');
  });
  it('escribir y pulsar Siguiente antes de 350 ms siempre abre el filtro nuevo en página 1', () => {
    vi.useFakeTimers();
    navigation.query = 'q=Anterior&page=1';
    render(<FacturacionClient invoices={invoicePageSynthetic().slice(0, 50)} filters={parseInvoiceListState({ q: 'Anterior' })}
      counts={{ all: 201, pending: 200, overdue: 0, paid: 1 }} pagination={{ page: 1, pageSize: 50, total: 201 }}
      kpis={{ billedYtd: 20100, outstanding: 20000, overdue: 0 }} ivaOn={false} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Nuevo' } });
    expect(navigation.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(navigation.push).toHaveBeenCalledOnce();
    act(() => vi.advanceTimersByTime(350));
    for (const [url] of navigation.push.mock.calls) {
      const params = new URL(url, 'http://ficticio.invalid').searchParams;
      expect(params.get('q')).toBe('Nuevo'); expect(params.get('page')).toBeNull();
    }
  });
});
