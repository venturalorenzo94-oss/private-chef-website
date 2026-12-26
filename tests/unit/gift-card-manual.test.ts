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

describe('segreto e link della pagina di gestione', () => {
  it('richiede un segreto di almeno 32 caratteri', () => {
    vi.stubEnv('GIFT_CARD_SECRET', 'corto');
    expect(orderSecret()).toBeNull();
    vi.stubEnv('GIFT_CARD_SECRET', SECRET);
    expect(orderSecret()).toBe(SECRET);
  });

  it('i link portano solo il codice, senza dati personali', () => {
    expect(adminPagePath('MR-ABCD-EFGH')).toBe('/it/gestione-gift-card?codice=MR-ABCD-EFGH');
    expect(adminPagePath()).toBe('/it/gestione-gift-card');
    expect(pdfPath('MR-ABCD-EFGH')).toBe('/api/gift-card/pdf?codice=MR-ABCD-EFGH');
  });
});

describe('accesso di Marco', () => {
  it('controlla password e cookie', () => {
    vi.stubEnv('GIFT_CARD_ADMIN_PASSWORD', 'segreta');
    expect(isAdminPassword('segreta')).toBe(true);
    expect(isAdminPassword('sbagliata')).toBe(false);
    expect(isAdminCookie(adminCookieValue('segreta', SECRET), SECRET)).toBe(true);
    // Cookie di una password precedente o di un altro segreto: non più valido.
    expect(isAdminCookie(adminCookieValue('vecchia', SECRET), SECRET)).toBe(false);
    expect(isAdminCookie(adminCookieValue('segreta', 'y'.repeat(40)), SECRET)).toBe(false);
    expect(isAdminCookie(undefined, SECRET)).toBe(false);
  });

  it('senza password configurata nessuno entra', () => {
    vi.stubEnv('GIFT_CARD_ADMIN_PASSWORD', '');
    expect(isAdminPassword('')).toBe(false);
    expect(isAdminCookie(adminCookieValue('', SECRET), SECRET)).toBe(false);
  });
});

describe('testi degli ordini manuali', () => {
  it('e-mail con i dati per il bonifico e la causale', () => {
    const email = transferEmail(data, details);
    expect(email.to).toBe('luca@esempio.it');
    expect(email.subject).toContain('MR-ABCD-EFGH');
    expect(email.text).toContain('Importo: 390 €');
    expect(email.text).toContain('Causale: MR-ABCD-EFGH');
    expect(email.text).toContain('IBAN: CH93 0076 2011 6238 5295 7');
    expect(email.text).toContain('TWINT: +41 79 000 00 00');
  });

  it('senza coordinate configurate dice che Marco invierà i dati', () => {
    const email = transferEmail(data, { iban: null, holder: null, twint: null });
    expect(email.text).toContain('Marco ti scriverà a breve');
    expect(paymentLines(data, { iban: null, holder: 'X', twint: null })).toHaveLength(2);
  });

  it('notifica a Marco con il riepilogo e il link alla pagina di gestione', () => {
    const url = 'https://esempio.it/it/gestione-gift-card?codice=MR-ABCD-EFGH';
    const chef = chefOrderEmail(data, url);
    expect(chef.subject).toContain('MR-ABCD-EFGH');
    expect(chef.text).toContain(url);
    expect(chef.text).toContain('Pacchetto: Signature');
    expect(chef.text).toContain('Messaggio: Buon compleanno!');
  });
});
