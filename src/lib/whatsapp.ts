/**
 * `wa.me` link to a chat with the given number, with an optional prefilled message. wa.me wants
 * digits only, with the international prefix and without "+".
 */
export function whatsappUrl(phone: string, text?: string): string {
  const base = `https://wa.me/${phone.replaceAll(/\D/g, '')}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
