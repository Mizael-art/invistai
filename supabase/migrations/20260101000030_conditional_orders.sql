-- Ordem condicional (dispara a mercado quando o preço cruza o gatilho) no registro de ordens.
alter table public.broker_orders drop constraint if exists broker_orders_order_type_check;
alter table public.broker_orders add constraint broker_orders_order_type_check check (order_type in ('market','limit','conditional'));
