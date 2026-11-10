-- Ejecutar en Supabase → SQL Editor (proyecto TacosVargas).
-- Disponibilidad manual: solo `sold_out`. No validar ni descontar stock ni auto-marcar agotado.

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

    if prod.sold_out then
      raise exception '% está agotado', prod.name;
    end if;

    size_id := nullif(trim(coalesce(line->>'size', '')), '');
    flavor := nullif(trim(coalesce(line->>'flavor', '')), '');
    unit_price := prod.price_cents;
    size_label := null;
    display_name := prod.name;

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

create or replace function private.place_counter_order(
  p_customer_name text,
  p_phone text,
  p_delivery_address jsonb,
  p_items jsonb,
  p_notes text,
  p_fulfillment text default 'pickup'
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
  tortillas integer;
  prod public.products%rowtype;
  built_items jsonb := '[]'::jsonb;
  total integer := 0;
  new_id uuid;
  new_number bigint;
  cust text;
begin
  uid := auth.uid();
  if uid is null or not private.is_staff() then
    raise exception 'Solo el equipo puede registrar ventas de mostrador';
  end if;

  cust := private.assert_person_name(p_customer_name);

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta no tiene productos';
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
      raise exception 'Un producto de la venta ya no existe';
    end if;

    if prod.sold_out then
      raise exception '% está agotado', prod.name;
    end if;

    total := total + (prod.price_cents * qty);
    tortillas := case
      when prod.kind = 'taco' then
        case when coalesce((line->>'tortillas')::integer, 2) = 1 then 1 else 2 end
      else null
    end;

    built_items := built_items || jsonb_build_array(
      jsonb_build_object(
        'id', prod.id,
        'name', prod.name,
        'kind', prod.kind,
        'qty', qty,
        'unitPrice', prod.price_cents,
        'tortillas', tortillas
      )
    );
  end loop;

  if total <= 0 or jsonb_array_length(built_items) = 0 then
    raise exception 'La venta no tiene productos';
  end if;

  insert into public.orders (
    user_id, customer_name, phone, delivery_address, fulfillment, items, notes,
    total_cents, payment_method, status, source, created_by
  )
  values (
    null,
    cust,
    coalesce(nullif(trim(p_phone), ''), '—'),
    jsonb_build_object('mode', 'pickup'),
    'pickup',
    built_items,
    nullif(trim(p_notes), ''),
    total,
    'presencial',
    'recibido',
    'mostrador',
    uid
  )
  returning id, order_number into new_id, new_number;

  return jsonb_build_object(
    'id', new_id,
    'order_number', new_number,
    'total_cents', total,
    'items', built_items,
    'status', 'recibido',
    'source', 'mostrador',
    'customer_name', cust
  );
end;
$$;

create or replace function public.sync_counter_order(
  p_order_id uuid,
  p_items jsonb,
  p_customer_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  ord public.orders%rowtype;
  line jsonb;
  qty integer;
  prod_id uuid;
  prod public.products%rowtype;
  built_items jsonb := '[]'::jsonb;
  total integer := 0;
  cust text;
  tortillas integer;
begin
  uid := auth.uid();
  if uid is null or not private.is_staff() then
    raise exception 'Solo el equipo puede editar pedidos de mostrador';
  end if;

  cust := private.assert_person_name(p_customer_name);

  select * into ord from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'No encontramos ese pedido';
  end if;
  if ord.source is distinct from 'mostrador' then
    raise exception 'Solo se pueden editar pedidos de mostrador';
  end if;
  if ord.status in ('entregado', 'cancelado') then
    raise exception 'Este pedido ya está cerrado';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido debe tener al menos un producto';
  end if;

  for line in select * from jsonb_array_elements(p_items)
  loop
    qty := coalesce((line->>'qty')::integer, 0);
    if qty < 1 then
      continue;
    end if;

    begin
      prod_id := (line->>'id')::uuid;
    exception when others then
      raise exception 'Producto inválido en el ticket';
    end;

    select * into prod
    from public.products
    where id = prod_id
      and coalesce(archived, false) = false
    for update;

    if not found then
      raise exception 'Un producto ya no existe';
    end if;

    if prod.sold_out then
      raise exception '% está agotado', prod.name;
    end if;

    tortillas := case
      when prod.kind = 'taco' then
        case when coalesce((line->>'tortillas')::integer, 2) = 1 then 1 else 2 end
      else null
    end;

    total := total + (prod.price_cents * qty);
    built_items := built_items || jsonb_build_array(
      jsonb_build_object(
        'id', prod.id,
        'name', prod.name,
        'kind', prod.kind,
        'qty', qty,
        'unitPrice', prod.price_cents,
        'tortillas', tortillas
      )
    );
  end loop;

  if total <= 0 or jsonb_array_length(built_items) = 0 then
    raise exception 'El pedido debe tener al menos un producto';
  end if;

  update public.orders
  set
    customer_name = cust,
    items = built_items,
    total_cents = total
  where id = ord.id;

  return jsonb_build_object(
    'id', ord.id,
    'order_number', ord.order_number,
    'customer_name', cust,
    'total_cents', total,
    'items', built_items,
    'status', ord.status
  );
end;
$$;

revoke all on function public.sync_counter_order(uuid, jsonb, text) from public;
grant execute on function public.sync_counter_order(uuid, jsonb, text) to authenticated;

notify pgrst, 'reload schema';
