import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {PackingListDrawer} from '@/app/studio/(app)/proveedores/_components/PackingListDrawer';
import {OrderSignalDrawer} from '@/app/studio/(app)/proveedores/_components/OrderSignalDrawer';
import {ProviderLinkDrawer} from '@/app/studio/(app)/proveedores/_components/ProviderLinkDrawer';
import {SupplierDrawer} from '@/app/studio/(app)/proveedores/_components/SupplierDrawer';
import {SupplierClaimDrawer} from '@/app/studio/(app)/proveedores/_components/SupplierClaimDrawer';
import {ServiceRequestDrawer} from '@/app/studio/(app)/proveedores/_components/ServiceRequestDrawer';
import {ScorecardTab} from '@/app/studio/(app)/proveedores/_components/ScorecardTab';
import '@/app/studio/tokens.css';import '@/app/studio/studio.css';
import type {PackingListSubmission, PackingListRow, PackingListTotals} from '@/lib/studio/prealertas/packlist-form';
import type {SupplierScorecard, SupplierScorecardStats} from '@/lib/studio/proveedores/scorecard-queries';
import type {SupplierRow} from '@/app/studio/(app)/proveedores/_components/ProveedoresClient';
import type {PrealertaServiceRequest} from '@/lib/studio/prealertas/addons';
const card={supplier_cn_id:'demo',tenant_id:'demo',name:'Proveedor ficticio',supplier_seq:1,client_markbox:'DTD-DEMO',city:'Guangzhou',industry:null,orders_count:3,on_time_count:3,conforming_count:3,claims_count:0,open_claims_count:0,on_time_pct:90,quality_pct:95,defect_pct:1,grade:'A',score:95} satisfies SupplierScorecard;
const supplier={id:'demo',client_markbox:'DTD-DEMO',supplier_seq:1,name:'Proveedor ficticio',city:'Guangzhou',wechat:null,contact:null,notes:null,orderCount:3} satisfies SupplierRow;
const stats={supplierCount:1,avgScore:95,avgOnTime:90,openClaims:0} satisfies SupplierScorecardStats;
const request={id:'demo',tenant_id:'demo',prealerta_id:'demo',addon_code:'reempaque_unificar',client_markbox:'DTD-DEMO',status:'solicitada',timing:'tardia',trackings:['DEMO'],notes:'Nota ficticia',consent_accepted:true,created_at:'2026-11-24T12:00:00Z',updated_at:'2026-11-24T12:00:00Z',processed_at:null,quoted_amount_usd:null} satisfies PrealertaServiceRequest;
const row={brand:'Marca ficticia',code:'DEMO',zh:'',es:'Art\u00edculo ficticio de descripci\u00f3n extensa para revisar lectura completa',hs:'',carton:'',ctns:1,perctn:3,unit:5,wkg:1.25,cbm:0.321,same:false,qtyDirect:0,qty:3,amount:15,weight:1.25,vol:0.321} satisfies PackingListRow;
function submission(empty:boolean){
 const rows=empty?[]:[row,{...row}];
 const totals={ctns:rows.reduce((n,r)=>n+r.ctns,0),qty:rows.reduce((n,r)=>n+r.qty,0),amount:rows.reduce((n,r)=>n+r.amount,0),weight:rows.reduce((n,r)=>n+r.weight,0),cbm:rows.reduce((n,r)=>n+r.vol,0)} satisfies PackingListTotals;
 return {id:'demo',prealerta_id:'demo',currency:'USD',folio:'Ficticio',client_markbox:'DTD-DEMO',version_no:1,is_current:true,supplier_company:null,supplier_contact:null,supplier_email:null,supplier_phone:null,supplier_wechat:null,supplier_note:null,rows,totals,created_at:'2026-11-24T12:00:00Z',doc_date:null} satisfies PackingListSubmission;
}
function Fixture(){const [open,setOpen]=useState(false);const params=new URLSearchParams(location.search);const kind=params.get('kind');const close=()=>setOpen(false);return <><button id="abrir" onClick={()=>setOpen(true)}>Abrir</button>{open&&<>{kind==='Packing'&&<PackingListDrawer onClose={close} prealertaCode="DEMO" submission={submission(params.has('empty'))}/>}{kind==='Signal'&&<OrderSignalDrawer supplierCnId="demo" supplierName="Proveedor ficticio" clientMarkbox="DTD-DEMO" onClose={close}/>}{kind==='Link'&&<ProviderLinkDrawer prealertaId="demo" code="DEMO" shareToken={params.has('empty')?null:'ficticio'} clientMarkbox="DTD-DEMO" supplierName="Proveedor ficticio" initialActive={!params.has('inactive')} onClose={close}/>}{kind==='Supplier'&&<SupplierDrawer supplier={supplier} allSuppliers={[]} onClose={close}/>}{kind==='Claim'&&<SupplierClaimDrawer suppliers={[card]} presetSupplierId="demo" onClose={close}/>}{kind==='Service'&&<ServiceRequestDrawer onClose={close} onSaved={close} ctx={{prealertaCode:'DEMO',prealertaDescription:'Mercancía ficticia',request}}/>}{kind==='Score'&&<ScorecardTab scorecards={[card]} claims={[]} stats={stats}/>}</>}</>}
createRoot(document.getElementById('root')!).render(<Fixture/>);

