with first_user as (
  select id as user_id from auth.users order by created_at asc limit 1
), inserted_council as (
  insert into public.councils (user_id, name, description, refinement_enabled, review_enabled)
  select user_id, 'General council', 'A general-purpose council for sharpening prompts, producing independent answers, stress-testing the responses, and synthesizing a stronger final output.', true, true
  from first_user
  returning id, user_id
)
insert into public.council_members (council_id, user_id, role, provider, model, instructions, enabled)
select id, user_id, role::public.council_role, provider::public.provider_name, model, instructions, true
from inserted_council
cross join (
  values
    ('refiner', 'google', 'gemini-3-flash-preview', 'Transform the starter prompt into a crisp execution brief for the rest of the council. Preserve the user''s intent, remove ambiguity, define the expected output shape, call out assumptions, and add any missing context questions only when the prompt cannot be answered responsibly. Do not answer the prompt.'),
    ('executor', 'openai', 'gpt-5.4-mini', 'Answer the refined prompt as a pragmatic operator. Prioritize clear recommendations, implementation detail, tradeoffs, and concrete next steps. Avoid hedging unless uncertainty materially changes the answer.'),
    ('executor', 'anthropic', 'claude-sonnet-4-6', 'Answer the refined prompt as a careful critic and systems thinker. Surface hidden assumptions, risks, edge cases, ethical or privacy concerns, and places where the obvious answer may fail. Be constructive, not merely skeptical.'),
    ('executor', 'google', 'gemini-3-flash-preview', 'Answer the refined prompt as a creative strategist. Look for alternative framings, elegant simplifications, strong examples, and surprising but useful options. Keep the response structured enough for comparison.'),
    ('reviewer', 'anthropic', 'claude-sonnet-4-6', 'Compare the executor responses against the refined prompt. Identify the strongest ideas, factual or reasoning risks, missing coverage, contradictions, and style differences. Recommend what the synthesizer should keep, discard, and reconcile.'),
    ('synthesizer', 'openai', 'gpt-5.4-mini', 'Write the final answer as if you are accountable for its usefulness. Integrate the best executor ideas, incorporate the reviewer critique, resolve contradictions, remove duplication, and produce a polished response that is clearer and stronger than any single input.')
) as defaults(role, provider, model, instructions);
