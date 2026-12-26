/** Campi obbligatori del modulo Preventivo. */
export interface QuoteRequiredFields {
  firstName: string;
  lastName: string;
  email: string;
  /** Cellulare: almeno 6 cifre, con eventuali +, spazi, trattini, punti, barre o parentesi. */
  phone: string;
  /** Data dell'evento (`yyyy-mm-dd` dal campo data), anche indicativa. */
  date: string;
  /** Vero se l'evento dura più giorni: allora serve anche la data di fine. */
  multiDay: boolean;
  /** Data di fine (`yyyy-mm-dd`), non precedente alla data di inizio. */
  dateEnd: string;
  /** Numero di invitati, anche approssimativo: intero ≥ 1. */
  guests: string;
  /** Vero con «Ho già una location» o con la cena privata: allora l'indirizzo è obbligatorio. */
  needsAddress: boolean;
  /** Nome / indirizzo della location (testo libero, anche senza scegliere un suggerimento). */
  address: string;
  /** Vero per la cena privata: allora la formula è obbligatoria. */
  needsFormula: boolean;
  /** Indice della formula scelta, vuoto se nessuna. */
  formula: string;
  /** Vero se non è la cena privata: allora il budget è obbligatorio. */
  needsBudget: boolean;
  /** Budget indicato dal cliente. */
  budget: string;
  /** Consenso al trattamento dei dati (GDPR). */
  privacy: boolean;
}

export type QuoteRequiredField = Exclude<
  keyof QuoteRequiredFields,
  'needsAddress' | 'needsFormula' | 'needsBudget' | 'multiDay'
>;

/** Formato e-mail volutamente semplice: qualcosa@dominio.estensione, senza spazi. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Numero di invitati: intero positivo. */
export function isValidGuests(value: string): boolean {
  const n = Number(value.trim());
  return value.trim() !== '' && Number.isInteger(n) && n >= 1;
}

const PHONE_PATTERN = /^\+?[\d\s().\/-]+$/;

/** Numero di telefono plausibile: solo cifre e separatori comuni, almeno 6 cifre. */
export function isValidPhone(value: string): boolean {
  const phone = value.trim();
  return PHONE_PATTERN.test(phone) && phone.replaceAll(/\D/g, '').length >= 6;
}

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/**
 * Restituisce i campi obbligatori non validi, nell'ordine del modulo
 * (il primo riceve il focus). Lista vuota se il modulo è valido.
 */
export function invalidQuoteFields(fields: QuoteRequiredFields): QuoteRequiredField[] {
  const invalid: QuoteRequiredField[] = [];
  if (fields.date.trim() === '') invalid.push('date');
  if (fields.multiDay) {
    const end = fields.dateEnd.trim();
    // Le date `yyyy-mm-dd` si confrontano come testo.
    if (end === '' || end < fields.date.trim()) invalid.push('dateEnd');
  }
  if (!isValidGuests(fields.guests)) invalid.push('guests');
  if (fields.needsBudget && fields.budget.trim() === '') invalid.push('budget');
  if (fields.firstName.trim() === '') invalid.push('firstName');
  if (fields.lastName.trim() === '') invalid.push('lastName');
  if (!isValidEmail(fields.email)) invalid.push('email');
  if (!isValidPhone(fields.phone)) invalid.push('phone');
  if (fields.needsAddress && fields.address.trim() === '') invalid.push('address');
  if (fields.needsFormula && fields.formula.trim() === '') invalid.push('formula');
  if (!fields.privacy) invalid.push('privacy');
  return invalid;
}
