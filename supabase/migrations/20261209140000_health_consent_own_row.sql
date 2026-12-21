-- =====================================================================
-- Auditoría · consentimiento de salud: cada cliente lee SU fila aunque esté dado de baja
--
-- La política `health_consents_read` (20261209120000) dejaba leer su propia fila solo a
-- un cliente de alta. Quien se fue (o fue dado de baja) tiene que ver si su permiso de
-- salud sigue vigente para poder retirarlo (RGPD art. 7.3): la app enseña "Retirar
-- permiso de salud" solo si la fila existe y no está retirada (D-aud2-9).
-- El coach sigue sin ver nada de clientes que no estén de alta. Nada más cambia.
-- =====================================================================
drop policy health_consents_read on public.health_consents;
create policy health_consents_read on public.health_consents
  for select to authenticated
  using (
    (public.is_member(tenant_id, array['owner','staff'])
     and public.is_active_client(tenant_id, user_id))
    or user_id = auth.uid()
  );
