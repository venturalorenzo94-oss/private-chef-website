import { describe, expect, it } from 'vitest';
import { invalidQuoteFields, isValidEmail, isValidGuests, isValidPhone } from '@/lib/quote-form';

const valid = {
  firstName: 'Giulia',
  lastName: 'Bianchi',
  email: 'giulia@esempio.it',
  phone: '+39 333 123 4567',
  date: '2027-06-12',
  multiDay: false,
  dateEnd: '',
  guests: '80',
  needsAddress: true,
  needsFormula: false,
  formula: '',
  address: 'Villa Necchi, Milano',
  needsBudget: true,
  budget: '1.500 € in totale',
  privacy: true,
};

describe('isValidEmail', () => {
  it.each(['giulia@esempio.it', ' a@b.co ', 'nome.cognome+tag@sub.dominio.com'])(
    'accetta %s',
    (email) => expect(isValidEmail(email)).toBe(true),
  );

  it.each(['', 'giulia', 'giulia@', 'giulia@esempio', '@esempio.it', 'giu lia@esempio.it'])(
    'rifiuta %j',
    (email) => expect(isValidEmail(email)).toBe(false),
  );
});

describe('invalidQuoteFields', () => {
  it('nessun errore con tutti i campi obbligatori validi', () => {
    expect(invalidQuoteFields(valid)).toEqual([]);
  });

  it('segnala i campi vuoti o solo spazi', () => {
    expect(invalidQuoteFields({ ...valid, firstName: '  ', lastName: '' })).toEqual([
      'firstName',
      'lastName',
    ]);
  });

  it('segnala e-mail non valida e consenso mancante, nell’ordine del modulo', () => {
    expect(
      invalidQuoteFields({ ...valid, firstName: '', lastName: 'B', email: 'x', privacy: false }),
    ).toEqual(['firstName', 'email', 'privacy']);
  });

  it('richiede l’indirizzo solo se si ha già una location o per la cena privata', () => {
    expect(invalidQuoteFields({ ...valid, address: '  ' })).toEqual(['address']);
    expect(invalidQuoteFields({ ...valid, needsAddress: false, address: '' })).toEqual([]);
  });

  it('richiede la formula solo per la cena privata', () => {
    expect(invalidQuoteFields({ ...valid, needsFormula: true })).toEqual(['formula']);
    expect(invalidQuoteFields({ ...valid, needsFormula: true, formula: '2' })).toEqual([]);
    expect(invalidQuoteFields({ ...valid, formula: '' })).toEqual([]);
  });

  it('richiede il budget salvo che per la cena privata', () => {
    expect(invalidQuoteFields({ ...valid, budget: '  ' })).toEqual(['budget']);
    expect(invalidQuoteFields({ ...valid, needsBudget: false, budget: '' })).toEqual([]);
  });

  it('segue l’ordine del modulo: evento, cliente, indirizzo, formula, privacy', () => {
    expect(
      invalidQuoteFields({
        ...valid,
        firstName: '',
        date: '',
        address: '',
        needsFormula: true,
        privacy: false,
      }),
    ).toEqual(['date', 'firstName', 'address', 'formula', 'privacy']);
  });

  it('per più giorni richiede una data di fine non precedente all’inizio', () => {
    expect(invalidQuoteFields({ ...valid, multiDay: true })).toEqual(['dateEnd']);
    expect(invalidQuoteFields({ ...valid, multiDay: true, dateEnd: '2027-06-10' })).toEqual(['dateEnd']);
    expect(invalidQuoteFields({ ...valid, multiDay: true, dateEnd: '2027-06-12' })).toEqual([]);
    expect(invalidQuoteFields({ ...valid, multiDay: true, dateEnd: '2027-06-14' })).toEqual([]);
  });

  it('richiede data e numero di invitati', () => {
    expect(invalidQuoteFields({ ...valid, date: '', guests: '' })).toEqual(['date', 'guests']);
  });
});

describe('isValidGuests', () => {
  it.each(['1', '80', ' 12 '])('accetta %j', (v) => expect(isValidGuests(v)).toBe(true));
  it.each(['', '0', '-3', '2.5', 'tanti'])('rifiuta %j', (v) => expect(isValidGuests(v)).toBe(false));
});

describe('isValidPhone', () => {
  it.each(['+39 333 123 4567', '0332/123456', '(041) 79-12-34', '+41.79.123.45.67'])('accetta %j', (v) =>
    expect(isValidPhone(v)).toBe(true),
  );
  it.each(['', '   ', '12345', 'tel. 333', '333 abc 4567'])('rifiuta %j', (v) => expect(isValidPhone(v)).toBe(false));
});
