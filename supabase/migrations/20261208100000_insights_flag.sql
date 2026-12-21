-- =====================================================================
-- Flag del módulo insights (PR 7.1, D-fase7-3 y D-fase7-4): el resumen
-- del cliente y los avisos nuevos del radar (Fase 7, sin IA).
-- Tipo kill_switch: activo para todos los negocios y apagable sin
-- desplegar (is_enabled = false, o una excepción en tenant_features).
-- Solo añade una fila al catálogo de flags; ni tablas, ni columnas, ni
-- políticas, ni funciones (D-fase7-5).
-- =====================================================================
insert into public.features (key, kind, description) values
  ('insights', 'kill_switch', 'Copiloto del coach: resumen del cliente y radar de abandono (Fase 7).');
