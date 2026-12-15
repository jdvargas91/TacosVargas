-- Reseñas verificadas: el cliente opina sobre un pedido suyo ya Pagado ("entregado"),
-- la opinión entra como pendiente y solo se publica cuando el admin la aprueba.

alter table public.reviews
  add column if not exists status text not null default 'aprobada',
  add column if not exists source text not null default 'admin',
  add column if not exists user_id uuid references auth.users (id) on delete set null,
  add column if not exists order_id uuid references public.orders (id) on delete set null;

alter table public.reviews drop constraint if exists reviews_status_check;
alter table public.reviews
  add constraint reviews_status_check check (status in ('pendiente', 'aprobada', 'rechazada'));

alter table public.reviews drop constraint if exists reviews_source_check;
alter table public.reviews
  add constraint reviews_source_check check (source in ('admin', 'cliente'));

alter table public.reviews drop constraint if exists reviews_text_len;
alter table public.reviews
  add constraint reviews_text_len check (char_length(text) <= 800) not valid;

-- Una opinión por pedido.
create unique index if not exists reviews_order_id_key
  on public.reviews (order_id) where order_id is not null;

-- El cliente puede crear solo su opinión, pendiente y oculta, de un pedido propio ya Pagado.
drop policy if exists "reviews_customer_insert" on public.reviews;
create policy "reviews_customer_insert"
  on public.reviews for insert to authenticated
  with check (
    source = 'cliente'
    and status = 'pendiente'
    and visible = false
    and user_id = auth.uid()
    and order_id is not null
    and char_length(trim(text)) >= 10
    and exists (
      select 1 from public.orders o
      where o.id = order_id
        and o.user_id = auth.uid()
        and o.status = 'entregado'
    )
  );

-- Y puede ver sus propias opiniones (también las pendientes) para saber en qué estado están.
drop policy if exists "reviews_customer_read_own" on public.reviews;
create policy "reviews_customer_read_own"
  on public.reviews for select to authenticated
  using (user_id = auth.uid());
