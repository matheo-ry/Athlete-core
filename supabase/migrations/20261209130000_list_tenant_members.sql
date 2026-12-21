-- =====================================================================
-- Auditoría · parte 3: lista de miembros del negocio
--
-- La app leía `tenant_members` sin paginar (PostgREST corta en 1000 filas) y luego
-- `profiles` con un `.in()` de todos los ids (con cientos, la URL pasa del largo que
-- admite el servidor y da 414). `list_tenant_members` hace la unión con `profiles` en
-- el servidor y devuelve las filas en un orden estable para leerlas por páginas
-- (D-aud2-7).
--
-- SECURITY INVOKER: manda el RLS de siempre (el coach ve los miembros y los perfiles de
-- su negocio; cualquier otro, solo lo suyo). No se concede nada nuevo.
-- =====================================================================
create function public.list_tenant_members(p_tenant uuid)
returns table (
  user_id        uuid,
  role           text,
  status         text,
  created_at     timestamptz,
  trial_ends_at  timestamptz,
  display_name   text
)
language sql stable security invoker set search_path = '' as $$
  select m.user_id, m.role, m.status, m.created_at, m.trial_ends_at,
         coalesce(p.display_name, '')
  from public.tenant_members m
  left join public.profiles p on p.user_id = m.user_id
  where m.tenant_id = p_tenant
  order by m.created_at, m.user_id;
$$;

revoke all on function public.list_tenant_members(uuid) from public, anon;
grant execute on function public.list_tenant_members(uuid) to authenticated;
