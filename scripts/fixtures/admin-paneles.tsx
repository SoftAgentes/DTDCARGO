import {useState} from "react";
import {LocaleProvider} from "@/lib/i18n";
import {BankAccountDrawer} from "@/app/studio/(app)/admin/_components/BankAccountDrawer";
import {CalendarEventDrawer} from "@/app/studio/(app)/admin/_components/CalendarEventDrawer";
import {OfficeDrawer} from "@/app/studio/(app)/admin/_components/OfficeDrawer";
import {WebhookDrawer} from "@/app/studio/(app)/admin/_components/WebhookDrawer";
import {BulkPriceDrawer} from "@/app/studio/(app)/admin/_components/calculator/BulkPriceDrawer";
import {CityDrawer as CalculatorCityDrawer} from "@/app/studio/(app)/admin/_components/calculator/CityDrawer";
import {TariffDrawer} from "@/app/studio/(app)/admin/_components/calculator/TariffDrawer";
import {InstallSkillDrawer} from "@/app/studio/(app)/admin/agentes/_components/InstallSkillDrawer";
import {CityDrawer as RoutesCityDrawer} from "@/app/studio/(app)/admin/rutas/_components/CityDrawer";
import {RouteDrawer} from "@/app/studio/(app)/admin/rutas/_components/RouteDrawer";
import * as d from "./admin-paneles-datos";
export const paneles=["Banco","Calendario","Oficina","Webhook","Lote","CiudadCalculadora","Tarifa","Skill","CiudadRutas","Ruta"] as const;
export type PanelAdmin=typeof paneles[number];
export function PanelAdminReal({kind,editar=true,onClose,onSaved=()=>{}}:{kind:PanelAdmin;editar?:boolean;onClose:()=>void;onSaved?:(msg:string)=>void}){
 const mode=editar?"edit":"create";
 switch(kind){
 case "Banco":return <BankAccountDrawer mode={mode} account={editar?d.account:null} onClose={onClose} onSaved={onSaved}/>;
 case "Calendario":return <CalendarEventDrawer mode={mode} event={editar?d.event:null} onClose={onClose} onSaved={onSaved}/>;
 case "Oficina":return <OfficeDrawer mode={mode} office={editar?d.office:null} onClose={onClose} onSaved={onSaved}/>;
 case "Webhook":return <WebhookDrawer mode={mode} webhook={editar?d.webhook:null} onClose={onClose} onSaved={onSaved}/>;
 case "Lote":return <BulkPriceDrawer carrier={d.carrier} tariffs={Array.from({length:12},(_,i)=>({...d.tariff,id:`tarifa-${i}`,citySlug:`ciudad-${i}`}))} nombre={s=>`Ciudad ficticia ${s}`} onDone={()=>{}} onClose={onClose}/>;
 case "CiudadCalculadora":return <CalculatorCityDrawer mode={mode} city={editar?d.calculatorCity:undefined} onClose={onClose}/>;
 case "Tarifa":return <TariffDrawer mode={mode} carrier={d.carrier} tariff={editar?d.tariff:undefined} availableCities={[{slug:"ciudad-ficticia",label:"Ciudad ficticia"}]} onClose={onClose}/>;
 case "Skill":return <InstallSkillDrawer skill={d.skill} onClose={onClose}/>;
 case "CiudadRutas":return <RoutesCityDrawer mode={mode} city={editar?d.city:null} veCatalog={d.localidades} onClose={onClose}/>;
 case "Ruta":return <RouteDrawer mode={mode} route={editar?d.route:null} cities={[d.city,{...d.city,id:"otro",city:"Destino ficticio"},{...d.city,id:"intermedio",city:"Intermedia ficticia"}]} veCatalog={d.localidades} onClose={onClose}/>;
 }
}
export function AdminPanelFixture(){
 const [open,setOpen]=useState(false);const params=new URLSearchParams(location.search);const kind=(params.get("kind")??"Banco") as PanelAdmin;
 return <LocaleProvider locale="es-VE" region="ve"><main><button onClick={()=>setOpen(true)}>Abrir panel ficticio</button>{open&&<PanelAdminReal kind={kind} editar={params.get("crear")!=="1"} onClose={()=>setOpen(false)}/>}</main></LocaleProvider>;
}
