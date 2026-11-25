import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {Component, type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {ClientSearchHit} from '@/lib/studio/client-search-action';
import type {ReasignarResultado} from '@/lib/studio/reasignar-embarque';
import {ReassignClientPanel} from '../_components/ReassignClientPanel';

const calls = vi.hoisted(() => ({preview: vi.fn(), reassign: vi.fn(), search: vi.fn(), refresh: vi.fn(), success: vi.fn(), limite: vi.fn()}));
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
  let reject!: (e: Error) => void;
  const promise = new Promise<Respuesta>((r, j) => {resolve = r; reject = j;});
  return {promise, resolve, reject};
}
class Limite extends Component<{children: ReactNode}, {fallo: boolean}> {
  state = {fallo: false};
  static getDerivedStateFromError() {return {fallo: true};}
  componentDidCatch(error: Error) {calls.limite(error.message);}
  render() {return this.state.fallo ? <p role="alert">Fallo del límite React</p> : this.props.children;}
}
function montar() {
  render(<Limite><ReassignClientPanel shipmentId="embarque-ficticio" shipmentCode="ENV-FICTICIO" currentMarkbox="DTD-0000" sinCliente/></Limite>);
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
async function rechazar(p: ReturnType<typeof diferida>, mensaje = 'Transporte ficticio: detalle privado no mostrable') {await act(async () => p.reject(new Error(mensaje)));}
async function estable() {await waitFor(() => expect(screen.queryByText('Revisando qué se mueve…')).toBeNull());}
function motivo(value = 'Motivo ficticio B') {fireEvent.change(screen.getByLabelText('Motivo'), {target: {value}});}
function final(id: string) {return screen.getByRole('button', {name: `Pasar a MARCA-${id}`});}
function aviso(id: string) {expect(screen.getByText(`Se pasa de DTD-0000 a MARCA-${id}`)).toBeInTheDocument();}

let exitosEsperados = 0;
beforeEach(() => {
  exitosEsperados = 0;
  vi.resetAllMocks();
  calls.search.mockResolvedValue({hits: clientes});
  calls.reassign.mockResolvedValue({ok: false, error: 'Doble: no se escribe'});
});
afterEach(() => {cleanup(); expect(calls.refresh).toHaveBeenCalledTimes(exitosEsperados); expect(calls.success).toHaveBeenCalledTimes(exitosEsperados); expect(calls.limite).not.toHaveBeenCalled();});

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

  it.each(['error', 'transporte', 'bloqueo', 'éxito'] as const)('la confirmación anterior (%s) no sustituye la sesión reabierta', async tipo => {
    exitosEsperados = tipo === 'éxito' ? 1 : 0;
    calls.preview.mockImplementation(async (_s: string, id: string) => ({ok: true, resultado: resultado(id)})); const confirmacion = diferida(); calls.reassign.mockReturnValueOnce(confirmacion.promise);
    montar(); await elegir('A'); await estable(); motivo('Motivo ficticio A'); fireEvent.click(final('A')); await screen.findByRole('button', {name: 'Pasando…'});
    fireEvent.click(screen.getByRole('button', {name: 'Cancelar'})); abrir(); await elegir('B'); await screen.findByLabelText('Motivo'); motivo();
    // React puede entrelazar transiciones: la confirmación anterior sigue pendiente.
    expect(final('B')).toBeDisabled();
    if (tipo === 'transporte') await rechazar(confirmacion); else await resolver(confirmacion, tipo === 'error' ? {ok: false, error: 'Error de confirmación antigua'} : {ok: true, resultado: resultado('A', tipo === 'bloqueo' ? 'blocked' : 'reassigned')}); await estable();
    if (tipo === 'éxito') {
      expect(screen.getByRole('combobox')).toHaveValue('MARCA-B · Fixture B'); expect(screen.getByRole('button', {name: 'Pasar'})).toBeDisabled(); expect(screen.queryByText('Se pasa de DTD-0000 a MARCA-B')).toBeNull();
      expect(calls.success).toHaveBeenCalledExactlyOnceWith('Embarque ENV-FICTICIO pasado a MARCA-A');
      await act(async () => fireEvent.click(screen.getByRole('button', {name: 'Revisar el cliente'}))); await estable();
      expect(screen.getByLabelText('Motivo')).toHaveValue('Motivo ficticio B'); expect(calls.preview).toHaveBeenCalledTimes(3);
      expect(calls.reassign).toHaveBeenCalledExactlyOnceWith('embarque-ficticio', 'A', 'Motivo ficticio A');
      fireEvent.click(final('B')); await screen.findByText('Doble: no se escribe'); expect(calls.reassign).toHaveBeenCalledTimes(2); expect(calls.reassign).toHaveBeenNthCalledWith(2, 'embarque-ficticio', 'B', 'Motivo ficticio B');
    }
    aviso('B'); expect(final('B')).toBeEnabled(); expect(screen.queryByText('Error de confirmación antigua')).toBeNull(); expect(screen.queryByText(/detalle privado/)).toBeNull(); expect(calls.reassign).toHaveBeenNthCalledWith(1, 'embarque-ficticio', 'A', 'Motivo ficticio A'); if (tipo !== 'éxito') expect(calls.reassign).toHaveBeenCalledTimes(1);
  });

  it.each(['B/A', 'A/B'] as const)('rechazo de transporte obsoleto (%s) no alcanza el límite React ni sustituye B', async orden => {
    const a = diferida(); const b = diferida(); calls.preview.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise);
    montar(); await elegir('A'); await elegir('B'); if (orden === 'B/A') {await resolver(b, {ok: true, resultado: resultado('B')}); await rechazar(a);} else {await rechazar(a); await resolver(b, {ok: true, resultado: resultado('B')});} await estable();
    aviso('B'); motivo(); expect(final('B')).toBeEnabled(); expect(screen.queryByRole('alert')).toBeNull(); expect(screen.queryByText(/detalle privado/)).toBeNull(); expect(calls.reassign).not.toHaveBeenCalled();
  });

  it('rechazo vigente es recuperable sin exponer el transporte ni activar escritura', async () => {
    const a = diferida(); calls.preview.mockReturnValueOnce(a.promise).mockResolvedValueOnce({ok: true, resultado: resultado('A')});
    montar(); await elegir('A'); await rechazar(a); await estable();
    expect(screen.getByText('No pudimos revisar el cliente. Inténtalo de nuevo.')).toBeInTheDocument(); expect(screen.getByRole('button', {name: 'Pasar'})).toBeDisabled(); expect(screen.getByRole('combobox')).toHaveValue('MARCA-A · Fixture A'); expect(screen.queryByText(/detalle privado/)).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole('button', {name: 'Revisar el cliente'}))); await estable(); aviso('A'); expect(final('A')).toBeDisabled(); motivo('Motivo ficticio A'); expect(final('A')).toBeEnabled(); expect(calls.preview).toHaveBeenNthCalledWith(2, 'embarque-ficticio', 'A'); expect(calls.reassign).not.toHaveBeenCalled();
  });

  it('éxito A invalida también la preview B que estaba en vuelo, sin repetir la escritura', async () => {
    exitosEsperados = 1; const escritura = diferida(); const bAntigua = diferida();
    calls.preview.mockResolvedValueOnce({ok: true, resultado: resultado('A')}).mockReturnValueOnce(bAntigua.promise).mockResolvedValueOnce({ok: true, resultado: {...resultado('B'), oldMarkbox: 'MARCA-A'}}); calls.reassign.mockReturnValueOnce(escritura.promise);
    montar(); await elegir('A'); await estable(); motivo('Motivo ficticio A'); fireEvent.click(final('A')); await screen.findByRole('button', {name: 'Pasando…'});
    fireEvent.click(screen.getByRole('button', {name: 'Cancelar'})); abrir(); await elegir('B'); await resolver(escritura, {ok: true, resultado: resultado('A', 'reassigned')}); await resolver(bAntigua, {ok: true, resultado: resultado('B')}); await estable();
    expect(screen.getByRole('combobox')).toHaveValue('MARCA-B · Fixture B'); expect(screen.queryByText('Se pasa de DTD-0000 a MARCA-B')).toBeNull(); expect(screen.getByRole('button', {name: 'Pasar'})).toBeDisabled();
    await act(async () => fireEvent.click(screen.getByRole('button', {name: 'Revisar el cliente'}))); await estable(); expect(screen.getByText('Se pasa de MARCA-A a MARCA-B')).toBeInTheDocument(); expect(final('B')).toBeDisabled(); expect(calls.reassign).toHaveBeenCalledExactlyOnceWith('embarque-ficticio', 'A', 'Motivo ficticio A'); expect(calls.preview).toHaveBeenCalledTimes(3);
  });

  it('confirmación vigente conserva éxito, cierre y refresh únicos', async () => {
    exitosEsperados = 1; const escritura = diferida(); calls.preview.mockResolvedValue({ok: true, resultado: resultado('A')}); calls.reassign.mockReturnValueOnce(escritura.promise);
    montar(); await elegir('A'); await estable(); motivo('Motivo ficticio A'); fireEvent.click(final('A')); const pendiente = await screen.findByRole('button', {name: 'Pasando…'}); expect(pendiente).toBeDisabled(); fireEvent.click(pendiente);
    await resolver(escritura, {ok: true, resultado: resultado('A', 'reassigned')}); await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull()); expect(calls.reassign).toHaveBeenCalledExactlyOnceWith('embarque-ficticio', 'A', 'Motivo ficticio A'); expect(calls.success).toHaveBeenCalledExactlyOnceWith('Embarque ENV-FICTICIO pasado a MARCA-A');
  });

  it.each(['dominio', 'transporte'] as const)('error de confirmación vigente (%s) conserva borrador y no refresca', async tipo => {
    const escritura = diferida(); calls.preview.mockResolvedValue({ok: true, resultado: resultado('A')}); calls.reassign.mockReturnValueOnce(escritura.promise);
    montar(); await elegir('A'); await estable(); motivo('Motivo ficticio A'); fireEvent.click(final('A')); await screen.findByRole('button', {name: 'Pasando…'});
    if (tipo === 'dominio') await resolver(escritura, {ok: false, error: 'Error de confirmación vigente'}); else await rechazar(escritura, 'Error de confirmación vigente');
    await screen.findByText('Error de confirmación vigente'); aviso('A'); expect(screen.getByLabelText('Motivo')).toHaveValue('Motivo ficticio A'); expect(final('A')).toBeEnabled(); expect(calls.reassign).toHaveBeenCalledTimes(1);
  });
});
