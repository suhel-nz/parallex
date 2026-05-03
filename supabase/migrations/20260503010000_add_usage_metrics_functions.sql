create or replace function public.usage_overview(p_user_id uuid default auth.uid())
returns table(total_calls bigint, total_spend numeric)
language sql
security invoker
set search_path = public
as $$
  select
    count(*)::bigint as total_calls,
    coalesce(sum(coalesce(estimated_cost_usd, 0)), 0)::numeric as total_spend
  from public.llm_calls
  where user_id = p_user_id;
$$;

create or replace function public.usage_by_provider_model(p_user_id uuid default auth.uid())
returns table(
  provider public.provider_name,
  model text,
  calls bigint,
  spend numeric,
  median_latency_ms numeric
)
language sql
security invoker
set search_path = public
as $$
  select
    provider,
    model,
    count(*)::bigint as calls,
    coalesce(sum(coalesce(estimated_cost_usd, 0)), 0)::numeric as spend,
    percentile_cont(0.5) within group (order by latency_ms)
      filter (where latency_ms is not null)::numeric as median_latency_ms
  from public.llm_calls
  where user_id = p_user_id
  group by provider, model
  order by spend desc, calls desc;
$$;

grant execute on function public.usage_overview(uuid) to authenticated;
grant execute on function public.usage_by_provider_model(uuid) to authenticated;
