import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {ClientSearchHit} from '@/lib/studio/client-search-action';
import type {ReasignarResultado} from '@/lib/studio/reasignar-embarque';
import {ReassignClientPanel} from '../_components/ReassignClientPanel';

const calls = vi.hoisted(() => ({preview: vi.fn(), reassign: vi.fn(), search: vi.fn(), refresh: vi.fn(), success: vi.fn()}));
vi.mock('../actions', () => ({previewReassignShipmentClient: calls.preview, reassignShipmentClient: calls.reassign}));
vi.mock('@/lib/studio/client-search-action', () => ({searchClientsAction: calls.search}));
vi.mock('next/navigation', () => ({useRouter: () => ({refresh: calls.refresh})}));
vi.mock('@/app/studio/_components/ui/ToastProvider', () => ({useToast: () => ({success: calls.success})}));

// Panel, selector, avisos y botón son reales. Solo se doblan sus fronteras de I/O.
const clientes: ClientSearchHit[] = ['A', 'B'].map(id => ({id, markbox: `MARCA-${id}`, name: `Fixture ${id}`, rif: null, person_id: null}));
function resultado(id: string, outcome: ReasignarResultado['outcome'] = 'preview'): ReasignarResultado {
  return {outcome, shipmentCode: 'ENV-FICTICIO', oldMarkbox: 'DTD-0000', newMarkbox: `MARCA-${id}`, blockers: outcome === 'blocked' ? {reclamo: 1} : {}, warnings: {}, moved: {}, portal: {documentos: {}, eventos: 0, eventosConNota: 0}};
}
type Respuesta = {ok: true; resultado: ReasignarResultado} | {ok: false; error: string; noDisponible?: boolean};
function diferida() {
  let resolve!: (r: Respuesta) => void;
  const promise = new Promise<Respuesta>(r => {resolve = r;});
  return {promise, resolve};
}
function montar() {
  render(<ReassignClientPanel shipmentId="embarque-ficticio" shipmentCode="ENV-FICTICIO" currentMarkbox="DTD-0000" sinCliente/>);
  abrir();
}
function abrir() {fireEvent.click(screen.getByRole('button', {name: 'Asignar cliente'}));}
async function elegir(id: string, teclado = false) {
  const input = screen.getByRole('combobox', {name: 'Cliente nuevo'});
  fireEvent.change(input, {target: {value: 'MARCA'}});
  const option = await screen.findByRole('option', {name: new RegExp(`MARCA-${id}`)});
  await act(async () => {
    if (teclado) fireEvent.keyDown(input, {key: 'Enter'});
    else fireEvent.mouseDown(option);
  });
  expect(input).toHaveValue(`MARCA-${id} · Fixture ${id}`);
}
async function resolver(p: ReturnType<typeof diferida>, res: Respuesta) {await act(async () => p.resolve(res));}
async function estable() {await waitFor(() => expect(screen.queryByText('Revisando qué se mueve…')).toBeNull());}
function motivo(value = 'Motivo ficticio B') {fireEvent.change(screen.getByLabelText('Motivo'), {target: {value}});}
function final(id: string) {return screen.getByRole('button', {name: `Pasar a MARCA-${id}`});}
function aviso(id: string) {expect(screen.getByText(`Se pasa de DTD-0000 a MARCA-${id}`)).toBeInTheDocument();}

beforeEach(() => {
  vi.resetAllMocks();
  calls.search.mockResolvedValue({hits: clientes});
  calls.reassign.mockResolvedValue({ok: false, error: 'Doble: no se escribe'});
});
afterEach(() => {cleanup(); expect(calls.refresh).not.toHaveBeenCalled(); expect(calls.success).not.toHaveBeenCalled();});

describe('Tracking · selección y vista previa vigentes', () => {
  it.each([['A', 'B'], ['B', 'A']] as const)('resolución %s/%s mantiene nombre, aviso e id B', async (primero, segundo) => {
    const pendientes = {A: diferida(), B: diferida()};
    calls.preview.mockImplementation((_shipment: string, id: 'A' | 'B') => pendientes[id].promise);
    montar(); await elegir('A', true); await elegir('B');
    await resolver(pendientes[primero], {ok: true, resultado: resultado(primero)});
    await resolver(pendientes[segundo], {ok: true, resultado: resultado(segundo)}); await estable();
    const button = screen.getByRole('button', {name: /^Pasar a MARCA-/});
    const nombreConfirmado = button.textContent;
    expect(button).toBeDisabled(); expect(button).toHaveAccessibleDescription('Escribe un motivo de 4 a 1000 caracteres para continuar.');
    motivo(); expect(button).toBeEnabled(); fireEvent.click(button);
    await screen.findByText('Doble: no se escribe'); expect(calls.reassign).toHaveBeenCalledExactlyOnceWith('embarque-ficticio', 'B', 'Motivo ficticio B');
    // Se coteja después de la llamada para acreditar tanto el texto como el id
    // que recibió el doble incluso cuando el baseline ofrece el destino antiguo.
    expect(nombreConfirmado).toBe('Pasar a MARCA-B'); aviso('B'); expect(screen.queryByText('Se pasa de DTD-0000 a MARCA-A')).toBeNull();
  });

  it.each(['error', 'bloqueo'] as const)('descarta %s obsoleto de A después de la vista B', async tipo => {
    const a = diferida(); const b = diferida(); calls.preview.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise);
    montar(); await elegir('A'); await elegir('B'); await resolver(b, {ok: true, resultado: resultado('B')});
    await resolver(a, tipo === 'error' ? {ok: false, error: 'Error antiguo A', noDisponible: true} : {ok: true, resultado: resultado('A', 'blocked')}); await estable();
    aviso('B'); expect(screen.queryByText('Error antiguo A')).toBeNull(); expect(screen.queryByText('No se puede pasar todavía')).toBeNull(); expect(screen.getByRole('combobox')).toBeEnabled();
    motivo(); expect(final('B')).toBeEnabled(); expect(calls.reassign).not.toHaveBeenCalled();
  });

  it('una vista antigua exitosa no borra el error y candado actuales de B', async () => {
    const a = diferida(); const b = diferida(); calls.preview.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise);
    montar(); await elegir('A'); await elegir('B'); await resolver(b, {ok: false, error: 'Acción ficticia no disponible B', noDisponible: true}); await resolver(a, {ok: true, resultado: resultado('A')}); await estable();
    const button = screen.getByRole('button', {name: 'Pasar'}); expect(button).toBeDisabled(); expect(button).toHaveAccessibleDescription('Acción ficticia no disponible B'); expect(screen.getByRole('combobox')).toBeDisabled(); expect(screen.queryByLabelText('Motivo')).toBeNull();
  });

  it.each(['vista', 'error'] as const)('edición manual invalida %s pendiente y exige volver a elegir', async tipo => {
    const a = diferida(); calls.preview.mockReturnValueOnce(a.promise);
    montar(); await elegir('A'); fireEvent.change(screen.getByRole('combobox'), {target: {value: 'Texto libre ficticio'}});
    await resolver(a, tipo === 'vista' ? {ok: true, resultado: resultado('A')} : {ok: false, error: 'Error antiguo A', noDisponible: true}); await estable();
    expect(screen.getByRole('combobox')).toHaveValue('Texto libre ficticio'); expect(screen.getByRole('combobox')).toBeEnabled(); expect(screen.queryByLabelText('Motivo')).toBeNull(); expect(screen.queryByText('Error antiguo A')).toBeNull();
    const button = screen.getByRole('button', {name: 'Pasar'}); expect(button).toBeDisabled(); expect(button).toHaveAccessibleDescription('Elige el cliente de la lista antes de continuar.'); expect(calls.reassign).not.toHaveBeenCalled();
  });

  it.each(['vista', 'error'] as const)('cerrar/reabrir invalida %s de la sesión anterior, incluso para el mismo id', async tipo => {
    const vieja = diferida(); const actual = diferida(); calls.preview.mockReturnValueOnce(vieja.promise).mockReturnValueOnce(actual.promise);
    montar(); await elegir('A'); fireEvent.click(screen.getByRole('button', {name: 'Cancelar'})); expect(screen.queryByRole('dialog')).toBeNull(); abrir(); await elegir('A');
    await resolver(actual, {ok: true, resultado: resultado('A')}); await resolver(vieja, tipo === 'vista' ? {ok: true, resultado: resultado('OBSOLETA')} : {ok: false, error: 'Error antiguo A', noDisponible: true}); await estable();
    aviso('A'); expect(screen.queryByText('Error antiguo A')).toBeNull(); expect(screen.getByRole('combobox')).toBeEnabled(); expect(screen.getByLabelText('Motivo')).toHaveValue(''); expect(final('A')).toBeDisabled();
  });

  it('cambiar destino o editar manualmente no reutiliza el motivo anterior', async () => {
    calls.preview.mockImplementation(async (_s: string, id: string) => ({ok: true, resultado: resultado(id)}));
    montar(); await elegir('A'); await estable(); motivo('Motivo ficticio A'); expect(final('A')).toBeEnabled();
    await elegir('B'); await estable(); aviso('B'); expect(screen.getByLabelText('Motivo')).toHaveValue(''); expect(final('B')).toBeDisabled();
    motivo(); fireEvent.change(screen.getByRole('combobox'), {target: {value: 'Manual'}}); await elegir('B'); await estable(); expect(screen.getByLabelText('Motivo')).toHaveValue(''); expect(final('B')).toBeDisabled(); expect(calls.reassign).not.toHaveBeenCalled();
  });

  it.each(['error', 'bloqueo', 'éxito'] as const)('la confirmación anterior (%s) no sustituye la sesión reabierta', async tipo => {
    calls.preview.mockImplementation(async (_s: string, id: string) => ({ok: true, resultado: resultado(id)})); const confirmacion = diferida(); calls.reassign.mockReturnValueOnce(confirmacion.promise);
    montar(); await elegir('A'); await estable(); motivo('Motivo ficticio A'); fireEvent.click(final('A')); await screen.findByRole('button', {name: 'Pasando…'});
    fireEvent.click(screen.getByRole('button', {name: 'Cancelar'})); abrir(); await elegir('B'); await screen.findByLabelText('Motivo'); motivo();
    // React puede entrelazar transiciones: la confirmación anterior sigue pendiente.
    expect(final('B')).toBeDisabled();
    await resolver(confirmacion, tipo === 'error' ? {ok: false, error: 'Error de confirmación antigua'} : {ok: true, resultado: resultado('A', tipo === 'bloqueo' ? 'blocked' : 'reassigned')}); await estable(); aviso('B'); expect(final('B')).toBeEnabled(); expect(screen.queryByText('Error de confirmación antigua')).toBeNull(); expect(calls.reassign).toHaveBeenCalledExactlyOnceWith('embarque-ficticio', 'A', 'Motivo ficticio A');
  });
});
