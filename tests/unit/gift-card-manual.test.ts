import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  chefOrderEmail,
  paymentLines,
  transferEmail,
  type ManualOrderData,
  type PaymentDetails,
} from '@/lib/gift-card-manual';
import {
  adminCookieValue,
  adminPagePath,
  isAdminCookie,
  isAdminPassword,
  orderSecret,
  pdfPath,
} from '@/lib/gift-card-admin-auth';
import type { GiftCardOrder } from '@/lib/gift-cards';

const SECRET = 'x'.repeat(40);

const order: GiftCardOrder = {
  package: 'signature',
  people: 3,
  venue: 'Como, Lombardia, Italia',
  currency: 'eur',
  amount: 39000,
  buyerName: 'Luca Verdi',
  buyerEmail: 'luca@esempio.it',
  recipientName: 'Giulia',
  message: 'Buon compleanno!',
  deliverTo: 'buyer',
  recipientEmail: '',
  lang: 'it',
};

const data: ManualOrderData = {
  order,
  code: 'MR-ABCD-EFGH',
  expires: '2027-12-20T10:00:00.000Z',
};

const details: PaymentDetails = { iban: 'CH93 0076 2011 6238 5295 7', holder: 'Marco Rossi', twint: '+41 79 000 00 00' };

afterEach(() => vi.unstubAllEnvs());

describe('management page secret and links', () => {
  it('requires a secret of at least 32 characters', () => {
    vi.stubEnv('GIFT_CARD_SECRET', 'corto');
    expect(orderSecret()).toBeNull();
    vi.stubEnv('GIFT_CARD_SECRET', SECRET);
    expect(orderSecret()).toBe(SECRET);
  });

  it('links carry only the code, without personal data', () => {
    expect(adminPagePath('MR-ABCD-EFGH')).toBe('/it/gestione-gift-card?codice=MR-ABCD-EFGH');
    expect(adminPagePath()).toBe('/it/gestione-gift-card');
    expect(pdfPath('MR-ABCD-EFGH')).toBe('/api/gift-card/pdf?codice=MR-ABCD-EFGH');
  });
});

describe('access for Marco', () => {
  it('checks password and cookie', () => {
    vi.stubEnv('GIFT_CARD_ADMIN_PASSWORD', 'segreta');
    expect(isAdminPassword('segreta')).toBe(true);
    expect(isAdminPassword('sbagliata')).toBe(false);
    expect(isAdminCookie(adminCookieValue('segreta', SECRET), SECRET)).toBe(true);
    // Cookie of a previous password or another secret: no longer valid.
    expect(isAdminCookie(adminCookieValue('vecchia', SECRET), SECRET)).toBe(false);
    expect(isAdminCookie(adminCookieValue('segreta', 'y'.repeat(40)), SECRET)).toBe(false);
    expect(isAdminCookie(undefined, SECRET)).toBe(false);
  });

  it('without a configured password nobody gets in', () => {
    vi.stubEnv('GIFT_CARD_ADMIN_PASSWORD', '');
    expect(isAdminPassword('')).toBe(false);
    expect(isAdminCookie(adminCookieValue('', SECRET), SECRET)).toBe(false);
  });
});

describe('manual order texts', () => {
  it('email with the bank transfer details and payment reference', () => {
    const email = transferEmail(data, details);
    expect(email.to).toBe('luca@esempio.it');
    expect(email.subject).toContain('MR-ABCD-EFGH');
    expect(email.text).toContain('Importo: 390 €');
    expect(email.text).toContain('Causale: MR-ABCD-EFGH');
    expect(email.text).toContain('IBAN: CH93 0076 2011 6238 5295 7');
    expect(email.text).toContain('TWINT: +41 79 000 00 00');
  });

  it('without configured payment details, says that Marco will send them', () => {
    const email = transferEmail(data, { iban: null, holder: null, twint: null });
    expect(email.text).toContain('Marco ti scriverà a breve');
    expect(paymentLines(data, { iban: null, holder: 'X', twint: null })).toHaveLength(2);
  });

  it('notification to Marco with the summary and the link to the management page', () => {
    const url = 'https://esempio.it/it/gestione-gift-card?codice=MR-ABCD-EFGH';
    const chef = chefOrderEmail(data, url);
    expect(chef.subject).toContain('MR-ABCD-EFGH');
    expect(chef.text).toContain(url);
    expect(chef.text).toContain('Pacchetto: Signature');
    expect(chef.text).toContain('Messaggio: Buon compleanno!');
  });
});
