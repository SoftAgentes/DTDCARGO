import type { ComponentProps } from 'react';
import { KommoClient } from '@/app/studio/(app)/crm/_components/KommoClient';
import { CrmCabecera, CrmPestanas } from '@/app/studio/(app)/crm/_components/CrmPestanas';
import { pestanasCrm } from '@/app/studio/(app)/crm/_components/kommo-tabs.shared';
import { BandejaClient } from '@/app/studio/(app)/bandeja/_components/BandejaClient';
import { EncabezadoCn } from '@/app/studio/(app)/cn/_components/EncabezadoCn';
import { LocaleProvider, type Locale } from '@/lib/i18n';

const props = {
 tab:'embudos',direccion:null,tablero:null,recuperacion:null,
 embudos:<p>Contenido ficticio del embudo, sin servicios conectados.</p>,
 overview:null,pipelines:[],statuses:[],leads:[],filters:{},convertedLeads:{},
 valueByLead:{},convertedAvailable:true,billingAvailable:true,contactByLead:{},
 pendingOpsByLead:{},staleOpsByLead:{},canEdit:false,responsibleUsers:[],bandeja:true,
} satisfies ComponentProps<typeof KommoClient>;

export function CrmCnFixture(){
 const q=new URLSearchParams(typeof location==='undefined'?'':location.search);
 const locale:Locale=q.get('locale')==='zh-CN'?'zh-CN':'es-VE';
 const scenario=q.get('scenario')??'embudos';
 return <LocaleProvider locale={locale} region={null}><main style={{padding:16}}>
 {scenario==='cn'?<EncabezadoCn locale={locale} conAcciones={q.get('acciones')!=='false'}/>
 :scenario==='bandeja'?<BandejaClient estado="sin_configurar" panelUrl={null} inicioUrl={null} admin={null} pestanas={<CrmPestanas pestanas={pestanasCrm({embudos:true,bandeja:true})} activa="bandeja" compacta/>}/>
 :scenario==='slot'?<><CrmCabecera bajada={<>Bajada ficticia con <strong>enfasis conservado</strong>.</>} extra={<button type="button" onClick={()=>{document.body.dataset.callback='ejecutado'}}>Accion ficticia</button>}/><CrmPestanas pestanas={pestanasCrm({embudos:true,bandeja:true})} activa="embudos"/></>
 :<KommoClient {...props} overview={q.get('extra')==='true'?{leads:0,contacts:0,lastSyncAt:null,connStatus:'active',subdomain:null}:null} bandeja={q.get('bandeja')!=='false'}/>}
 </main></LocaleProvider>;
}
