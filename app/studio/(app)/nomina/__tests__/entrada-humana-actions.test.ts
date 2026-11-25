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
import {createLoanAction,createContractorPaymentAction,createEmployeeAction,createContractorAction} from "../actions";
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
