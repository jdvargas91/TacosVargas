-- Aguas por tamaño (chica/grande) con sabores opcionales.
-- Antes: un producto por sabor + sizes chica/grande.
-- Ahora: productos "Aguas chicas" / "Aguas grandes"; el sabor no cambia el precio.

-- Aguas chicas (reutiliza id Jamaica)
update public.products set
  name = 'Aguas chicas',
  description = 'Vaso chico de agua fresca. Elige el sabor al pedir.',
  long_description = 'Agua fresca en vaso chico, bien fría. Jamaica, piña, limón con chía, pepino limón o carambola limón: eliges el sabor en la ficha; el precio es el del vaso.',
  ingredients = array['Jamaica', 'Piña', 'Limón con chía', 'Pepino limón', 'Carambola limón'],
  allergens = '{}',
  serving = 'Vaso chico',
  weight_grams = null,
  price_cents = 2200,
  image_url = '/products/aguas_chicas.webp',
  sizes = null,
  sort_order = 10,
  archived = false,
  updated_at = now()
where id = 'a1a1a1a1-0001-4000-8000-000000000010';

-- Aguas grandes (reutiliza id Piña)
update public.products set
  name = 'Aguas grandes',
  description = 'Vaso grande de agua fresca. Elige el sabor al pedir.',
  long_description = 'Agua fresca en vaso grande, para cuando el calor de Manzanillo ya aprieta. Mismos sabores que la chica; eliges el sabor en la ficha y el precio es el del vaso grande.',
  ingredients = array['Jamaica', 'Piña', 'Limón con chía', 'Pepino limón', 'Carambola limón'],
  allergens = '{}',
  serving = 'Vaso grande',
  weight_grams = null,
  price_cents = 3800,
  image_url = '/products/aguas_grandes.webp',
  sizes = null,
  sort_order = 11,
  archived = false,
  updated_at = now()
where id = 'a1a1a1a1-0001-4000-8000-000000000011';

-- Sabores sueltos ya no son productos
update public.products
set archived = true, sizes = null, updated_at = now()
where id in (
  'a1a1a1a1-0001-4000-8000-000000000014',
  'a1a1a1a1-0001-4000-8000-000000000015',
  'a1a1a1a1-0001-4000-8000-000000000016'
);

-- place_order: precio fijo del producto; sabor opcional (web); size legacy si aún existe
create or replace function private.place_order(
  p_customer_name text,
  p_phone text,
  p_delivery_address jsonb,
  p_items jsonb,
  p_notes text,
  p_fulfillment text default 'pickup',
  p_payment_proof_url text default null,
  p_payment_method text default 'presencial'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  line jsonb;
  qty integer;
  prod public.products%rowtype;
  built_items jsonb := '[]'::jsonb;
  total integer := 0;
  new_stock integer;
  new_id uuid;
  new_number bigint;
  pm text;
  proof text;
  tortillas integer;
  size_id text;
  flavor text;
  unit_price integer;
  size_label text;
  display_name text;
  size_row jsonb;
begin
  uid := auth.uid();
  if uid is null then
    raise exception 'Debes iniciar sesión para pedir';
  end if;

  if p_customer_name is null or length(trim(p_customer_name)) < 2 then
    raise exception 'El nombre es obligatorio';
  end if;

  pm := lower(trim(coalesce(p_payment_method, 'presencial')));
  if pm in ('tarjeta', 'transferencia', 'transfer') then
    pm := 'tarjeta';
  else
    pm := 'presencial';
  end if;

  proof := nullif(trim(coalesce(p_payment_proof_url, '')), '');
  if pm = 'tarjeta' and proof is null then
    raise exception 'Sube el comprobante de transferencia';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;

  for line in select * from jsonb_array_elements(p_items)
  loop
    qty := coalesce((line->>'qty')::integer, 0);
    if qty < 1 then
      continue;
    end if;

    select * into prod
    from public.products
    where id = (line->>'id')::uuid
      and coalesce(archived, false) = false
    for update;

    if not found then
      raise exception 'Un producto del pedido ya no existe';
    end if;

    if prod.sold_out or prod.stock < qty then
      raise exception '% no tiene suficientes porciones', prod.name;
    end if;

    new_stock := prod.stock - qty;
    update public.products
    set
      stock = new_stock,
      sold_out = case when new_stock = 0 then true else sold_out end,
      updated_at = now()
    where id = prod.id;

    size_id := nullif(trim(coalesce(line->>'size', '')), '');
    flavor := nullif(trim(coalesce(line->>'flavor', '')), '');
    unit_price := prod.price_cents;
    size_label := null;
    display_name := prod.name;

    -- Legacy: si el producto aún tiene sizes, respeta el precio del tamaño
    if size_id is not null and prod.sizes is not null and jsonb_typeof(prod.sizes) = 'array' then
      select s into size_row
      from jsonb_array_elements(prod.sizes) as s
      where s->>'id' = size_id
      limit 1;
      if size_row is not null then
        unit_price := coalesce((size_row->>'priceCents')::integer, (size_row->>'price_cents')::integer, prod.price_cents);
        size_label := coalesce(size_row->>'label', size_id);
        display_name := prod.name || ' · ' || size_label;
      end if;
    elsif flavor is not null then
      display_name := prod.name || ' · ' || flavor;
    end if;

    total := total + (unit_price * qty);

    tortillas := case
      when prod.kind = 'taco' then
        case when coalesce((line->>'tortillas')::integer, 2) = 1 then 1 else 2 end
      else null
    end;

    built_items := built_items || jsonb_build_array(
      jsonb_build_object(
        'id', prod.id,
        'name', display_name,
        'kind', prod.kind,
        'qty', qty,
        'unitPrice', unit_price,
        'tortillas', tortillas,
        'size', size_id,
        'flavor', flavor
      )
    );
  end loop;

  if total <= 0 or jsonb_array_length(built_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;

  insert into public.orders (
    user_id, customer_name, phone, delivery_address, fulfillment, items, notes,
    total_cents, payment_method, payment_proof_url, status, source, created_by
  )
  values (
    uid,
    trim(p_customer_name),
    coalesce(nullif(trim(p_phone), ''), '—'),
    jsonb_build_object('mode', 'pickup'),
    'pickup',
    built_items,
    nullif(trim(p_notes), ''),
    total,
    pm,
    case when pm = 'tarjeta' then proof else null end,
    'recibido',
    'web',
    null
  )
  returning id, order_number into new_id, new_number;

  return jsonb_build_object(
    'id', new_id,
    'order_number', new_number,
    'total_cents', total,
    'items', built_items,
    'status', 'recibido'
  );
end;
$$;

create or replace function public.place_order(
  p_customer_name text,
  p_phone text,
  p_delivery_address jsonb,
  p_items jsonb,
  p_notes text,
  p_fulfillment text default 'pickup',
  p_payment_proof_url text default null,
  p_payment_method text default 'presencial'
)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select private.place_order(
    p_customer_name,
    p_phone,
    p_delivery_address,
    p_items,
    p_notes,
    p_fulfillment,
    p_payment_proof_url,
    p_payment_method
  );
$$;

revoke all on function public.place_order(text, text, jsonb, jsonb, text, text, text, text) from public;
grant execute on function public.place_order(text, text, jsonb, jsonb, text, text, text, text) to authenticated;

notify pgrst, 'reload schema';
