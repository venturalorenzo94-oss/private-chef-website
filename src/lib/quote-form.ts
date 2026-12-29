/** Required fields of the Quote form. */
export interface QuoteRequiredFields {
  firstName: string;
  lastName: string;
  email: string;
  /**
   * Mobile number: at least 6 digits, with optional +, spaces, hyphens, dots, slashes or
   * parentheses.
   */
  phone: string;
  /** Event date (`yyyy-mm-dd` from the date field), even an estimate. */
  date: string;
  /** True if the event lasts several days: then the end date is needed too. */
  multiDay: boolean;
  /** End date (`yyyy-mm-dd`), not before the start date. */
  dateEnd: string;
  /** Number of guests, even approximate: integer ≥ 1. */
  guests: string;
  /** True with "I already have a venue" or for a private dinner: then the address is required. */
  needsAddress: boolean;
  /** Name / address of the venue (free text, even without choosing a suggestion). */
  address: string;
  /** True for a private dinner: then the menu option is required. */
  needsFormula: boolean;
  /** Index of the chosen menu option, empty if none. */
  formula: string;
  /** True unless it is a private dinner: then the budget is required. */
  needsBudget: boolean;
  /** Budget given by the client. */
  budget: string;
  /** Consent to data processing (GDPR). */
  privacy: boolean;
}

export type QuoteRequiredField = Exclude<
  keyof QuoteRequiredFields,
  'needsAddress' | 'needsFormula' | 'needsBudget' | 'multiDay'
>;

/** Deliberately simple email format: something@domain.extension, without spaces. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Number of guests: positive integer. */
export function isValidGuests(value: string): boolean {
  const n = Number(value.trim());
  return value.trim() !== '' && Number.isInteger(n) && n >= 1;
}

const PHONE_PATTERN = /^\+?[\d\s().\/-]+$/;

/** Plausible phone number: only digits and common separators, at least 6 digits. */
export function isValidPhone(value: string): boolean {
  const phone = value.trim();
  return PHONE_PATTERN.test(phone) && phone.replaceAll(/\D/g, '').length >= 6;
}

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/**
 * Returns the invalid required fields, in form order (the first one receives the focus). Empty list
 * if the form is valid.
 */
export function invalidQuoteFields(fields: QuoteRequiredFields): QuoteRequiredField[] {
  const invalid: QuoteRequiredField[] = [];
  if (fields.date.trim() === '') invalid.push('date');
  if (fields.multiDay) {
    const end = fields.dateEnd.trim();
    // `yyyy-mm-dd` dates are compared as text.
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
