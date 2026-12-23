alter table public.orders add column if not exists direct_campaign varchar(32);
comment on column public.orders.direct_campaign is 'Campaign label from a tagged Yandex Direct entry in the current page session. Not a verified sale.';
notify pgrst, 'reload schema';
