alter type public.run_status add value if not exists 'awaiting_refinement';
alter type public.run_status add value if not exists 'awaiting_review';
alter type public.run_status add value if not exists 'awaiting_synthesis';

alter table public.runs
  add column if not exists refined_prompt_approved_at timestamptz,
  add column if not exists review_instructions text not null default '',
  add column if not exists synthesis_instructions text not null default '';
