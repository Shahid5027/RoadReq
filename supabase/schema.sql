-- ROADRESQ x CHARGEHOP Production Schema for Supabase (PostgreSQL)
-- Run this in Supabase SQL Editor.

create table if not exists public.roadresq_state (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.users (
  id text primary key,
  email text unique not null,
  password_hash text not null default '',
  name text not null,
  phone text not null,
  role text not null check (role in ('customer', 'provider', 'admin')),
  reset_token_hash text,
  reset_token_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_users_role on public.users(role);

create table if not exists public.customer_profiles (
  user_id text primary key references public.users(id) on delete cascade,
  default_area text not null,
  default_address text not null,
  lat double precision not null,
  lng double precision not null
);

create table if not exists public.customer_saved_addresses (
  id text primary key,
  user_id text not null references public.users(id) on delete cascade,
  label text not null,
  area_name text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  source text not null check (source in ('GPS', 'MAP_PIN', 'MANUAL')),
  is_default boolean not null default false
);

create table if not exists public.provider_profiles (
  id text primary key,
  user_id text unique not null references public.users(id) on delete cascade,
  full_name text not null,
  phone text not null,
  business_name text not null,
  provider_types jsonb not null default '[]'::jsonb,
  services jsonb not null default '[]'::jsonb,
  service_radius_km double precision not null default 15,
  operating_hours jsonb not null default '{}'::jsonb,
  capabilities jsonb not null default '{}'::jsonb,
  is_online boolean not null default true,
  is_suspended boolean not null default false,
  max_active_jobs integer not null default 3,
  approval_status text not null default 'PENDING'
    check (approval_status in ('PENDING', 'APPROVED', 'REJECTED')),
  identity_verification_status text not null default 'SUBMITTED',
  created_at timestamptz not null default now()
);

create index if not exists idx_provider_status
  on public.provider_profiles(approval_status, is_online, is_suspended);

create table if not exists public.charging_stations (
  id text primary key,
  operator_provider_id text not null references public.provider_profiles(id) on delete cascade,
  name text not null,
  area_name text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  connectors jsonb not null default '[]'::jsonb,
  status text not null default 'AVAILABLE'
    check (status in ('AVAILABLE', 'BUSY', 'OFFLINE')),
  updated_at timestamptz not null default now()
);

create table if not exists public.incidents (
  id text primary key,
  reference_code text unique not null,
  customer_id text not null references public.users(id) on delete cascade,
  title text not null,
  description text not null,
  urgency text not null check (urgency in ('STANDARD', 'HIGH', 'CRITICAL')),
  status text not null,
  area_name text not null,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_incidents_customer
  on public.incidents(customer_id, created_at desc);

create table if not exists public.service_dispatches (
  id text primary key,
  incident_id text not null references public.incidents(id) on delete cascade,
  service_id text not null,
  division text not null check (division in ('ROADRESQ', 'CHARGEHOP')),
  status text not null,
  assigned_provider_id text references public.provider_profiles(id),
  eta_minutes integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_dispatches_provider
  on public.service_dispatches(assigned_provider_id, status);

create table if not exists public.payment_records (
  id text primary key,
  incident_id text unique not null references public.incidents(id) on delete cascade,
  customer_id text not null references public.users(id),
  amount_inr integer not null,
  method text not null,
  status text not null,
  transaction_ref text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.disputes (
  id text primary key,
  incident_id text unique not null references public.incidents(id) on delete cascade,
  opened_by_user_id text not null references public.users(id),
  reason text not null,
  status text not null,
  resolution_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id text primary key,
  user_id text not null references public.users(id) on delete cascade,
  title text not null,
  message text not null,
  incident_id text,
  dispatch_id text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.roadresq_state enable row level security;
alter table public.users enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.customer_saved_addresses enable row level security;
alter table public.provider_profiles enable row level security;
alter table public.charging_stations enable row level security;
alter table public.incidents enable row level security;
alter table public.service_dispatches enable row level security;
alter table public.payment_records enable row level security;
alter table public.disputes enable row level security;
alter table public.notifications enable row level security;
