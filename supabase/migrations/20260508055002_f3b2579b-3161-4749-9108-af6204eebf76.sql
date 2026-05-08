
-- Roles
create type public.app_role as enum ('admin', 'staff');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = 'admin')
$$;

-- Auto create profile + default role on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  -- First user becomes admin, others become staff
  if (select count(*) from public.user_roles) = 0 then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'staff');
  end if;
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Suppliers
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  note text,
  created_at timestamptz not null default now()
);

-- Products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text unique,
  code text unique,
  barcode text,
  name text not null,
  category text,
  unit text default 'ชิ้น',
  price numeric(12,2) not null default 0,
  cost numeric(12,2) not null default 0,
  image_url text,
  supplier_id uuid references public.suppliers(id) on delete set null,
  lot_number text,
  stock numeric(12,2) not null default 0,
  min_stock numeric(12,2) not null default 0,
  location text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.products (name);
create index on public.products (category);

-- Sales
create type public.sale_type as enum ('normal', 'preorder');
create type public.payment_status as enum ('paid', 'unpaid');
create type public.sale_status as enum ('completed', 'pending');

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  doc_no text unique not null,
  sale_type sale_type not null default 'normal',
  sale_date timestamptz not null default now(),
  customer_name text,
  customer_phone text,
  channel text,
  shipping_company text,
  tracking_number text,
  shipping_fee numeric(12,2) not null default 0,
  payment_status payment_status not null default 'unpaid',
  payment_method text,
  payment_note text,
  subtotal numeric(12,2) not null default 0,
  discount_total numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  status sale_status not null default 'completed',
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.sales_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity numeric(12,2) not null,
  price numeric(12,2) not null,
  cost numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  note text
);

-- Purchases
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  doc_no text unique not null,
  purchase_date timestamptz not null default now(),
  supplier_id uuid references public.suppliers(id) on delete set null,
  invoice_no text,
  total numeric(12,2) not null default 0,
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity numeric(12,2) not null,
  cost numeric(12,2) not null,
  note text
);

-- Stock movements
create type public.movement_type as enum ('purchase', 'sale', 'return', 'adjust');

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  movement_type movement_type not null,
  quantity numeric(12,2) not null,
  before_qty numeric(12,2) not null,
  after_qty numeric(12,2) not null,
  ref_id uuid,
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.suppliers enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sales_items enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.stock_movements enable row level security;

-- Profiles
create policy "profiles select own or admin" on public.profiles for select to authenticated
  using (auth.uid() = id or public.is_admin(auth.uid()));
create policy "profiles update own" on public.profiles for update to authenticated using (auth.uid() = id);
create policy "profiles admin all" on public.profiles for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- User roles
create policy "user_roles select authenticated" on public.user_roles for select to authenticated using (true);
create policy "user_roles admin manage" on public.user_roles for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- Helper: any authenticated read; staff insert+update; admin delete
-- Suppliers
create policy "suppliers read" on public.suppliers for select to authenticated using (true);
create policy "suppliers insert" on public.suppliers for insert to authenticated with check (true);
create policy "suppliers update" on public.suppliers for update to authenticated using (true);
create policy "suppliers delete admin" on public.suppliers for delete to authenticated using (public.is_admin(auth.uid()));

-- Products
create policy "products read" on public.products for select to authenticated using (true);
create policy "products insert" on public.products for insert to authenticated with check (true);
create policy "products update" on public.products for update to authenticated using (true);
create policy "products delete admin" on public.products for delete to authenticated using (public.is_admin(auth.uid()));

-- Sales
create policy "sales read" on public.sales for select to authenticated using (true);
create policy "sales insert" on public.sales for insert to authenticated with check (true);
create policy "sales update" on public.sales for update to authenticated using (true);
create policy "sales delete admin" on public.sales for delete to authenticated using (public.is_admin(auth.uid()));

create policy "sales_items read" on public.sales_items for select to authenticated using (true);
create policy "sales_items insert" on public.sales_items for insert to authenticated with check (true);
create policy "sales_items update" on public.sales_items for update to authenticated using (true);
create policy "sales_items delete admin" on public.sales_items for delete to authenticated using (public.is_admin(auth.uid()));

-- Purchases
create policy "purchases read" on public.purchases for select to authenticated using (true);
create policy "purchases insert" on public.purchases for insert to authenticated with check (true);
create policy "purchases update" on public.purchases for update to authenticated using (true);
create policy "purchases delete admin" on public.purchases for delete to authenticated using (public.is_admin(auth.uid()));

create policy "purchase_items read" on public.purchase_items for select to authenticated using (true);
create policy "purchase_items insert" on public.purchase_items for insert to authenticated with check (true);
create policy "purchase_items update" on public.purchase_items for update to authenticated using (true);
create policy "purchase_items delete admin" on public.purchase_items for delete to authenticated using (public.is_admin(auth.uid()));

-- Stock movements
create policy "movements read" on public.stock_movements for select to authenticated using (true);
create policy "movements insert" on public.stock_movements for insert to authenticated with check (true);
create policy "movements delete admin" on public.stock_movements for delete to authenticated using (public.is_admin(auth.uid()));
