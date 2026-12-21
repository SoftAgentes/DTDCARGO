-- SDD-0727 (slice 1). Ficha completa del catálogo de venta estilo QuickBooks:
-- descripción de ventas y de compras, comentario interno, «lo vendemos / lo
-- compramos», costo con su cuenta de gasto y proveedor preferido, tipo
-- Mercancía y desactivación. NO SE APLICA SIN EL OK NOMINAL DE SAM.
-- No se borran ítems: se agrega UPDATE por columnas, nunca DELETE.

alter table public.invoice_catalog
  add column sales_description text not null default '',
  add column purchase_description text not null default '',
  add column notes text not null default '',
  add column sells boolean not null default true,
  add column purchases boolean not null default false,
  add column cost numeric,
  add column expense_account_id uuid references public.accounts(id) on delete restrict,
  add column preferred_vendor text not null default '',
  add column deactivated_at timestamptz;

-- La descripción de ventas nace del nombre que ya ve el cliente en la nota.
update public.invoice_catalog set sales_description = name where sales_description = '';

alter table public.invoice_catalog
  add constraint invoice_catalog_textos_validos check (
    char_length(sales_description) <= 240 and char_length(purchase_description) <= 240
    and char_length(notes) <= 500 and char_length(preferred_vendor) <= 120),
  add constraint invoice_catalog_costo_valido check (
    cost is null or (cost >= 0 and cost < 1000000000 and round(cost, 2) = cost)),
  add constraint invoice_catalog_compra_coherente check (
    purchases or (cost is null and expense_account_id is null and preferred_vendor = ''));

alter table public.invoice_catalog drop constraint invoice_catalog_kind_check;
alter table public.invoice_catalog
  add constraint invoice_catalog_kind_check check (kind in ('Servicio','Producto','Flete','Mercancía'));

-- Alta con la ficha completa (el alta de la 0598 también era por columnas).
grant insert(sales_description,purchase_description,notes,sells,purchases,cost,
  expense_account_id,preferred_vendor) on public.invoice_catalog to authenticated;

-- Edición por columnas: código, moneda, empresa y autor quedan fuera de alcance.
grant update(name,kind,unit,price,tramos,account_id,sales_description,purchase_description,
  notes,sells,purchases,cost,expense_account_id,preferred_vendor,deactivated_at)
  on public.invoice_catalog to authenticated;

create policy catalog_update on public.invoice_catalog for update to authenticated
using (tenant_id = (select public.get_user_tenant_id())
  and (select public.current_studio_role()) in ('admin','accounting')
  and (select public.user_has_module('invoices',true)))
with check (tenant_id = (select public.get_user_tenant_id())
  and (select public.current_studio_role()) in ('admin','accounting')
  and (select public.user_has_module('invoices',true))
  and exists (select 1 from public.accounts a
    where a.id = invoice_catalog.account_id and a.tenant_id = invoice_catalog.tenant_id
      and a.type = 'I' and a.is_postable)
  and (invoice_catalog.expense_account_id is null or exists (select 1 from public.accounts g
    where g.id = invoice_catalog.expense_account_id and g.tenant_id = invoice_catalog.tenant_id
      and g.type in ('G','CGS') and g.is_postable)));

-- La misma regla de cuentas para el ALTA (la política de UPDATE no cubre INSERT).
drop policy catalog_create on public.invoice_catalog;
create policy catalog_create on public.invoice_catalog for insert to authenticated
with check (tenant_id = (select public.get_user_tenant_id())
  and created_by = (select auth.uid())
  and (select public.current_studio_role()) in ('admin','accounting')
  and (select public.user_has_module('invoices',true))
  and exists (select 1 from public.accounts a
    where a.id = invoice_catalog.account_id and a.tenant_id = invoice_catalog.tenant_id
      and a.type = 'I' and a.is_postable)
  and (invoice_catalog.expense_account_id is null or exists (select 1 from public.accounts g
    where g.id = invoice_catalog.expense_account_id and g.tenant_id = invoice_catalog.tenant_id
      and g.type in ('G','CGS') and g.is_postable)));
