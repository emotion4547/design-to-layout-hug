alter table public.products add column if not exists tilda_uid text;
alter table public.products add column if not exists tilda_gallery_hash text;
create unique index if not exists products_tilda_uid_idx on public.products (tilda_uid);
