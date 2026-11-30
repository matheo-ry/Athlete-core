/**
 * ¿Ha escrito la palabra que confirma el borrado (D-fase4-8)? Sin tener en
 * cuenta mayúsculas ni espacios de los lados: lo que importa es que la ha
 * escrito a propósito, no cómo la ha tecleado el móvil.
 */
export function isPurgeConfirmed(typed: string, word: string): boolean {
  const expected = word.trim().toLocaleUpperCase();
  return expected !== '' && typed.trim().toLocaleUpperCase() === expected;
}
