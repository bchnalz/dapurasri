-- Transaction party fields migration
-- Run this in Supabase SQL Editor after existing schema/migrations.

-- Sales: link to existing customers table used by Pesanan.
alter table public.sales_transactions
  add column if not exists customer_id uuid;

do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'customers'
  ) and not exists (
    select 1
    from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'sales_transactions'
      and constraint_name = 'sales_transactions_customer_id_fkey'
  ) then
    alter table public.sales_transactions
      add constraint sales_transactions_customer_id_fkey
      foreign key (customer_id) references public.customers(id);
  end if;
end $$;

create index if not exists idx_sales_transactions_customer_id
  on public.sales_transactions(customer_id);

-- Purchases: store vendor/supplier name directly on each transaction.
alter table public.purchase_transactions
  add column if not exists vendor_name text;
