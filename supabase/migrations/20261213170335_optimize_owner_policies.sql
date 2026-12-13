drop policy if exists "Users manage their own label projects" on public.label_projects;
create policy "Users manage their own label projects" on public.label_projects
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage their own label templates" on public.label_templates;
create policy "Users manage their own label templates" on public.label_templates
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage their own printer profiles" on public.printer_profiles;
create policy "Users manage their own printer profiles" on public.printer_profiles
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
