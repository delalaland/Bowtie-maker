-- BowTie Studio initial schema (PostgreSQL / Supabase)
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  organization text,
  created_at timestamptz not null default now()
);

create table public.bowtie_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'draft' check (status in ('draft','in_review','approved','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bowtie_elements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.bowtie_projects(id) on delete cascade,
  element_type text not null check (element_type in (
    'hazard','threat','preventive_barrier','top_event',
    'mitigative_barrier','consequence','escalation_factor',
    'escalation_factor_control'
  )),
  title text not null,
  description text,
  position_x double precision not null default 0,
  position_y double precision not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.bowtie_connections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.bowtie_projects(id) on delete cascade,
  source_element_id uuid not null references public.bowtie_elements(id) on delete cascade,
  target_element_id uuid not null references public.bowtie_elements(id) on delete cascade,
  label text,
  created_at timestamptz not null default now(),
  constraint no_self_connection check (source_element_id <> target_element_id)
);

create table public.project_members (
  project_id uuid not null references public.bowtie_projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner','editor','viewer')),
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create table public.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.bowtie_projects(id) on delete cascade,
  version_number integer not null,
  snapshot jsonb not null,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(project_id, version_number)
);

create index bowtie_projects_owner_idx on public.bowtie_projects(owner_id);
create index bowtie_elements_project_idx on public.bowtie_elements(project_id);
create index bowtie_connections_project_idx on public.bowtie_connections(project_id);

-- Enable RLS before exposing these tables through Supabase APIs.
alter table public.profiles enable row level security;
alter table public.bowtie_projects enable row level security;
alter table public.bowtie_elements enable row level security;
alter table public.bowtie_connections enable row level security;
alter table public.project_members enable row level security;
alter table public.project_versions enable row level security;

-- Initial owner-only policies. Collaboration policies can be added in the next stage.
create policy "Users can view own profile" on public.profiles
for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
for update using (auth.uid() = id);

create policy "Owners can manage own projects" on public.bowtie_projects
for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "Owners can manage project elements" on public.bowtie_elements
for all using (
  exists (select 1 from public.bowtie_projects p where p.id = project_id and p.owner_id = auth.uid())
) with check (
  exists (select 1 from public.bowtie_projects p where p.id = project_id and p.owner_id = auth.uid())
);

create policy "Owners can manage project connections" on public.bowtie_connections
for all using (
  exists (select 1 from public.bowtie_projects p where p.id = project_id and p.owner_id = auth.uid())
) with check (
  exists (select 1 from public.bowtie_projects p where p.id = project_id and p.owner_id = auth.uid())
);

create policy "Owners can manage project members" on public.project_members
for all using (
  exists (select 1 from public.bowtie_projects p where p.id = project_id and p.owner_id = auth.uid())
) with check (
  exists (select 1 from public.bowtie_projects p where p.id = project_id and p.owner_id = auth.uid())
);

create policy "Owners can manage project versions" on public.project_versions
for all using (
  exists (select 1 from public.bowtie_projects p where p.id = project_id and p.owner_id = auth.uid())
) with check (
  exists (select 1 from public.bowtie_projects p where p.id = project_id and p.owner_id = auth.uid())
);
