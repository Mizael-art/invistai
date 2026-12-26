-- A IA lê tudo o que está em Admin → Treinar IA em toda chamada: instruções, exemplos e o texto inteiro dos documentos ativos.
create or replace function public.ai_kb_all(secret text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return public.ai_training_config(secret) || jsonb_build_object('all', coalesce((select jsonb_agg(jsonb_build_object('title', d.title, 'content', (select string_agg(c.content, E'\n\n' order by c.idx) from public.ai_knowledge_chunks c where c.doc_id = d.id)) order by d.created_at) from public.ai_knowledge d where d.active), '[]'::jsonb));
end $$;
revoke execute on function public.ai_kb_all(text) from public, anon, authenticated;
grant execute on function public.ai_kb_all(text) to anon, authenticated;
