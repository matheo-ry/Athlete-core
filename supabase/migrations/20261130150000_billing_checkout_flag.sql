-- =====================================================================
-- Migración 31: flag billing_checkout (Fase 5, PR 5.9, D-fase5-6)
--
-- "Cambiar de plan" en "Plan y facturación" depende de este flag. Nace
-- APAGADO: es de tipo release (apagado salvo donde se pruebe, ARQUITECTURA
-- §9) y con fecha para quitarlo del código. Lo enciende el 5.15 solo en
-- staging y el propietario en producción (P5-7). No es un módulo: no tiene
-- carpeta en src/modules ni rutas.
-- Solo añade una fila al catálogo de flags; no crea tablas.
-- =====================================================================
insert into public.features (key, kind, description, sunset_at) values
  ('billing_checkout', 'release',
   'Cambiar de plan desde "Plan y facturación" (Fase 5). Apagado hasta el 5.15.',
   '2027-06-30');
