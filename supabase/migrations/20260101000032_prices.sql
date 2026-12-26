-- Novos preços (dez/2026): PRO R$ 39,90 e MAX R$ 79,90 por mês. Plano anual (R$ 299 / R$ 599) é cobrado por preço anual próprio na Stripe.
update public.subscription_plans set price_cents = 3990 where id = 'pro';
update public.subscription_plans set price_cents = 7990 where id = 'max';
