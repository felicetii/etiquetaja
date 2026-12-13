create extension if not exists pgcrypto;

create table if not exists public.label_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  document jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists label_projects_user_updated_idx on public.label_projects(user_id, updated_at desc);
alter table public.label_projects enable row level security;
drop policy if exists "Users manage their own label projects" on public.label_projects;
create policy "Users manage their own label projects" on public.label_projects
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.label_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  width_mm numeric(8,2) not null check (width_mm > 0),
  height_mm numeric(8,2) not null check (height_mm > 0),
  document jsonb not null,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists label_templates_user_updated_idx on public.label_templates(user_id, updated_at desc);
alter table public.label_templates enable row level security;
drop policy if exists "Users manage their own label templates" on public.label_templates;
create policy "Users manage their own label templates" on public.label_templates
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.printer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  manufacturer text not null,
  model text,
  settings jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists printer_profiles_user_idx on public.printer_profiles(user_id);
alter table public.printer_profiles enable row level security;
drop policy if exists "Users manage their own printer profiles" on public.printer_profiles;
create policy "Users manage their own printer profiles" on public.printer_profiles
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists label_projects_updated_at on public.label_projects;
create trigger label_projects_updated_at before update on public.label_projects for each row execute function public.set_updated_at();
drop trigger if exists label_templates_updated_at on public.label_templates;
create trigger label_templates_updated_at before update on public.label_templates for each row execute function public.set_updated_at();
drop trigger if exists printer_profiles_updated_at on public.printer_profiles;
create trigger printer_profiles_updated_at before update on public.printer_profiles for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.label_projects to authenticated;
grant select, insert, update, delete on public.label_templates to authenticated;
grant select, insert, update, delete on public.printer_profiles to authenticated;
