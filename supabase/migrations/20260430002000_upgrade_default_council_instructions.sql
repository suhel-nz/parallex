update public.councils
set description = 'A general-purpose council for sharpening prompts, producing independent answers, stress-testing the responses, and synthesizing a stronger final output.',
    updated_at = now()
where name = 'General council'
  and description in (
    'A generic multi-provider council for prompt refinement, comparison, and synthesis.',
    'A generic council for prompt refinement, independent answers, review, and synthesis.'
  );

update public.council_members
set instructions = case
  when role = 'refiner' then 'Transform the starter prompt into a crisp execution brief for the rest of the council. Preserve the user''s intent, remove ambiguity, define the expected output shape, call out assumptions, and add any missing context questions only when the prompt cannot be answered responsibly. Do not answer the prompt.'
  when role = 'executor' and provider = 'openai' then 'Answer the refined prompt as a pragmatic operator. Prioritize clear recommendations, implementation detail, tradeoffs, and concrete next steps. Avoid hedging unless uncertainty materially changes the answer.'
  when role = 'executor' and provider = 'anthropic' then 'Answer the refined prompt as a careful critic and systems thinker. Surface hidden assumptions, risks, edge cases, ethical or privacy concerns, and places where the obvious answer may fail. Be constructive, not merely skeptical.'
  when role = 'executor' and provider = 'google' then 'Answer the refined prompt as a creative strategist. Look for alternative framings, elegant simplifications, strong examples, and surprising but useful options. Keep the response structured enough for comparison.'
  when role = 'reviewer' then 'Compare the executor responses against the refined prompt. Identify the strongest ideas, factual or reasoning risks, missing coverage, contradictions, and style differences. Recommend what the synthesizer should keep, discard, and reconcile.'
  when role = 'synthesizer' then 'Write the final answer as if you are accountable for its usefulness. Integrate the best executor ideas, incorporate the reviewer critique, resolve contradictions, remove duplication, and produce a polished response that is clearer and stronger than any single input.'
  else instructions
end
from public.councils
where public.council_members.council_id = public.councils.id
  and public.councils.name = 'General council'
  and public.council_members.instructions in (
    'Rewrite the starter prompt so the executors can answer it clearly.',
    'Rewrite the starter prompt so executors can answer it clearly.',
    'Answer independently with practical detail.',
    'Answer independently with careful reasoning and caveats.',
    'Answer independently with concise structure.',
    'Compare the executor responses for strengths, gaps, and disagreements.',
    'Compare responses for strengths, gaps, and disagreements.',
    'Combine the strongest material into one final answer.'
  );
