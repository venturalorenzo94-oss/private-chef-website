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
    'accepts %s',
    (email) => expect(isValidEmail(email)).toBe(true),
  );

  it.each(['', 'giulia', 'giulia@', 'giulia@esempio', '@esempio.it', 'giu lia@esempio.it'])(
    'rejects %j',
    (email) => expect(isValidEmail(email)).toBe(false),
  );
});

describe('invalidQuoteFields', () => {
  it('no errors with all required fields valid', () => {
    expect(invalidQuoteFields(valid)).toEqual([]);
  });

  it('flags empty or whitespace-only fields', () => {
    expect(invalidQuoteFields({ ...valid, firstName: '  ', lastName: '' })).toEqual([
      'firstName',
      'lastName',
    ]);
  });

  it('flags an invalid email and missing consent, in form order', () => {
    expect(
      invalidQuoteFields({ ...valid, firstName: '', lastName: 'B', email: 'x', privacy: false }),
    ).toEqual(['firstName', 'email', 'privacy']);
  });

  it('requires the address only with an existing venue or for a private dinner', () => {
    expect(invalidQuoteFields({ ...valid, address: '  ' })).toEqual(['address']);
    expect(invalidQuoteFields({ ...valid, needsAddress: false, address: '' })).toEqual([]);
  });

  it('requires the menu option only for a private dinner', () => {
    expect(invalidQuoteFields({ ...valid, needsFormula: true })).toEqual(['formula']);
    expect(invalidQuoteFields({ ...valid, needsFormula: true, formula: '2' })).toEqual([]);
    expect(invalidQuoteFields({ ...valid, formula: '' })).toEqual([]);
  });

  it('requires the budget except for a private dinner', () => {
    expect(invalidQuoteFields({ ...valid, budget: '  ' })).toEqual(['budget']);
    expect(invalidQuoteFields({ ...valid, needsBudget: false, budget: '' })).toEqual([]);
  });

  it('follows the form order: event, client, address, menu option, privacy', () => {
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

  it('for several days requires an end date not before the start', () => {
    expect(invalidQuoteFields({ ...valid, multiDay: true })).toEqual(['dateEnd']);
    expect(invalidQuoteFields({ ...valid, multiDay: true, dateEnd: '2027-06-10' })).toEqual(['dateEnd']);
    expect(invalidQuoteFields({ ...valid, multiDay: true, dateEnd: '2027-06-12' })).toEqual([]);
    expect(invalidQuoteFields({ ...valid, multiDay: true, dateEnd: '2027-06-14' })).toEqual([]);
  });

  it('requires date and number of guests', () => {
    expect(invalidQuoteFields({ ...valid, date: '', guests: '' })).toEqual(['date', 'guests']);
  });
});

describe('isValidGuests', () => {
  it.each(['1', '80', ' 12 '])('accepts %j', (v) => expect(isValidGuests(v)).toBe(true));
  it.each(['', '0', '-3', '2.5', 'tanti'])('rejects %j', (v) => expect(isValidGuests(v)).toBe(false));
});

describe('isValidPhone', () => {
  it.each(['+39 333 123 4567', '0332/123456', '(041) 79-12-34', '+41.79.123.45.67'])('accepts %j', (v) =>
    expect(isValidPhone(v)).toBe(true),
  );
  it.each(['', '   ', '12345', 'tel. 333', '333 abc 4567'])('rejects %j', (v) => expect(isValidPhone(v)).toBe(false));
});
