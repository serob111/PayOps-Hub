-- Extensions
create extension if not exists pgcrypto;

-- Enums
do $$
begin
  if not exists (select 1 from pg_type where typname = 'org_role') then
    create type org_role as enum ('owner', 'admin', 'member');
  end if;
  if not exists (select 1 from pg_type where typname = 'message_channel') then
    create type message_channel as enum ('sms', 'email');
  end if;
  if not exists (select 1 from pg_type where typname = 'message_status') then
    create type message_status as enum ('queued', 'sent', 'failed');
  end if;
end $$;

-- Tables
create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text unique,
  full_name text,
  created_at timestamptz not null default now()
);

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles (id) on delete restrict,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists organization_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  role org_role not null default 'member',
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);

create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations (id) on delete cascade,
  name text not null,
  phone_e164 text,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists payment_accounts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations (id) on delete cascade,
  provider text not null,
  external_account_id text not null,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations (id) on delete cascade,
  contact_id uuid references contacts (id) on delete set null,
  channel message_channel not null,
  status message_status not null default 'queued',
  provider_message_id text,
  payload_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations (id) on delete cascade,
  key_hash text not null,
  label text not null,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists api_keys_key_hash_unique on api_keys (key_hash);

create table if not exists secrets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations (id) on delete cascade,
  type text not null,
  encrypted_value text not null,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists organization_members_org_id_idx on organization_members (org_id);
create index if not exists organization_members_user_id_idx on organization_members (user_id);

create index if not exists contacts_org_id_idx on contacts (org_id);
create index if not exists contacts_created_at_idx on contacts (created_at);

create index if not exists payment_accounts_org_id_idx on payment_accounts (org_id);
create index if not exists payment_accounts_created_at_idx on payment_accounts (created_at);

create index if not exists messages_org_id_idx on messages (org_id);
create index if not exists messages_created_at_idx on messages (created_at);

create index if not exists api_keys_org_id_idx on api_keys (org_id);
create index if not exists api_keys_created_at_idx on api_keys (created_at);

create index if not exists secrets_org_id_idx on secrets (org_id);
create index if not exists secrets_created_at_idx on secrets (created_at);

-- Helper functions
create or replace function is_org_member(p_org_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from organization_members m
    where m.org_id = p_org_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function is_org_admin(p_org_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from organization_members m
    where m.org_id = p_org_id
      and m.user_id = auth.uid()
      and m.role in ('owner', 'admin')
  );
$$;

-- RLS
alter table profiles enable row level security;
alter table organizations enable row level security;
alter table organization_members enable row level security;
alter table contacts enable row level security;
alter table payment_accounts enable row level security;
alter table messages enable row level security;
alter table api_keys enable row level security;
alter table secrets enable row level security;

-- Profiles policies
create policy "profiles_select_own"
  on profiles for select
  using (id = auth.uid());

create policy "profiles_update_own"
  on profiles for update
  using (id = auth.uid());

-- Organizations policies
create policy "orgs_select_member"
  on organizations for select
  using (is_org_member(id));

create policy "orgs_insert_owner"
  on organizations for insert
  with check (owner_id = auth.uid());

create policy "orgs_update_owner"
  on organizations for update
  using (owner_id = auth.uid());

-- Organization members policies
create policy "org_members_select_member"
  on organization_members for select
  using (is_org_member(org_id));

create policy "org_members_insert_admin"
  on organization_members for insert
  with check (is_org_admin(org_id));

create policy "org_members_update_admin"
  on organization_members for update
  using (is_org_admin(org_id));

create policy "org_members_delete_admin"
  on organization_members for delete
  using (is_org_admin(org_id));

-- Contacts policies
create policy "contacts_crud_member"
  on contacts for all
  using (is_org_member(org_id))
  with check (is_org_member(org_id));

-- Payment accounts policies
create policy "payment_accounts_crud_member"
  on payment_accounts for all
  using (is_org_member(org_id))
  with check (is_org_member(org_id));

-- Messages policies
create policy "messages_crud_member"
  on messages for all
  using (is_org_member(org_id))
  with check (is_org_member(org_id));

-- API keys policies (admins only)
create policy "api_keys_crud_admin"
  on api_keys for all
  using (is_org_admin(org_id))
  with check (is_org_admin(org_id));

-- Secrets policies (admins only)
create policy "secrets_crud_admin"
  on secrets for all
  using (is_org_admin(org_id))
  with check (is_org_admin(org_id));

-- Prevent reading encrypted_value from authenticated users
revoke select on secrets from anon, authenticated;
grant insert, update, delete on secrets to authenticated;
grant select on secrets to authenticated;
revoke select (encrypted_value) on secrets from authenticated;
grant select on secrets to service_role;
grant select (encrypted_value) on secrets to service_role;

-- Profile auto-create on sign up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
