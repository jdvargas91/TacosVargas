-- Elimina las 3 reseñas de ejemplo sembradas por 20260926000002_catalog_stock_reviews.sql.
-- Las opiniones del sitio deben venir de clientes reales.
delete from public.reviews
where id in (
  'b1b1b1b1-0001-4000-8000-000000000001',
  'b1b1b1b1-0001-4000-8000-000000000002',
  'b1b1b1b1-0001-4000-8000-000000000003'
);
