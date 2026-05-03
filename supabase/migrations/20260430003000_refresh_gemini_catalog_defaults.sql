update public.council_members
set model = 'gemini-3.1-flash-lite-preview'
where provider = 'google'
  and model in ('gemini-2.0-flash', 'gemini-3-flash-preview', 'gemini-flash-latest');
