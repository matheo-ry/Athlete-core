# Pulido — correcciones menores de los documentos de la Fase 6

- **Fecha:** 2026-12-07
- **PR:** rama `docs/pulido-docs-2`
- **Encargo:** menores de la revisión del PR 171 (ARQUITECTO).

## Qué cambió

- `staging-al-dia.md`: los tests pasan «de 20 a 35 archivos»; el paso 1 vale con más de un proyecto si el enlazado es el de staging; más de 15 migraciones es normal si `main` ha ganado más; qué hacer si `select * from cron.job` sale vacío (avisar a un agente: `pg_cron` no estaba disponible).
- `guia-pagos.md`: «cualquier otro evento se contesta 200» (sin referirse al paso 9).
- `paquete-abogado.md` §2 y §7: el aviso a los 60 días **no está decidido**, igual que en el panel.
- `EMPEZAR-AQUI.md`: Node.js 24 y Docker Desktop coherentes con la Parte 0 y el paso inicial.

## Decisiones

Ninguna nueva.

## Deuda

- La lista de PR abiertos de los documentos cambia a diario: `gh pr list` manda.
