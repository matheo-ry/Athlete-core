// El archivo de "Descargar mis datos" (D-fase4-10):
// `athlete-core-mis-datos-AAAA-MM-DD.json` (`my-data` en inglés), con la fecha
// del día en la zona del usuario.

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** `base` es el nombre traducido, sin fecha ni extensión. */
export function exportFileName(base: string, date: Date): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${base}-${day}.json`;
}

/** El JSON, legible por una persona y por una máquina. */
export function exportBlob(data: Record<string, unknown>): Blob {
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
}
