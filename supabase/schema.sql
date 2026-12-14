-- KaryaKemas OS: Relational Schema & Row Level Security (Supabase / PostgreSQL)
-- Referensi: docs/prd.md v1.0 & docs/design.md Section 5

create type user_role as enum (
  'OWNER',
  'OPS_HEAD',
  'FINANCE_ADMIN',
  'SALES_B2B',
  'OPERATOR',
  'WAREHOUSE'
);

create type client_tier as enum ('A', 'B', 'C');
create type order_channel as enum ('B2B', 'MARKETPLACE');
create type order_status as enum (
  'DRAFT',
  'DESIGN_PENDING',
  'WAITING_DP',
  'READY_TO_PRINT',
  'IN_PRODUCTION',
  'PACKING',
  'SHIPPED',
  'COMPLETED'
);
create type invoice_status as enum ('UNPAID', 'PARTIAL', 'OVERDUE', 'PAID');
create type commission_status as enum ('PENDING_PAYMENT', 'ELIGIBLE', 'DISBURSED');
create type batch_status as enum ('QUEUED', 'PRINTING', 'DONE');

create table users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  name text not null,
  role user_role not null,
  warehouse_lane text check (warehouse_lane in ('A_MARKETPLACE', 'B_B2B')),
  created_at timestamptz not null default now()
);

create table clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text not null,
  whatsapp text not null,
  tier client_tier not null default 'B',
  credit_limit bigint not null default 0,
  is_blocked boolean not null default false,
  overdue_amount bigint not null default 0,
  overdue_days int not null default 0,
  promise_to_pay_date date,
  promise_note text,
  sales_id uuid references users(id),
  created_at timestamptz not null default now()
);

create table production_batches (
  id uuid primary key default gen_random_uuid(),
  batch_code text unique not null,
  batch_date date not null default current_date,
  machine_id text not null,
  cup_size text not null,
  ink_color text not null,
  total_qty int not null default 0,
  good_qty int not null default 0,
  defect_qty int not null default 0,
  operator_id uuid references users(id),
  status batch_status not null default 'QUEUED',
  created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  channel order_channel not null,
  client_id uuid references clients(id),
  customer_label text not null,
  cup_size text not null,
  ink_color text not null,
  qty int not null check (qty > 0),
  total_amount bigint not null check (total_amount >= 0),
  dp_amount bigint not null default 0,
  dp_paid_at timestamptz,
  status order_status not null default 'DESIGN_PENDING',
  batch_id uuid references production_batches(id),
  sla_deadline timestamptz not null,
  created_by uuid references users(id),
  created_at timestamptz not null default now()
);

create table design_approvals (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references orders(id) on delete cascade,
  token text unique not null,
  mockup_url text,
  cup_size text not null,
  ink_color text not null,
  print_position text not null default 'Depan 1 Sisi',
  revision_count int not null default 0,
  max_free_revisions int not null default 2,
  revision_note text,
  approved_at timestamptz,
  client_ip_or_signature text,
  is_locked boolean not null default false,
  override_surcharge_applied boolean not null default false
);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_code text unique not null,
  order_id uuid unique not null references orders(id) on delete cascade,
  client_id uuid references clients(id),
  amount bigint not null check (amount > 0),
  due_date date not null,
  paid_amount bigint not null default 0,
  paid_at timestamptz,
  status invoice_status not null default 'UNPAID'
);

create table commissions (
  id uuid primary key default gen_random_uuid(),
  sales_id uuid not null references users(id),
  invoice_id uuid unique not null references invoices(id) on delete cascade,
  amount bigint not null check (amount >= 0),
  status commission_status not null default 'PENDING_PAYMENT',
  disbursed_at timestamptz
);

create table inventory_items (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  name text not null,
  stock_qty int not null default 0,
  unit_cost bigint not null default 0,
  days_in_warehouse int not null default 0,
  is_slow_moving boolean generated always as (days_in_warehouse > 30) stored,
  promo_active boolean not null default false,
  promo_price bigint
);

create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  po_code text unique not null,
  supplier_name text not null,
  item_summary text not null,
  amount bigint not null check (amount > 0),
  requires_owner_approval boolean generated always as (amount > 5000000) stored,
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  requested_by uuid references users(id),
  decided_by uuid references users(id),
  created_at timestamptz not null default now()
);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_name text not null,
  actor_role user_role not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  before_value text,
  after_value text,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table clients enable row level security;
alter table orders enable row level security;
alter table design_approvals enable row level security;
alter table production_batches enable row level security;
alter table invoices enable row level security;
alter table commissions enable row level security;
alter table inventory_items enable row level security;
alter table purchase_orders enable row level security;
alter table audit_logs enable row level security;

-- Helper: extract role from JWT app_metadata
create or replace function auth_role() returns user_role language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role')::user_role, 'WAREHOUSE'::user_role);
$$;

-- RLS policies aligned with docs/design.md Section 5 matrix
create policy clients_select on clients for select using (
  auth_role() in ('OWNER', 'OPS_HEAD', 'FINANCE_ADMIN')
  or (auth_role() = 'SALES_B2B' and sales_id = auth.uid())
);

create policy clients_write on clients for all using (
  auth_role() in ('OWNER', 'FINANCE_ADMIN')
  or (auth_role() = 'SALES_B2B' and sales_id = auth.uid())
);

create policy orders_select on orders for select using (
  auth_role() in ('OWNER', 'OPS_HEAD', 'FINANCE_ADMIN', 'WAREHOUSE')
  or (auth_role() = 'SALES_B2B' and created_by = auth.uid())
  or (auth_role() = 'OPERATOR' and status in ('READY_TO_PRINT', 'IN_PRODUCTION'))
);

create policy design_select on design_approvals for select using (
  auth_role() in ('OWNER', 'OPS_HEAD', 'FINANCE_ADMIN', 'SALES_B2B')
  or (auth_role() = 'OPERATOR' and is_locked = true)
);

create policy batches_select on production_batches for select using (
  auth_role() in ('OWNER', 'OPS_HEAD', 'SALES_B2B', 'OPERATOR', 'WAREHOUSE')
);

create policy invoices_select on invoices for select using (
  auth_role() in ('OWNER', 'OPS_HEAD', 'FINANCE_ADMIN')
  or (
    auth_role() = 'SALES_B2B'
    and exists (select 1 from clients c where c.id = invoices.client_id and c.sales_id = auth.uid())
  )
);

create policy commissions_select on commissions for select using (
  auth_role() in ('OWNER', 'OPS_HEAD', 'FINANCE_ADMIN')
  or (auth_role() = 'SALES_B2B' and sales_id = auth.uid())
);

create policy inventory_select on inventory_items for select using (true);
create policy audit_select on audit_logs for select using (auth_role() in ('OWNER', 'OPS_HEAD', 'FINANCE_ADMIN'));
