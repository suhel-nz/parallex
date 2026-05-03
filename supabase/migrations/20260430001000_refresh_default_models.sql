update public.council_members
set model = case model
  when 'gpt-4.1-mini' then 'gpt-5.4-mini'
  when 'claude-3-5-haiku-latest' then 'claude-sonnet-4-6'
  when 'gemini-2.0-flash' then 'gemini-3-flash-preview'
  else model
end
where model in ('gpt-4.1-mini', 'claude-3-5-haiku-latest', 'gemini-2.0-flash');
