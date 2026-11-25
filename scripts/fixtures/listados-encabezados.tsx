import type { ClientListRow } from '@/app/studio/(app)/clientes/_components/ClientsClient';
import type { ShipmentListRow } from '@/lib/studio/shipment-queries';
import fixtureClient from './clientes-datos.json';
import { ClientsClient } from '@/app/studio/(app)/clientes/_components/ClientsClient';
import { EmbarquesClient } from '@/app/studio/(app)/embarques/_components/EmbarquesClient';
// El JSON compartido sirve a fichas; el listado recibe su contrato sin notas.
const client = {
  id: fixtureClient.id,
  tenant_id: fixtureClient.tenant_id,
  markbox: fixtureClient.markbox,
  name: fixtureClient.name,
  email: fixtureClient.email,
  phone: fixtureClient.phone,
  address: fixtureClient.address,
  rif: fixtureClient.rif,
  contact_name: null,
  tier: 'regular',
  lat: null,
  lng: null,
  registration_channel: 'admin',
  doc_kind: 'persona',
  doc_verify_status: null,
  doc_verify_source: null,
  doc_registry_name: fixtureClient.doc_registry_name,
  doc_verified_at: fixtureClient.doc_verified_at,
  cedula_photo_path: fixtureClient.cedula_photo_path,
  advisor_id: fixtureClient.advisor_id,
  aliado_id: null,
  person_id: null,
  created_at: fixtureClient.created_at,
  updated_at: fixtureClient.created_at,
  deleted_at: null,
  hasNote: false,
} satisfies ClientListRow;

const shipment = {
  id: 'envio-ficticio',
  code: 'DDP-PRUEBA',
  client_name: 'Cliente ficticio',
  client_markbox: 'DTD-8001',
  origin: 'Origen ficticio',
  destination: 'Destino ficticio',
  shipment_service: 'puerta_a_puerta_DDP',
  status: 'in_warehouse',
  weight_kg: null,
  volume_m3: 1,
  created_at: '2026-10-01T10:00:00Z',
} satisfies ShipmentListRow;

export function ListadosFixture() {
  const embarques = typeof location !== 'undefined'
    && new URLSearchParams(location.search).get('listado') === 'embarques';
  return (
    <main style={{ padding: 16 }}>
      {embarques ? (
        <EmbarquesClient shipments={[shipment]} adjuntos={undefined} />
      ) : (
        <ClientsClient
          clients={[client]}
          aliados={[]}
          filters={{ tier: 'all' }}
          total={1}
          limite={50}
          topeAlcanzado={false}
          adjuntos={{}}
        />
      )}
    </main>
  );
}
