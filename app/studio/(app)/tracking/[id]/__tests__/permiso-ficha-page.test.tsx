import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { supabaseDouble } from '@/lib/studio/__tests__/user-tenants-double';
import { registroFicha } from '@/scripts/fixtures/tracking-edicion-registro';
import { ShipmentDataPanel } from '../_components/ShipmentDataPanel';
import { ShipmentPlanPanel } from '../_components/ShipmentPlanPanel';
import { CargaDelEmbarque } from '../_components/CargaDelEmbarque';
import Page from '../page';

// Página, guard, matriz, lectores de overrides/concesiones y paneles reales.
// Solo fronteras externas y acciones de escritura son ficticias.
const h = vi.hoisted(() => ({ db: null as unknown, contenedor: true }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }), notFound: () => { throw new Error('404'); }, redirect: vi.fn() }));
vi.mock('@/lib/db/server', () => ({ createClient: async () => h.db }));
vi.mock('@/lib/db/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getUser: async () => null, getUserTenantId: async () => null }));
vi.mock('@/lib/studio/shipment-queries', () => ({ getShipmentById: async () => registroFicha, getShipmentEvents: async () => [] }));
vi.mock('@/lib/studio/privacidad-cn', () => ({ readCanSeeClientNames: async () => true, segunVisibilidad: (s: unknown) => s }));
vi.mock('@/lib/studio/medidas-embarque-queries', () => ({ leerCargaDelEmbarque: async () => ({ enContenedor: h.contenedor, cajas: 2, cbm: 1, pesoKg: 2 }), leerGrupoDelEmbarque: async () => 'Grupo ficticio' }));
vi.mock('@/lib/studio/shipment-document-queries', () => ({ listShipmentDocuments: async () => [], signDocumentUrls: async () => ({}) }));
vi.mock('@/lib/studio/documents/queries', () => ({ listDocumentsByEntity: async () => [] }));
vi.mock('@/lib/studio/comments/comments-queries', () => ({ listComments: async () => [], loadTenantUsers: async () => [] }));
vi.mock('../actions', () => ({ updateShipment: vi.fn(), updateShipmentPlan: vi.fn(), updateShipmentGroupReference: vi.fn() }));
vi.mock('../datos-reservados-actions', () => ({ updateShipmentSinUbicacion: vi.fn() }));
vi.mock('../datos-lectura-actions', () => ({ leerDatosEnvio: vi.fn() }));

// Selecciona los consumidores de la composición DEVUELTA por page.tsx;
// nunca reconstruye sus props ni calcula canEdit en el test.
function consumidores(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap(child => {
    if (!isValidElement(child)) return [];
    if ([ShipmentDataPanel, ShipmentPlanPanel, CargaDelEmbarque].includes(child.type as typeof ShipmentDataPanel)) return [child];
    return consumidores((child.props as { children?: ReactNode }).children);
  });
}

async function montar(role: string, { restringido = false, concesion = null as string | null, inactivo = false, contenedor = true } = {}) {
  h.contenedor = contenedor;
  const db = supabaseDouble({ userId: 'usuario-ficticio', memberships: [{ user_id: 'usuario-ficticio', tenant_id: 'tenant-ficticio', role, disabled_at: inactivo ? '2026-01-01' : null, warehouse_scope: 'all' }], tables: {
    studio_role_module_overrides: restringido ? [{ role, module_id: 'tracking', can_view: true, can_edit: false }] : [],
    studio_user_module_grants: concesion ? [{ user_id: 'usuario-ficticio', module_id: 'tracking', can_view: true, can_edit: true, expires_at: concesion }] : [],
  } });
  // El doble común no ofrece returns<T> (solo modifica el tipo en PostgREST).
  const client = db.client as { from: (table: string) => object };
  h.db = { ...client, from: (table: string) => {
    const query = client.from(table);
    return Object.assign(query, { returns: () => query });
  } };
  const nodes = consumidores(await Page({ params: Promise.resolve({ id: registroFicha.id }) }));
  expect(nodes).toHaveLength(3);
  const carga = nodes.find(n => n.type === CargaDelEmbarque)!;
  render(<>{nodes.map((node, key) => cloneElement(node, { key }))}</>);
  return { db, carga };
}
afterEach(cleanup);

describe('SDD-0688 · consumidor de permiso efectivo', () => {
  it.each([
    { nombre: 'rol habilitado', role: 'operations', esperado: true },
    { nombre: 'restricción del rol', role: 'operations', restringido: true, esperado: false },
    { nombre: 'concesión individual vigente', role: 'marketing', concesion: '2999-01-01', esperado: true },
    { nombre: 'concesión vencida', role: 'marketing', concesion: '2000-01-01', esperado: false },
    { nombre: 'soporte con concesión', role: 'support', concesion: '2999-01-01', esperado: false },
    { nombre: 'pertenencia inactiva con concesión', role: 'marketing', inactivo: true, concesion: '2999-01-01', esperado: false },
    { nombre: 'concesión supera restricción', role: 'operations', restringido: true, concesion: '2999-01-01', esperado: true },
  ])('$nombre', async ({ role, esperado, ...opciones }) => {
    const { carga, db } = await montar(role, opciones);
    expect((carga.props as { puedeEditarGrupo: boolean }).puedeEditarGrupo).toBe(esperado);
    for (const name of ['Editar datos', 'Editar plan']) {
      expect(!!screen.queryByRole('button', { name })).toBe(esperado);
    }
    expect(!!screen.queryByRole('button', { name: 'Cambiar' })).toBe(esperado);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(db.writes).toEqual([]);
  });

  it.each([
    { role: 'operations', contenedor: true, boton: true, ayuda: true },
    { role: 'commercial', contenedor: true, boton: false, ayuda: false },
    { role: 'operations', contenedor: false, boton: true, ayuda: false },
  ])('medidas: $role contenedor=$contenedor', async ({ role, contenedor, boton, ayuda }) => {
    await montar(role, { contenedor });
    expect(!!screen.queryByRole('button', { name: 'Corregir medidas' })).toBe(boton);
    expect(screen.queryByText(/se cambian con/)).toBeNull(); // ayuda solo en editor
    fireEvent.click(screen.getByRole('button', { name: 'Editar datos' }));
    expect(!!screen.queryByText(/se cambian con/)).toBe(ayuda);
    if (contenedor) {
      expect(document.querySelector('input[name="weight_kg"]')).toBeNull();
      expect(document.querySelector('input[name="volume_m3"]')).toBeNull();
    }
  });
});
