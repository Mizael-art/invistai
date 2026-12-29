-- Limites novos (dono, 28/12/2026), depois do aumento dos preços: Free 50 por dia; Pro 400 por dia e 1.600 por semana; Max 800 por dia e 4.000 por semana.
update public.subscription_plans p set credits_day = x.d, credits_week = x.w from (values ('free', 50, null::integer), ('pro', 400, 1600), ('max', 800, 4000)) x(id, d, w) where p.id = x.id;
