/**
 * Link `wa.me` a una chat con il numero indicato, con un eventuale messaggio precompilato.
 * wa.me vuole solo le cifre, con prefisso internazionale e senza "+".
 */
export function whatsappUrl(phone: string, text?: string): string {
  const base = `https://wa.me/${phone.replaceAll(/\D/g, '')}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
