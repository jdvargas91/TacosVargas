-- URL pública estable por producto. El id sigue siendo la clave del pedido.

alter table public.products
  add column if not exists slug text,
  add column if not exists slug_aliases text[] not null default '{}';

update public.products set slug = 'camaron-capeado' where id = 'a1a1a1a1-0001-4000-8000-000000000001';
update public.products set slug = 'pescado-empanizado' where id = 'a1a1a1a1-0001-4000-8000-000000000002';
update public.products set slug = 'bistec-de-arrachera' where id = 'a1a1a1a1-0001-4000-8000-000000000003';
update public.products set slug = 'adobada-de-cerdo' where id = 'a1a1a1a1-0001-4000-8000-000000000004';
update public.products set slug = 'barbacoa' where id = 'a1a1a1a1-0001-4000-8000-000000000005';
update public.products set slug = 'chicharron-prensado' where id = 'a1a1a1a1-0001-4000-8000-000000000006';
update public.products set slug = 'carnitas-de-puerco' where id = 'a1a1a1a1-0001-4000-8000-000000000007';
update public.products set slug = 'huevo-a-la-mexicana' where id = 'a1a1a1a1-0001-4000-8000-000000000008';
update public.products set slug = 'aguas-chicas' where id = 'a1a1a1a1-0001-4000-8000-000000000010';
update public.products set slug = 'aguas-grandes' where id = 'a1a1a1a1-0001-4000-8000-000000000011';
update public.products set slug = 'coca-cola-de-vidrio' where id = 'a1a1a1a1-0001-4000-8000-000000000012';
update public.products set slug = 'coca-cola' where id = 'a1a1a1a1-0001-4000-8000-000000000013';

update public.products
set slug = trim(both '-' from regexp_replace(
  translate(lower(name), 'áéíóúüñ', 'aeiouun'),
  '[^a-z0-9]+',
  '-',
  'g'
))
where slug is null or slug = '';

update public.products
set slug = 'producto-' || left(id::text, 8)
where slug is null or slug = '';

with ranked as (
  select id, row_number() over (partition by slug order by sort_order, id) as n
  from public.products
)
update public.products as product
set slug = product.slug || '-' || ranked.n::text
from ranked
where product.id = ranked.id
  and ranked.n > 1;

create unique index if not exists products_slug_key on public.products (slug);
