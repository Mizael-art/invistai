-- Cotas antigas de mensagem e análise: trocadas pelos créditos (45). Aplicar só depois do app novo no ar.
drop function if exists public.ai_quota(), public.ai_try_consume(), public.ai_analysis_quota(), public.ai_analysis_try_consume(), public.ai_release(text);
