-- Stop-loss opcional nas ordens manuais (o usuário escolhe usar TP/SL). Sem stop, o risco considerado é a margem inteira.
alter table public.broker_orders alter column stop_loss drop not null;
