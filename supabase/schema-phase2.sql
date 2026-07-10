-- ExposomeUranium phase 2: normalized, RBAC-protected, evidence-anchored schema.
-- Run once in the Supabase SQL editor for project mlxypuqxadlwowtbvrot.
-- Namespaced eu_ because the project is shared with other Risk Exposome apps.
-- This is additive to phase 1 (eu_workspaces) and provides the audit-grade,
-- per-worker, Hedera-anchorable data model.

-- ------------------------------------------------------------------ orgs + RBAC
create table if not exists public.eu_orgs (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  country    text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create table if not exists public.eu_org_members (
  org_id  uuid references public.eu_orgs (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  role    text not null default 'viewer'
          check (role in ('owner', 'rpo', 'hygienist', 'physician', 'viewer')),
  primary key (org_id, user_id)
);

-- SECURITY DEFINER helpers avoid recursive RLS when policies query membership.
create or replace function public.eu_is_member(target_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.eu_org_members m
    where m.org_id = target_org and m.user_id = auth.uid()
  );
$$;

create or replace function public.eu_can_write(target_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.eu_org_members m
    where m.org_id = target_org and m.user_id = auth.uid()
      and m.role in ('owner', 'rpo', 'hygienist')
  );
$$;

-- Bootstrap: return the caller's org, creating one (owner membership) on first
-- use. SECURITY DEFINER so the first membership row can be written before the
-- caller is a member. Called by the app on sign-in.
create or replace function public.eu_bootstrap_org(org_name text default 'My Organisation')
returns uuid language plpgsql security definer set search_path = public as $$
declare existing uuid; new_org uuid;
begin
  select org_id into existing
  from public.eu_org_members where user_id = auth.uid() limit 1;
  if existing is not null then return existing; end if;

  insert into public.eu_orgs (name, created_by)
  values (coalesce(nullif(org_name, ''), 'My Organisation'), auth.uid())
  returning id into new_org;

  insert into public.eu_org_members (org_id, user_id, role)
  values (new_org, auth.uid(), 'owner');

  return new_org;
end $$;

grant execute on function public.eu_bootstrap_org(text) to authenticated;

-- ------------------------------------------------------------------ workers
create table if not exists public.eu_workers (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.eu_orgs (id) on delete cascade,
  employee_no    text,
  display_name   text,
  seg            text,
  classification text,
  created_at     timestamptz not null default now()
);

-- ------------------------------------------------------------------ exposure
create table if not exists public.eu_exposure_records (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.eu_orgs (id) on delete cascade,
  worker_id    uuid references public.eu_workers (id) on delete set null,
  cohort       text,
  area         text,
  agent        text,
  result_text  text,
  result_value numeric,
  limit_text   text,
  limit_value  numeric,
  status       text,
  owner        text,
  basis        text,
  sampled_at   date,
  content_hash text,
  created_by   uuid references auth.users (id),
  created_at   timestamptz not null default now()
);

-- ------------------------------------------------------------------ dose
create table if not exists public.eu_dose_records (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.eu_orgs (id) on delete cascade,
  worker_id     uuid references public.eu_workers (id) on delete set null,
  worker_label  text,
  period        text,
  external_msv  numeric,
  internal_msv  numeric,
  total_msv     numeric,
  content_hash  text,
  created_by    uuid references auth.users (id),
  created_at    timestamptz not null default now()
);

-- ------------------------------------------------------------------ actions
create table if not exists public.eu_actions (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.eu_orgs (id) on delete cascade,
  title       text,
  owner       text,
  due         text,
  severity    text,
  linked_area text,
  status      text default 'Open',
  created_at  timestamptz not null default now()
);

-- --------------------------------------------------- evidence (per-user + org)
create table if not exists public.eu_evidence (
  user_id             uuid references auth.users (id) on delete cascade,
  org_id              uuid references public.eu_orgs (id) on delete cascade,
  root_hash           text not null,
  record_count        integer not null default 0,
  algo                text not null default 'sha-256',
  status              text not null default 'pending'
                      check (status in ('pending', 'anchored', 'failed')),
  hedera_network      text default 'testnet',
  hedera_topic_id     text,
  hedera_sequence     bigint,
  consensus_timestamp text,
  tx_id               text,
  sealed_by           uuid references auth.users (id),
  sealed_at           timestamptz not null default now(),
  primary key (user_id)
);

-- ------------------------------------------------------------------ RLS
alter table public.eu_orgs             enable row level security;
alter table public.eu_org_members      enable row level security;
alter table public.eu_workers          enable row level security;
alter table public.eu_exposure_records enable row level security;
alter table public.eu_dose_records     enable row level security;
alter table public.eu_actions          enable row level security;
alter table public.eu_evidence         enable row level security;

-- orgs: members can read; any authenticated user can create an org
drop policy if exists eu_orgs_select on public.eu_orgs;
create policy eu_orgs_select on public.eu_orgs
  for select using (public.eu_is_member(id));
drop policy if exists eu_orgs_insert on public.eu_orgs;
create policy eu_orgs_insert on public.eu_orgs
  for insert with check (auth.uid() = created_by);

-- membership: a user sees their own membership rows
drop policy if exists eu_members_select on public.eu_org_members;
create policy eu_members_select on public.eu_org_members
  for select using (user_id = auth.uid() or public.eu_is_member(org_id));
drop policy if exists eu_members_write on public.eu_org_members;
create policy eu_members_write on public.eu_org_members
  for all using (public.eu_can_write(org_id)) with check (public.eu_can_write(org_id));

-- generic org-scoped tables: read = member, write = owner/rpo/hygienist
do $$
declare t text;
begin
  foreach t in array array[
    'eu_workers', 'eu_exposure_records', 'eu_dose_records', 'eu_actions'
  ] loop
    execute format('drop policy if exists %I_select on public.%I;', t, t);
    execute format(
      'create policy %I_select on public.%I for select using (public.eu_is_member(org_id));',
      t, t);
    execute format('drop policy if exists %I_write on public.%I;', t, t);
    execute format(
      'create policy %I_write on public.%I for all using (public.eu_can_write(org_id)) with check (public.eu_can_write(org_id));',
      t, t);
  end loop;
end $$;

-- evidence: owner of the row (per-user seals) plus org members when org set
drop policy if exists eu_evidence_select on public.eu_evidence;
create policy eu_evidence_select on public.eu_evidence
  for select using (user_id = auth.uid() or (org_id is not null and public.eu_is_member(org_id)));
drop policy if exists eu_evidence_write on public.eu_evidence;
create policy eu_evidence_write on public.eu_evidence
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
