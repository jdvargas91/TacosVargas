-- Mostrador: el pedido nace "recibido" (en la app se muestra como "Registrado") y pasa a "entregado" (Pagado).
-- Revierte 20261215000000, que lo dejaba en "en_preparacion".
create or replace function public.place_counter_sale(
  p_items jsonb,
  p_customer_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
begin
  return private.place_counter_order(
    p_customer_name,
    '—',
    jsonb_build_object('mode', 'pickup'),
    p_items,
    null,
    'pickup'
  );
end;
$$;

revoke all on function public.place_counter_sale(jsonb, text) from public;
grant execute on function public.place_counter_sale(jsonb, text) to authenticated;

-- Pedidos de mostrador que quedaron "en preparación" pasan a "Registrado".
update public.orders
   set status = 'recibido'
 where source = 'mostrador'
   and status = 'en_preparacion';
