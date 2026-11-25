import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { invoicePageSynthetic } from '@/lib/studio/fixtures/invoice-page-synthetic';
import { parseInvoiceListSearchParams } from '@/lib/studio/invoice-list-page';
const navigation = vi.hoisted(() => ({ params: new URLSearchParams(), router: { push: vi.fn() } }));
vi.mock('next/navigation', () => ({ useSearchParams: () => navigation.params, useRouter: () => navigation.router }));
vi.mock('./InvoiceDrawer', () => ({ InvoiceDrawer: () => null }));
vi.mock('@/app/studio/_components/ui/useRowHighlight', () => ({ useRowHighlight: () => () => '' }));
import { FacturacionClient } from './FacturacionClient';
const initial = 'client=FICTICIO&tab=pending&page=2&origen=prueba';
const query = (url: string) => new URL(url, 'http://ficticio.invalid').searchParams;
const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const write = (q: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value: q } });
const lastUrl = () => navigation.router.push.mock.calls.at(-1)?.[0] as string;
const exportParams = () => query(screen.getByRole('link', { name: 'Exportar página de facturas en CSV' }).getAttribute('href')!);
function mount() {
  vi.useFakeTimers();
  navigation.params = new URLSearchParams(initial);
  const props = () => {
    const filters = parseInvoiceListSearchParams(navigation.params);
    const paid = filters.tab === 'paid';
    return { invoices: paid ? invoicePageSynthetic().slice(200) : invoicePageSynthetic().slice(50, 100), filters,
      counts: { all: 201, pending: 200, overdue: 0, paid: 1 },
      pagination: { page: paid ? 1 : filters.page, pageSize: 50, total: paid ? 1 : 201 },
      kpis: { billedYtd: 20100, outstanding: 20000, overdue: 0 }, ivaOn: false };
  };
  const view = render(<FacturacionClient {...props()} />);
  return { confirm(url: string) {
    navigation.params = query(url);
    view.rerender(<FacturacionClient {...props()} />);
  } };
}
afterEach(() => {
  console.log(JSON.stringify({ case: expect.getState().currentTestName, pushes: navigation.router.push.mock.calls.map(([url]) => url) }));
  cleanup(); navigation.router.push.mockReset(); vi.useRealTimers();
});
const controls = {
  orden: () => fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar facturas por' }), { target: { value: 'total_amount' } }),
  sentido: () => fireEvent.click(screen.getByRole('button', { name: 'Cambiar orden descendente a ascendente' })),
  pestaña: () => fireEvent.click(screen.getByRole('button', { name: /Pagadas 1/ })),
  siguiente: () => fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' })),
};
describe('F18: última intención con router diferido y parámetros estables', () => {
  it.each(Object.keys(controls) as (keyof typeof controls)[])('%s no se pierde ni duplica al vencer350 sin confirmar navegación', control => {
    const view = mount(); const confirmed = navigation.params;
    write('LUNA'); advance(100); controls[control](); advance(250);
    expect(navigation.params).toBe(confirmed);
    const result = query(lastUrl());
    expect(result.get('q')).toBe('LUNA'); expect(result.get('client')).toBe('FICTICIO'); expect(result.get('origen')).toBe('prueba');
    expect(result.has('page')).toBe(false);
    if (control === 'orden') expect(result.get('sort')).toBe('total_amount');
    if (control === 'sentido') expect(result.get('dir')).toBe('asc');
    if (control === 'pestaña') expect(result.get('tab')).toBe('paid');
    expect(navigation.router.push).toHaveBeenCalledTimes(1);
    expect(exportParams().get('tab')).toBe('pending'); expect(exportParams().get('page')).toBe('2');
    expect(exportParams().has('q')).toBe(false);
    const requested = lastUrl();
    view.confirm(requested); advance(350);
    expect(navigation.router.push).toHaveBeenCalledTimes(1);
    const csv = exportParams(); csv.delete('tipo'); csv.delete('vista');
    expect(Object.fromEntries(csv)).toEqual(Object.fromEntries(query(requested)));
  });
  it('compone controles consecutivos y reconoce confirmación intermedia sin perder la última intención', () => {
    const view = mount(); write('LUNA'); advance(100); controls.orden();
    const first = lastUrl(); controls.sentido(); controls.pestaña(); const latest = lastUrl();
    expect(Object.fromEntries(query(latest))).toEqual({ client: 'FICTICIO', tab: 'paid', origen: 'prueba', q: 'LUNA', sort: 'total_amount', dir: 'asc' });
    view.confirm(first); advance(350);
    expect(navigation.router.push).toHaveBeenCalledTimes(3);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'LUNA');
    expect(exportParams().get('sort')).toBe('total_amount'); expect(exportParams().get('tab')).toBe('pending');
    view.confirm(latest);
    expect(exportParams().get('tab')).toBe('paid'); expect(exportParams().get('dir')).toBe('asc');
    advance(350); expect(navigation.router.push).toHaveBeenCalledTimes(3);
  });
  it.each(['antes', 'después'] as const)('conserva escritura posterior si confirma el primer pedido %s del nuevo debounce', momento => {
    const view = mount(); write('LUNA'); advance(100); controls.orden(); const first = lastUrl();
    write('SOL'); advance(100);
    if (momento === 'antes') view.confirm(first);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'SOL');
    advance(250); const latest = lastUrl();
    expect(query(latest).get('q')).toBe('SOL'); expect(query(latest).get('sort')).toBe('total_amount');
    expect(query(latest).get('client')).toBe('FICTICIO'); expect(query(latest).get('origen')).toBe('prueba');
    expect(query(latest).has('page')).toBe(false); expect(navigation.router.push).toHaveBeenCalledTimes(2);
    if (momento === 'después') view.confirm(first);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'SOL');
    view.confirm(latest); expect(exportParams().get('q')).toBe('SOL');
    write('NUEVA'); advance(350);
    expect(query(lastUrl()).get('q')).toBe('NUEVA'); expect(query(lastUrl()).get('sort')).toBe('total_amount');
    expect(navigation.router.push).toHaveBeenCalledTimes(3);
  });
  it('Volver y Adelante restauran el historial confirmado sin reenviar debounce ni cambiar CSV por un borrador', () => {
    const view = mount(); write('LUNA'); controls.pestaña(); const latest = lastUrl(); view.confirm(latest);
    view.confirm('/studio/facturacion?' + initial); advance(350);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', ''); expect(exportParams().get('page')).toBe('2');
    expect(navigation.router.push).toHaveBeenCalledTimes(1);
    view.confirm(latest); write('BORRADOR'); advance(100);
    expect(exportParams().get('q')).toBe('LUNA'); expect(exportParams().get('tab')).toBe('paid');
    advance(250); expect(query(lastUrl()).get('q')).toBe('BORRADOR'); expect(query(lastUrl()).get('tab')).toBe('paid');
    expect(navigation.router.push).toHaveBeenCalledTimes(2);
  });
  it('limpiar cancela la búsqueda pendiente y no resucita cliente ni pestaña', () => {
    mount(); write('LUNA'); advance(100); fireEvent.click(screen.getByRole('button', { name: 'Limpiar' })); advance(350);
    const result = query(lastUrl());
    expect(result.has('q')).toBe(false); expect(result.has('client')).toBe(false); expect(result.has('tab')).toBe(false);
    expect(result.get('origen')).toBe('prueba'); expect(navigation.router.push).toHaveBeenCalledTimes(1);
  });
  it('controles de dirección repetidos antes de confirmar conservan la última intención y el contexto', () => {
    mount(); write('LUNA'); controls.sentido(); controls.sentido(); advance(350);
    expect(query(lastUrl()).get('dir')).toBe('desc'); expect(query(lastUrl()).get('q')).toBe('LUNA');
    expect(navigation.router.push).toHaveBeenCalledTimes(2);
  });
});
