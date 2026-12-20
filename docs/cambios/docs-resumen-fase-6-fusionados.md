# Docs — resumen de los PR críticos fusionados (Fase 6 y 5.17)

- **Fecha:** 2026-12-20
- **PR:** rama `docs/resumen-fase-6-abiertos`

## Qué cambió

- `CONTEXTO.md`, `docs/ESTADO.md` y `docs/PANEL-PROPIETARIO.md` ya no dicen que haya PR críticos abiertos: el 5.17 (#159), el 6.5 (#163), el 6.6 (#164), el 6.8 (#165), el 6.9 (#168) y el 6.7 (#166) se fusionaron el 2026-12-20 con el OK escrito del propietario, todos apagados.
- Cifras al día: 41 migraciones y 39 archivos de tests de base de datos; staging sigue en la migración 22 y espera la contraseña.
- Resumen de lo fusionado hoy del lote de pulido: #197 a #210.
- `refactor-trocear-active-workout.md` lleva ahora `#202` y `refactor-trocear-calendar.md`, `#204`.
- `staging-al-dia.md`: la migración del 5.17 se llama `20261207130000` (antes decía `…150000`).

## Decisiones

### D-docs-resumen-fase-6-1 · Tamaño
- **Decisión:** se reemplazan las líneas de "abierto" por "fusionado" en lugar de añadir secciones; los tres archivos quedan casi del mismo tamaño.
- **Por qué:** `CONTEXTO.md` tiene un límite de unas 80 líneas (D-153).

## Lo que debe saber el siguiente

- Lo único que queda del 5.17 en el aire: quitar los logos de Storage y, si algún día hay proveedor de email, el aviso automático (D-5.17-4).
- Flags `friend_pass`, `coach_referrals`, `client_payments` y `billing_checkout` siguen apagados.

## Deuda

- Ninguna nueva.
