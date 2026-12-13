alter table public.label_productions
  add column if not exists design_snapshot jsonb;

comment on column public.label_productions.design_snapshot is
  'Immutable template design and print layout captured when a production batch is created; NULL for historical batches created before snapshot support.';
