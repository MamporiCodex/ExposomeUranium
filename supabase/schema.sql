-- ExposomeUranium cloud workspace persistence.
-- Run once in the Supabase SQL editor for project mlxypuqxadlwowtbvrot.
-- Tables are namespaced eu_ because the project is shared with other
-- Risk Exposome apps. Row Level Security restricts every row to its owner.

create table if not exists public.eu_workspaces (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  org_name   text,
  state      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.eu_workspaces enable row level security;

drop policy if exists eu_workspaces_select on public.eu_workspaces;
create policy eu_workspaces_select on public.eu_workspaces
  for select using (auth.uid() = user_id);

drop policy if exists eu_workspaces_insert on public.eu_workspaces;
create policy eu_workspaces_insert on public.eu_workspaces
  for insert with check (auth.uid() = user_id);

drop policy if exists eu_workspaces_update on public.eu_workspaces;
create policy eu_workspaces_update on public.eu_workspaces
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists eu_workspaces_delete on public.eu_workspaces;
create policy eu_workspaces_delete on public.eu_workspaces
  for delete using (auth.uid() = user_id);
