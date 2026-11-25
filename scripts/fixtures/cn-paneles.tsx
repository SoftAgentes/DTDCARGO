import {useState} from 'react';
import {NewReceiptDrawer} from '@/app/studio/(app)/cn/_components/NewReceiptDrawer';
import {RateSnapshotDrawer} from '@/app/studio/(app)/cn/_components/RateSnapshotDrawer';
import type {WarehouseCN} from '@/lib/studio/warehouse-cn-types';
import type {Client} from '@/lib/studio/client-types';

const warehouses = [
  {
    id: "warehouse-1",
    code: "YIW-A1",
    hub_code: "YIW",
    hub_name_es: "Yiwu",
    hub_name_cn: "义乌",
    warehouse_name: null,
    city: "Yiwu",
    address: null,
    active: true,
    display_order: 1,
    created_at: "2026-07-31T00:00:00.000Z",
  },
] satisfies WarehouseCN[];

const clients = [
  {
    id: "client-1",
    tenant_id: "tenant-1",
    markbox: "DTD-0001",
    name: "Cliente ficticio de descripción extensa para revisión 中文客户",
    email: null,
    phone: null,
    address: null,
    rif: null,
    contact_name: null,
    tier: "regular",
    notes: null,
    lat: null,
    lng: null,
    registration_channel: "admin",
    doc_kind: null,
    doc_verify_status: null,
    doc_verify_source: null,
    doc_registry_name: null,
    doc_verified_at: null,
    cedula_photo_path: null,
    advisor_id: null,
  aliado_id: null,
    person_id: null,
    created_at: "2026-07-31T00:00:00.000Z",
    updated_at: "2026-07-31T00:00:00.000Z",
    deleted_at: null,
  },
] satisfies Client[];

export function CnPanelFixture(){const [kind,setKind]=useState('');return <main><button onClick={()=>setKind('recepcion')}>Abrir recepción</button><button onClick={()=>setKind('tarifa')}>Abrir tarifa</button>{kind==='recepcion'&&<NewReceiptDrawer warehouses={warehouses} clients={clients} onClose={()=>setKind('')}/ >}{kind==='tarifa'&&<RateSnapshotDrawer receiptId="r-ficticia" receiptCode="WR-FICTICIO-中文" onClose={()=>setKind('')}/>}</main>}