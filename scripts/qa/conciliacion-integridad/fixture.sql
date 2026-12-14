-- Semilla ficticia para la composición nativa. Se ejecuta antes de la guarda en borrador.
create schema conciliacion_test;
grant usage on schema conciliacion_test to authenticated;

create table conciliacion_test.casos (
  nombre text primary key,
  asiento uuid not null,
  movimiento uuid not null,
  documento uuid
);
grant select on conciliacion_test.casos to authenticated;

insert into public.accounts (id, tenant_id, code, name, type, qbo_type, is_postable)
values
  (compras_test.id('conc-banco'), compras_test.id('tenant'), '1.9.805', 'Banco ficticio', 'A', 'Bank', true),
  (compras_test.id('conc-otro-banco'), compras_test.id('tenant'), '1.9.806', 'Otro banco ficticio', 'A', 'Bank', true),
  (compras_test.id('conc-cxc'), compras_test.id('tenant'), '1.1.2', 'Control CxC ficticio', 'A', null, true),
  (compras_test.id('conc-cxp'), compras_test.id('tenant'), '2.1.1', 'Control CxP ficticio', 'P', null, true);

insert into public.accounting_settings (tenant_id) values (compras_test.id('tenant')) on conflict do nothing;
insert into public.bank_statements (id, tenant_id, account_id, period_label)
values (compras_test.id('conc-extracto'), compras_test.id('tenant'), compras_test.id('conc-banco'), '2026-12');

insert into public.journal_entries (id, tenant_id, entry_code, entry_date, status, source, posted_at)
select compras_test.id(caso), compras_test.id('tenant'), 'QA-' || caso, date '2026-12-01', 'asentado', 'manual', now()
from unnest(array['diario-liga', 'diario-anula', 'diario-revierte-liga', 'diario-revierte-anula',
  'cierre-liga', 'cierre-anula']) caso;

insert into public.journal_lines (entry_id, account_id, debit, credit)
select j.id, compras_test.id(p.cuenta), p.debe, p.haber
from public.journal_entries j cross join (values ('conc-banco', 40, 0), ('costo', 0, 40)) p(cuenta, debe, haber)
where j.tenant_id = compras_test.id('tenant') and j.entry_code like 'QA-%';

insert into conciliacion_test.casos (nombre, asiento, movimiento)
select substring(j.entry_code from 4), j.id, compras_test.id('conc-mov-' || substring(j.entry_code from 4))
from public.journal_entries j where j.tenant_id = compras_test.id('tenant') and j.entry_code like 'QA-%';

insert into public.invoices (id, tenant_id, invoice_code, client_markbox, client_name, currency,
  base_amount, total_amount, paid_amount, status, fund_class)
select compras_test.id('factura-' || caso), compras_test.id('tenant'), 'F-QA-' || caso,
  'DTD-0467', 'Cliente ficticio', 'USD', 100, 100, 0, 'emitida', 'third_party'
from unnest(array['cobro-liga', 'cobro-anula']) caso;

select compras_test.ready_order('compra-anula', 'CA9711');
select compras_test.ready_order('compra-legado', 'CA9712');

grant insert on conciliacion_test.casos to authenticated;
set role authenticated;
select compras_test.as_user('contabilidad');

do $$
declare caso text; recibo uuid; asiento uuid; resultado jsonb;
begin
  foreach caso in array array['cobro-liga', 'cobro-anula'] loop
    resultado := public.registrar_cobro_manual_idempotente('collections', compras_test.id('intento-' || caso),
      compras_test.id('factura-' || caso), 40, 'USD', compras_test.id('conc-banco'), 'transferencia',
      date '2026-12-01', null, null, 'cliente', null, null, false);
    recibo := (resultado->>'receipt_id')::uuid;
    perform compras_test.check(recibo is not null, 'RECIBO_FICTICIO_' || caso);
    resultado := public.postear_cobro_manual_recuperable(recibo, 'collections');
    asiento := (resultado->>'asiento_id')::uuid;
    perform compras_test.check(asiento is not null and resultado->>'estado' = 'asentado', 'POSTEO_FICTICIO_' || caso);
    insert into conciliacion_test.casos values (caso, asiento, compras_test.id('conc-mov-' || caso), recibo);
  end loop;
end;
$$;

do $$
declare caso text; cxp uuid; asiento uuid; resultado jsonb;
begin
  foreach caso in array array['compra-anula', 'compra-legado'] loop
    resultado := compras_test.receive(caso);
    cxp := (resultado->>'bill_id')::uuid;
    perform compras_test.check(cxp is not null and resultado->>'result' = 'created', 'CXP_FICTICIA_' || caso);
    resultado := public.post_purchase_order_bill(compras_test.id(caso), cxp);
    asiento := (resultado->>'entry_id')::uuid;
    perform compras_test.check(asiento is not null and resultado->>'outcome' = 'posted', 'CAUSACION_FICTICIA_' || caso);
    insert into conciliacion_test.casos values (caso, asiento, compras_test.id('conc-mov-' || caso), cxp);
  end loop;
end;
$$;

select compras_test.as_user('admin');
select public.fijar_superclave_de_cierre(null, 'Clave-Ficticia-805');
reset role;
revoke insert on conciliacion_test.casos from authenticated;

insert into public.bank_statement_lines (id, statement_id, tenant_id, line_date, description, direction, amount)
select movimiento, compras_test.id('conc-extracto'), compras_test.id('tenant'), date '2026-12-01',
  'Movimiento ficticio ' || nombre, 'credit', 39 from conciliacion_test.casos;

-- La 0167 admitía el vínculo a la CxP del mismo tenant, aun con asiento sin cuenta bancaria.
update public.bank_statement_lines l set matched_entry_id = c.asiento, status = 'matched'
from conciliacion_test.casos c where c.nombre = 'compra-legado' and l.id = c.movimiento;

insert into public.journal_entries (id, tenant_id, entry_code, entry_date, status, source)
select compras_test.id(caso), compras_test.id('tenant'), 'QA-' || caso, date '2026-12-01', 'borrador', 'manual'
from unnest(array['borrador-rc', 'borrador-rr', 'borrador-legado', 'borrador-legado-tardio']) caso;

insert into conciliacion_test.casos (nombre, asiento, movimiento)
select caso, compras_test.id(caso), compras_test.id('conc-mov-' || caso)
from unnest(array['borrador-rc', 'borrador-rr', 'borrador-legado', 'borrador-legado-tardio']) caso;

insert into public.journal_lines (entry_id, account_id, debit, credit)
select c.asiento, compras_test.id(p.cuenta), p.debe, p.haber
from conciliacion_test.casos c cross join (values ('conc-banco', 40, 0), ('costo', 0, 40)) p(cuenta, debe, haber)
where c.nombre like 'borrador-%';

-- Con 0167 podían existir movimientos pendientes con vínculo a un borrador.
insert into public.bank_statement_lines (id, statement_id, tenant_id, line_date, description, direction, amount, matched_entry_id)
select movimiento, compras_test.id('conc-extracto'), compras_test.id('tenant'), date '2026-12-01',
  'Movimiento ficticio previo a 0583', 'credit', 40,
  case when nombre = 'borrador-legado' then asiento end
from conciliacion_test.casos where nombre in ('borrador-legado', 'borrador-legado-tardio');
