create table if not exists public.label_productions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid null references public.label_templates(id) on delete set null,
  template_name text not null,
  template_version integer not null default 1 check (template_version > 0),
  row_count integer not null default 0 check (row_count >= 0),
  label_count integer not null default 0 check (label_count >= 0),
  rule text not null check (rule in ('per-row', 'per-group', 'per-operation')),
  source_file text,
  data_snapshot jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists label_productions_user_created_idx
  on public.label_productions(user_id, created_at desc);

alter table public.label_productions enable row level security;

drop policy if exists "Users manage their own label productions" on public.label_productions;
create policy "Users manage their own label productions"
  on public.label_productions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.label_productions to authenticated;
