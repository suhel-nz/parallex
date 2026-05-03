update public.council_members
set provider = 'google'
where model like 'gemini-%'
  and provider <> 'google';

update public.council_members
set provider = 'anthropic'
where model like 'claude-%'
  and provider <> 'anthropic';

update public.council_members
set provider = 'openai'
where model like 'gpt-%'
  and provider <> 'openai';
