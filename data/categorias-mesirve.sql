-- MESIRVE · Categorías del catálogo de 200 productos
-- Ejecuta este SQL en el proyecto de Supabase de producción (SQL Editor)
-- antes de importar data/catalogo-mesirve-200.csv.
-- Es idempotente: si la categoría ya existe, actualiza nombre, icono y orden.

insert into categories (slug, name_es, name_en, icon, sort_order, is_active)
values
  ('platos',    'Platos',      'Mains',     'utensils',   1, true),
  ('bebidas',   'Bebidas',     'Drinks',    'cupsoda',    2, true),
  ('dulces',    'Dulces',      'Sweets',    'candy',      3, true),
  ('despensa',  'Despensa',    'Pantry',    'package',    4, true),
  ('postres',   'Postres',     'Desserts',  'cake',       5, true),
  ('carnes',    'Carnes',      'Meats',     'beef',       6, true),
  ('mariscos',  'Mariscos',    'Seafood',   'fish',       7, true),
  ('desayunos', 'Desayunos',   'Breakfast', 'coffee',     8, true),
  ('panaderia', 'Panadería',   'Bakery',    'croissant',  9, true),
  ('snacks',    'Snacks',      'Snacks',    'cookie',    10, true),
  ('regalos',   'Regalos',     'Gifts',     'gift',      11, true)
on conflict (slug) do update set
  name_es = excluded.name_es,
  name_en = excluded.name_en,
  icon = excluded.icon,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;
