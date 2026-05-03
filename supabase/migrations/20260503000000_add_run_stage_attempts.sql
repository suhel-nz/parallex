create table if not exists public.run_stage_attempts (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.runs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  stage public.run_stage_name not null,
  status public.run_stage_status not null,
  council_member_id uuid references public.council_members(id) on delete set null,
  provider public.provider_name not null,
  model text not null,
  output_text text,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists run_stage_attempts_run_stage_created_idx
  on public.run_stage_attempts(run_id, stage, created_at desc);

create index if not exists run_stage_attempts_run_member_stage_created_idx
  on public.run_stage_attempts(run_id, council_member_id, stage, created_at desc);

alter table public.run_stage_attempts enable row level security;

create policy "Users manage own run stage attempts" on public.run_stage_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
