create extension if not exists pgcrypto;

create type public.council_role as enum ('refiner', 'executor', 'reviewer', 'synthesizer');
create type public.provider_name as enum ('openai', 'anthropic', 'google');
create type public.run_status as enum ('draft', 'refining', 'executing', 'reviewing', 'synthesizing', 'completed', 'failed');
create type public.run_stage_name as enum ('refinement', 'execution', 'review', 'synthesis');
create type public.run_stage_status as enum ('pending', 'running', 'completed', 'failed');

create table public.councils (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  refinement_enabled boolean not null default true,
  review_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.council_members (
  id uuid primary key default gen_random_uuid(),
  council_id uuid not null references public.councils(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.council_role not null,
  provider public.provider_name not null,
  model text not null,
  instructions text not null default '',
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.prompt_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  council_id uuid not null references public.councils(id) on delete cascade,
  starter_prompt text not null,
  refined_prompt text,
  status public.run_status not null default 'draft',
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.run_stages (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.runs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  stage public.run_stage_name not null,
  status public.run_stage_status not null default 'pending',
  started_at timestamptz,
  completed_at timestamptz,
  error_message text,
  unique (run_id, stage)
);

create table public.model_responses (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.runs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  council_member_id uuid references public.council_members(id) on delete set null,
  provider public.provider_name not null,
  model text not null,
  role public.council_role not null default 'executor',
  content text not null default '',
  error_message text,
  latency_ms integer,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.runs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider public.provider_name not null,
  model text not null,
  comparison text not null,
  strengths text[] not null default '{}',
  gaps text[] not null default '{}',
  recommendation text not null default '',
  created_at timestamptz not null default now()
);

create table public.syntheses (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.runs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider public.provider_name not null,
  model text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create table public.llm_calls (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.runs(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider public.provider_name not null,
  model text not null,
  role public.council_role not null,
  input_text text not null,
  output_text text,
  input_tokens integer,
  output_tokens integer,
  reasoning_tokens integer,
  estimated_cost_usd numeric(12, 8),
  latency_ms integer,
  finish_reason text,
  error_message text,
  created_at timestamptz not null default now()
);

create index councils_user_id_idx on public.councils(user_id);
create index council_members_council_id_idx on public.council_members(council_id);
create index runs_user_id_created_at_idx on public.runs(user_id, created_at desc);
create index run_stages_run_id_idx on public.run_stages(run_id);
create index model_responses_run_id_idx on public.model_responses(run_id);
create index llm_calls_user_id_created_at_idx on public.llm_calls(user_id, created_at desc);

alter table public.councils enable row level security;
alter table public.council_members enable row level security;
alter table public.prompt_templates enable row level security;
alter table public.runs enable row level security;
alter table public.run_stages enable row level security;
alter table public.model_responses enable row level security;
alter table public.reviews enable row level security;
alter table public.syntheses enable row level security;
alter table public.llm_calls enable row level security;

create policy "Users manage own councils" on public.councils for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own council members" on public.council_members for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own prompt templates" on public.prompt_templates for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own runs" on public.runs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own run stages" on public.run_stages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own model responses" on public.model_responses for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own reviews" on public.reviews for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own syntheses" on public.syntheses for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own llm calls" on public.llm_calls for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

