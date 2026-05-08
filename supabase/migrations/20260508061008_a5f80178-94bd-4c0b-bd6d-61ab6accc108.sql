
create or replace function public.update_updated_at_column()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  customer_code text not null unique,
  first_name text not null,
  last_name text,
  facebook_name text,
  phone text unique,
  address text,
  province text,
  postal_code text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_customers_phone on public.customers(phone);
create index idx_customers_first_name on public.customers(first_name);
create index idx_customers_facebook_name on public.customers(facebook_name);

alter table public.customers enable row level security;

create policy "customers read" on public.customers for select to authenticated using (true);
create policy "customers insert" on public.customers for insert to authenticated with check (true);
create policy "customers update" on public.customers for update to authenticated using (true);
create policy "customers delete admin" on public.customers for delete to authenticated using (is_admin(auth.uid()));

create sequence if not exists public.customer_code_seq start 1;

create or replace function public.set_customer_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.customer_code is null or new.customer_code = '' then
    new.customer_code := 'C' || lpad(nextval('public.customer_code_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

create trigger trg_set_customer_code
before insert on public.customers
for each row execute function public.set_customer_code();

create trigger trg_customers_updated_at
before update on public.customers
for each row execute function public.update_updated_at_column();

alter table public.sales add column if not exists customer_id uuid references public.customers(id) on delete set null;
create index if not exists idx_sales_customer_id on public.sales(customer_id);
