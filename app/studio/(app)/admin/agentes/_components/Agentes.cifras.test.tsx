import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AgentKpisRow } from "./AgentKpisRow";
import { RunsTable } from "./RunsTable";
import type { AgentRunWithAgent } from "@/lib/studio/agent-types";
afterEach(cleanup);
describe("Agentes: consumidores reales de lectura",()=>{
 it("KPI conserva moneda, centavos, conteos largos y props",()=>{
  const kpis={installed:1,active:1234,runsToday:1234567,approvalsPending:0,spendMtd:123456789.1234,errors24h:1234};const before=structuredClone(kpis);
  render(<AgentKpisRow kpis={kpis}/>);expect(screen.getByText("$123.456.789,1234")).toBeTruthy();expect(screen.getByText("1.234")).toBeTruthy();expect(screen.getByText("1.234.567")).toBeTruthy();expect(screen.getByText("1.234 errores últimas 24h")).toBeTruthy();expect(kpis).toEqual(before);
 });
 it("fila y modal conservan tokens, costo y segundos",()=>{
  const run:AgentRunWithAgent={id:"R",agent_id:"A",tenant_id:"T",trigger:"manual",trigger_source:null,idempotency_key:null,input:{},output:null,status:"ok",tool_calls:[],latency_ms:1250,tokens_in:1250000,tokens_out:1250,cost_usd:1234.5678,error:null,started_at:"2026-11-24T00:00:00Z",ended_at:null,created_at:"2026-11-24T00:00:00Z",agent:{id:"A",name:"Agente sintético",slug:"agente",skill:{slug:"skill",name:"Skill",icon:"box"}}};const before=structuredClone(run);
  render(<RunsTable runs={[run]}/>);expect(screen.getByText("1,25M↘ 1,3K↗")).toBeTruthy();expect(screen.getByText("$1.234,5678")).toBeTruthy();expect(screen.getByText("1,3s")).toBeTruthy();fireEvent.click(screen.getByText("Agente sintético"));expect(screen.getAllByText("$1.234,5678").length).toBe(2);expect(run).toEqual(before);const out=join(tmpdir(),"dtd-task_4cdd52523d3e");mkdirSync(out,{recursive:true});writeFileSync(join(out,"agentes-lectura.json"),JSON.stringify({text:document.body.textContent,canonical:run},null,2));
 });
});
