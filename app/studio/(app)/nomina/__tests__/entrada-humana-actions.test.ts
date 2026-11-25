// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({ writes: [] as {table:string;payload:Record<string,unknown>}[], denial:null as string|null }));
vi.mock("next/cache", () => ({revalidatePath:vi.fn()}));
vi.mock("@/lib/db/admin", () => ({createAdminClient:()=>({})}));
vi.mock("../../usuarios/actions", () => ({inviteUserAction:async()=>({})}));
vi.mock("@/lib/studio/rbac-guard", () => ({moduleEditDenial:async()=>m.denial,moduleViewDenial:async()=>null,capabilityDenial:async()=>null,getStudioAccess:async()=>({role:"admin",tenantId:"t",userId:"u"})}));
vi.mock("@/lib/db/server", () => ({createClient:async()=>({
  auth:{getUser:async()=>({data:{user:{id:"u"}}})},
  from:(table:string)=>({select:()=>({maybeSingle:async()=>({data:{tenant_id:"t"}})}),insert:async(payload:Record<string,unknown>)=>{m.writes.push({table,payload});return {error:null};}}),
})}));
vi.mock("@/lib/studio/nomina/payroll-rules-queries",()=>({upsertPayrollRules:async(_client:unknown,_tenant:string,payload:Record<string,unknown>)=>{m.writes.push({table:"reglas",payload});return {error:null};}}));
import {savePayrollRulesAction,createAttendanceAction,createLoanAction,createContractorPaymentAction,createEmployeeAction,createContractorAction} from "../actions";
const fd=(r:Record<string,string>)=>{const f=new FormData();for(const [k,v]of Object.entries(r))f.set(k,v);return f;};
beforeEach(()=>{m.writes=[];m.denial=null;});
describe("acciones reales con DB en memoria",()=>{
  it.each(["12,50","12.50"])("prestamo y pago %s mantienen payload",async literal=>{
    expect(await createLoanAction({},fd({employee_id:"e",principal_usd:literal,installment_usd:"1,50",granted_on:"2026-11-25"}))).toEqual({ok:true});
    expect(m.writes[0]).toMatchObject({table:"nomina_loans",payload:{principal_usd:12.5,installment_usd:1.5,installments_total:1,tenant_id:"t",employee_id:"e"}});
    expect(await createContractorPaymentAction({},fd({contractor_id:"c",amount_usd:literal,concept:"Prueba",paid_on:"2026-11-25"}))).toEqual({ok:true});
    expect(m.writes[1]).toMatchObject({table:"nomina_contractor_payments",payload:{amount_usd:12.5,contractor_id:"c",concept:"Prueba"}});
  });
  it.each(["1.234,50","1,234.50","1e3","0x10","12,501","1 2"])("%s no escribe en ninguna accion",async literal=>{
    for(const [action,campos] of [[createLoanAction,{employee_id:"e",principal_usd:literal}],[createContractorPaymentAction,{contractor_id:"c",amount_usd:literal,concept:"Prueba"}],[createEmployeeAction,{full_name:"Prueba",salary_usd:literal}],[createContractorAction,{full_name:"Prueba",service:"Prueba",default_rate_usd:literal}]] as const){
      expect((await action({},fd(campos))).fieldErrors).toBeDefined();
    }
    expect(m.writes).toEqual([]);
  });
  it("permiso denegado no escribe",async()=>{m.denial="Sin permiso";expect(await createLoanAction({},fd({principal_usd:"12,50"}))).toEqual({error:"Sin permiso"});expect(m.writes).toEqual([]);});
});

it("reglas y horas reales conservan coma sin escrituras remotas",async()=>{
 expect(await savePayrollRulesAction({},fd({overtime_pct:"150,50",pension_contrib_pct:"15,00",sso_pct:"12,50",vigente_desde:"2026-11-25"}))).toEqual({ok:true});
 expect(m.writes[0]).toMatchObject({table:"reglas",payload:{overtime_pct:150.5,pension_contrib_pct:15,sso_pct:12.5,sso_patronal_pct:null}});
 expect(await createAttendanceAction({},fd({employee_id:"e",work_date:"2026-11-25",overtime_hours:"0,5",night_hours:"24"}))).toEqual({ok:true});
 expect(m.writes[1]).toMatchObject({table:"nomina_attendance",payload:{overtime_hours:0.5,night_hours:24}});
});
it.each(["0,25","24,5","-0,5","1e1","1.234,5"])("horas %s no escribe",async v=>{
 expect((await createAttendanceAction({},fd({employee_id:"e",work_date:"2026-11-25",overtime_hours:v}))).fieldErrors?.overtime_hours).toBeTruthy();expect(m.writes).toEqual([]);
});
it.each([["sso_pct","100,01"],["pension_contrib_pct","15,01"],["overtime_pct","150,501"]])("regla %s invalida no escribe",async(campo,v)=>{
 expect((await savePayrollRulesAction({},fd({[campo]:v}))).fieldErrors?.[campo]).toBeTruthy();expect(m.writes).toEqual([]);
});

it.each(["overtime_pct","night_pct","holiday_pct"])("accion valida las tres fronteras de %s antes de upsert",async campo=>{
 for(const literal of ["0","150,50","999,99","999.99"]){
  m.writes=[];
  expect(await savePayrollRulesAction({},fd({[campo]:literal}))).toEqual({ok:true});
  expect(m.writes).toHaveLength(1);expect(m.writes[0]).toMatchObject({table:"reglas",payload:{[campo]:Number(literal.replace(",","."))}});
 }
 for(const literal of ["1000","1000,00","999,999"]){
  m.writes=[];
  const r=await savePayrollRulesAction({},fd({[campo]:literal}));
  expect(r.fieldErrors?.[campo]).toBeTruthy();expect(m.writes).toEqual([]);
 }
});
it("accion combina dominio y formato sin escribir",async()=>{
 const r=await savePayrollRulesAction({},fd({sso_pct:"100.01",night_pct:"12,"}));
 expect(Object.keys(r.fieldErrors!).sort()).toEqual(["night_pct","sso_pct"]);
 expect(r.fieldErrors?.sso_pct).toContain("entre 0 y 100");
 expect(r.fieldErrors?.night_pct).not.toContain("negativo");expect(m.writes).toEqual([]);
});
it("accion combina formato y obligatorio sin escribir",async()=>{
 const r=await createEmployeeAction({},fd({full_name:"",salary_usd:"12,"}));
 expect(r.fieldErrors?.full_name).toBe("Indica el nombre del empleado.");expect(r.fieldErrors?.salary_usd).toBe("Completa los decimales.");expect(m.writes).toEqual([]);
});
it("accion conserva ausencia, cero y guard de permiso",async()=>{
 expect(await savePayrollRulesAction({},fd({night_pct:"0"}))).toEqual({ok:true});
 expect(m.writes[0].payload).toMatchObject({night_pct:0,sso_pct:0,sso_patronal_pct:null});
 m.writes=[];m.denial="Sin permiso";
 expect(await savePayrollRulesAction({},fd({night_pct:"1000"}))).toEqual({error:"Sin permiso"});expect(m.writes).toEqual([]);
});
