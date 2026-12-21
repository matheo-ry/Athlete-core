/** Un número con la coma o el punto del idioma ("2,5" en español), con hasta un decimal. */
export function formatNumber(value: number, language: string): string {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value);
}
