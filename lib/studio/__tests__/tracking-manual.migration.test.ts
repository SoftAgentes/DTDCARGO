// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const sql = readFileSync(
  path.join(process.cwd(), "supabase/migrations/0599_consolidation_tracking_plans.sql"),
  "utf8",
);

describe("SDD-0721 · migración 0599", () => {
  it("crea el plan y la bitácora con RLS por tenant", () => {
    expect(sql).toContain("create table if not exists public.consolidation_tracking_plans");
    expect(sql).toContain("create table if not exists public.consolidation_tracking_plan_history");
    expect(sql).toMatch(/alter table public\.consolidation_tracking_plans enable row level security/i);
    expect(sql).toMatch(/alter table public\.consolidation_tracking_plan_history enable row level security/i);
    expect(sql).toContain("tenant_id = public.get_user_tenant_id()");
  });

  it("no publica ni siembra contenedores desde la migración", () => {
    expect(sql).toMatch(/published\s+boolean not null default false/i);
    expect(sql).not.toMatch(/insert into public\.consolidation_tracking_plans/i);
    expect(sql).not.toMatch(/'64'|"64"|2026-12-25/);
  });

  it("la bitácora no concede update ni delete a authenticated", () => {
    expect(sql).toContain(
      "grant select, insert on public.consolidation_tracking_plan_history to authenticated",
    );
    expect(sql).not.toMatch(
      /grant[^;]*update[^;]*public\.consolidation_tracking_plan_history to authenticated/i,
    );
  });
});
