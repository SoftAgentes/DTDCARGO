import React from "react";
import { createRoot } from "react-dom/client";
import "./costing-agentes-visual.css";
import { CostingClient } from "@/app/studio/(app)/costing/_components/CostingClient";
import { AgentKpisRow } from "@/app/studio/(app)/admin/agentes/_components/AgentKpisRow";
import { RunsTable } from "@/app/studio/(app)/admin/agentes/_components/RunsTable";
import { SkillCard } from "@/app/studio/(app)/admin/agentes/_components/SkillCard";
import { shipmentEconomics, marginTone, emptyCosts, type RouteCostTemplate } from "@/lib/studio/costing/types";
import { costingTotals, marginByRoute, type CostingRow } from "@/lib/studio/costing/queries";
import { buildForecast } from "@/lib/studio/costing/ui";
import type { Shipment } from "@/lib/studio/shipment-types";
import type { Quote } from "@/lib/studio/quote-types";
import type { ContainerMarginRow } from "@/lib/studio/costing/cxp-ligadas";
import type { Skill, AgentRunWithAgent } from "@/lib/studio/agent-types";

// El fixture permite recursos locales del banco, nunca APIs de negocio.
const nativeFetch=window.fetch.bind(window);
window.fetch=(input,init)=>{const u=new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url,location.href);if(u.origin!==location.origin||u.pathname.startsWith("/api/"))return Promise.reject(new Error("Fixture: tr?fico real bloqueado"));return nativeFetch(input,init);};
const params = new URLSearchParams(location.search);
const scenario = params.get("scenario") ?? "costing-negative";
const stamp = "2026-11-24T00:00:00Z";
document.documentElement.dataset.theme = params.get("theme") ?? "light";
function row(id: string, revenue: number, cost: number, missing=0): CostingRow {
 const freight=Number((cost*0.8).toFixed(2)); const customs=Number((cost*0.1).toFixed(2));
 const amounts={...emptyCosts(), freight, customs,transport:Number((cost-freight-customs).toFixed(2))};
 return {shipment:{id,code:`SINT-${id}`,client_name:`Cliente sintético ${id}`,origin:"CN",destination:"VE",volume_m3:1234.5,shipment_service:"consolidado_lcl"} as Shipment,
 costs:{...amounts,id:`C-${id}`,tenant_id:"TEST",shipment_id:id,notes:"Sintético",created_at:stamp,updated_at:stamp,deleted_at:null},facturasSinTasa:missing,eco:shipmentEconomics({revenueUsd:revenue,costs:amounts})};
}
const rows = scenario === "costing-partial" ? [row("PARCIAL",1234567.5,1250000,1234),row("CERO",0,0)] : scenario === "costing-zero" ? [row("CERO",0,0)] : [row("PERDIDA",1234567.5,123456789.5),row("POSITIVO",123456789.5,1250000)];
const template:RouteCostTemplate={...emptyCosts(),freight:1234567.5,id:"TPL",tenant_id:"TEST",name:"Plantilla sintética de magnitud grande",origin:"CN",destination:"VE",shipment_service:"consolidado_lcl",active:true,notes:null,created_at:stamp,updated_at:stamp,deleted_at:null};
const forecast=buildForecast([{id:"Q1",quote_code:"Q-SINT-1",client_name:"Cliente forecast sintético",origin:"CN",destination:"VE",service:"consolidado_lcl",status:"accepted",converted_to_shipment_id:null,total_usd:123456789.5} as Quote], [template]);
const containers:ContainerMarginRow[]=rows.map(r=>({id:r.shipment.id,ref:`CONT-${r.shipment.id}`,status:"in_transit",containerType:"40HC",shipments:12,cbm:1234.5,revenue:r.eco.revenue,cost:r.eco.totalCost,cxpCost:1000,unallocated:0,margin:r.eco.margin,marginPct:r.eco.marginPct,tone:marginTone(r.eco.marginPct),sinTasa:r.facturasSinTasa ?? 0}));
const skill:Skill={id:"SK",slug:"skill-sintetica",name:"Estimación sintética",description:"Costo estimado por ejecución; sin servicio real",category:"operations",icon:"box",default_model:"claude-sonnet-4-6",default_trigger:"manual",tools_required:[],input_schema:{},output_schema:{},system_prompt:"",cost_estimate_usd:scenario==="agents-micro"?0.0001:123456.1234,version:"1",active:true,created_at:stamp,updated_at:stamp};
function run(id:string,tokens:number|null,cost:number|null,ms:number|null):AgentRunWithAgent {
 return {id,agent_id:"A",tenant_id:"TEST",trigger:"manual",trigger_source:null,idempotency_key:null,input:{ejemplo:"sintético"},output:null,status:"ok",tool_calls:[{tool_key:"sintetica",input:{},started_at:stamp,...(ms===null?{}:{latency_ms:ms})}],tokens_in:tokens,tokens_out:tokens,cost_usd:cost,latency_ms:ms,error:null,started_at:stamp,ended_at:null,created_at:stamp,agent:{id:"A",slug:"agente-sintetico",name:`Agente ${id}`,skill:{slug:skill.slug,name:skill.name,icon:skill.icon}}};
}
const runs=scenario==="agents-micro"?[run("MICRO",999,0.0001,999),run("UMBRAL",1000,0.01,1000),run("SEGUNDOS",999999,0,59999),run("MINUTOS",1000000,1.0001,60000)]:scenario==="agents-null"?[run("AUSENTE",null,null,null),run("CERO",0,0,0)]:[run("GRANDE",1234567890,123456.1234,60000000),run("FRACCION",1250000,1234.5678,1250)];
function Fixture(){
 return scenario.startsWith("costing") ? <CostingClient rows={rows} totals={costingTotals(rows)} routes={marginByRoute(rows)} templates={[template]} forecast={forecast} vesRate={scenario==="costing-partial"?null:Number(params.get("rate") ?? "36.45")} containers={containers} linksAvailable/> : <><AgentKpisRow kpis={{installed:2,active:1234,runsToday:1234567,approvalsPending:0,spendMtd:scenario==="agents-micro"?0.0001:123456.1234,errors24h:1234}}/><RunsTable runs={runs}/><SkillCard skill={skill}/></>;
}
// Instrumentación de lectura: no modifica layout ni interpone overflow.
function measure(){
 const rect=(e:Element)=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
 const texts=[...document.querySelectorAll("main *,[role=dialog] *")].filter(e=>!e.children.length&&e.textContent?.trim()&&e.getBoundingClientRect().width>0);
 return {scenario,theme:document.documentElement.dataset.theme,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},documentWidth:document.documentElement.scrollWidth,fonts:document.fonts.status,
  text:document.querySelector("main")?.textContent,dialogText:document.querySelector("[role=dialog]")?.textContent,
  values:texts.filter(e=>/\d/.test(e.textContent ?? "")).map(e=>{const range=document.createRange();range.selectNodeContents(e);const bounds=range.getBoundingClientRect();const ancestors=[];for(let a=e.parentElement;a;a=a.parentElement){const css=getComputedStyle(a);if(/hidden|clip|auto|scroll/.test(css.overflowX)||/hidden|clip|auto|scroll/.test(css.overflowY))ancestors.push({tag:a.tagName,role:a.getAttribute("role"),label:a.getAttribute("aria-label"),overflowX:css.overflowX,overflowY:css.overflowY,clientWidth:a.clientWidth,scrollWidth:a.scrollWidth,rect:rect(a),clipsText:bounds.left<a.getBoundingClientRect().left||bounds.right>a.getBoundingClientRect().right});}return {text:e.textContent,rect:rect(e),textRect:{left:bounds.left,right:bounds.right},font:getComputedStyle(e).font,ancestors};}),
  scrollers:[...document.querySelectorAll("main *,[role=dialog] *")].filter(e=>e.scrollWidth>e.clientWidth+1&&/auto|scroll/.test(getComputedStyle(e).overflowX)).map(e=>({tag:e.tagName,label:e.getAttribute("aria-label"),tab:(e as HTMLElement).tabIndex,client:e.clientWidth,scroll:e.scrollWidth,lastCell:e.querySelector("tr:last-child td:last-child")?.textContent,rect:rect(e)})),
  active:{tag:document.activeElement?.tagName,label:document.activeElement?.getAttribute("aria-label"),text:document.activeElement?.textContent?.slice(0,100)}};
}
Object.assign(window,{fixtureMeasure:measure,fixtureInputs:{rows,runs,forecast,containers,skill},fixtureReady:false});
createRoot(document.getElementById("root")!).render(<main data-fixture={scenario}><Fixture/></main>);
document.fonts.ready.then(()=>Object.assign(window,{fixtureReady:true}));
