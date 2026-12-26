'use client';

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useId,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react';
import { submitGiftCardOrder, type GiftCardFormState } from '@/app/actions/gift-card-order';
import { CHEF_BASE, distanceKm, MAX_SERVICE_KM, type PlaceSuggestion } from '@/lib/geo';
import type { Locale } from '@/lib/i18n/config';
import { pagePath } from '@/lib/i18n/paths';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import {
  formatPrice,
  giftCardAmount,
  packagePrice,
  GIFT_CARD_CURRENCIES,
  GIFT_CARD_MAX_AMOUNT,
  GIFT_CARD_MIN_PEOPLE,
  GIFT_CARD_PACKAGES,
  isGiftCardPackage,
  MESSAGE_MAX_LENGTH,
  type GiftCardOrderField,
  type GiftCardPackage,
} from '@/lib/gift-cards';
import { ELAPSED_FIELD, HONEYPOT_FIELD, MIN_FILL_MS } from '@/lib/gift-card-antibot';
import { clearGiftCardDraft, loadGiftCardDraft, saveGiftCardDraft } from '@/lib/gift-card-draft';
import { VenueAutocomplete } from '../quote/VenueAutocomplete';
import styles from './GiftCardPicker.module.css';
import { VoucherPreview, type VoucherDraft } from './VoucherPreview';

export interface GiftCardPickerProps {
  lang: Locale;
  content: Dictionary['giftCard'];
  /** Pagamento con carta attivo (Stripe configurato); altrimenti la carta compare come «presto disponibile». */
  cardEnabled: boolean;
  /** Testi del campo con suggerimenti (gli stessi del Preventivo), per la città della cena. */
  location: Dictionary['quote']['location'];
  /** Intestazione della pagina: sopra il modulo, con l'anteprima accanto (sopra su mobile). */
  intro: ReactNode;
}

/** Valori correnti del modulo, per l'anteprima. */
function readDraft(form: HTMLFormElement): VoucherDraft {
  const draft: VoucherDraft = {};
  for (const [name, value] of new FormData(form)) if (typeof value === 'string') draft[name] = value;
  return draft;
}

const initialState: GiftCardFormState = { status: 'idle', invalid: [] };

/** Modi di pagamento: la carta solo se Stripe è configurato. */
type PaymentMethod = 'card' | 'transfer';

/**
 * Acquisto della gift card: pacchetto (Essential, Signature, Prestige) e numero di persone, da cui
 * il totale (prezzo a persona × persone), dati di chi compra e di chi riceve, città della cena
 * (con l'avviso di supplemento oltre i 40 km), destinatario dell'invio e pagamento su Stripe. Accanto al modulo l'anteprima della gift card (la grafica
 * del pacchetto scelto) si aggiorna a ogni modifica. Il totale mostrato qui è solo indicativo:
 * l'importo addebitato è ricalcolato sul server.
 */
export function GiftCardPicker({ lang, content, cardEnabled, location, intro }: Readonly<GiftCardPickerProps>) {
  const [state, formAction, pending] = useActionState(submitGiftCardOrder, initialState);
  // La carta si vede sempre; finché Stripe non è configurato è disattivata e si parte dal bonifico.
  const methods: PaymentMethod[] = ['card', 'transfer'];
  const [method, setMethod] = useState<PaymentMethod>(cardEnabled ? 'card' : 'transfer');
  // Momento di apertura della pagina, nel browser: all'invio diventa il tempo di compilazione.
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = Date.now();
  }, []);

  // Ordine andato a buon fine: la bozza non serve più.
  useEffect(() => {
    if (state.status === 'transfer') clearGiftCardDraft();
  }, [state]);
  const [deliverTo, setDeliverTo] = useState<'buyer' | 'recipient'>('buyer');
  const [currency, setCurrency] = useState<(typeof GIFT_CARD_CURRENCIES)[number]>('eur');
  const [pkg, setPkg] = useState<GiftCardPackage>('essential');
  const [peopleText, setPeopleText] = useState('');
  // Città scelta tra i suggerimenti: senza una scelta il modulo non parte (niente testo libero).
  const [city, setCity] = useState<PlaceSuggestion | null>(null);
  const [cityMissing, setCityMissing] = useState(false);
  // Città oltre la zona servita: l'ordine non parte (lo ricontrolla anche il server).
  const cityTooFar = city !== null && distanceKm(CHEF_BASE, city.position) > MAX_SERVICE_KM;
  const [messageLength, setMessageLength] = useState(0);
  const [draft, setDraft] = useState<VoucherDraft>({});
  const formRef = useRef<HTMLFormElement>(null);
  // Città ripristinata dalla bozza: cambiando `key` il campo riparte con quel valore.
  const [restoredCity, setRestoredCity] = useState<{ key: number; place: PlaceSuggestion | null }>({
    key: 0,
    place: null,
  });

  // Salva la bozza (campi e città scelta) a ogni modifica: ricaricando la pagina si ritrova tutto.
  const saveDraft = (place: PlaceSuggestion | null = city) => {
    if (formRef.current) saveGiftCardDraft(readDraft(formRef.current), place);
  };

  // Ritorno da Stripe dopo un pagamento riuscito (`?acquisto=ok`): al posto del modulo compare il
  // riquadro di conferma, e la bozza non serve più.
  const [paid, setPaid] = useState(false);
  // La conferma deve essere la prima cosa che si vede, anche sul telefono.
  useEffect(() => {
    if (paid) document.querySelector('[data-gift-card-paid]')?.scrollIntoView({ block: 'center' });
  }, [paid]);

  // All'apertura ripristina la bozza, salvo al ritorno da un pagamento riuscito. Prima le scelte
  // (stato React), poi, dopo il render che mostra i campi condizionali, i testi.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('acquisto') === 'ok') {
      clearGiftCardDraft();
      const timer = window.setTimeout(() => setPaid(true));
      return () => window.clearTimeout(timer);
    }
    const saved = loadGiftCardDraft();
    if (!saved) return;
    const { fields } = saved;
    const allowed: PaymentMethod[] = cardEnabled ? ['card', 'transfer'] : ['transfer'];
    const first = window.setTimeout(() => {
      if (isGiftCardPackage(fields.package ?? '')) setPkg(fields.package as GiftCardPackage);
      if (fields.currency === 'eur' || fields.currency === 'chf') setCurrency(fields.currency);
      if (fields.deliverTo === 'buyer' || fields.deliverTo === 'recipient') setDeliverTo(fields.deliverTo);
      if (allowed.includes(fields.paymentMethod as PaymentMethod)) setMethod(fields.paymentMethod as PaymentMethod);
      setPeopleText(fields.people ?? '');
      setMessageLength((fields.message ?? '').length);
      setCity(saved.city);
      setRestoredCity({ key: 1, place: saved.city });
      setDraft(fields);
      // Chi torna con la bozza ha già compilato il modulo: niente attesa minima anti-bot.
      openedAt.current = Date.now() - MIN_FILL_MS;
    });
    const second = window.setTimeout(() => {
      const form = formRef.current;
      if (!form) return;
      for (const name of ['people', 'buyerName', 'buyerEmail', 'recipientName', 'message', 'recipientEmail']) {
        const field = form.elements.namedItem(name);
        if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && fields[name]) {
          field.value = fields[name];
        }
      }
    }, 50);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [cardEnabled]);
  const id = useId();
  const fieldId = (name: string) => `${id}-${name}`;
  const { form, packages } = content;

  // Totale indicativo: prezzo a persona del pacchetto × persone, nella valuta scelta.
  const people = Number.parseInt(peopleText, 10);
  const peopleOk = Number.isInteger(people) && people >= GIFT_CARD_MIN_PEOPLE;
  const amount = peopleOk ? giftCardAmount(pkg, people, currency) : null;
  const tooMany = amount !== null && amount > GIFT_CARD_MAX_AMOUNT * 100;
  const pricePerPerson = formatPrice(packagePrice(pkg, currency), currency, lang);

  // Invio manuale: con `<form action>` React svuoterebbe il modulo anche in caso di errore.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!city || cityTooFar) {
      setCityMissing(!city);
      // Solo scorrimento, niente focus: aprirebbe i suggerimenti sopra il messaggio d'errore.
      event.currentTarget.querySelector('input[name="venue"]')?.scrollIntoView({ block: 'center' });
      return;
    }
    const data = new FormData(event.currentTarget);
    data.set(ELAPSED_FIELD, String(openedAt.current ? Date.now() - openedAt.current : 0));
    startTransition(() => formAction(data));
  };

  const isInvalid = (name: GiftCardOrderField) =>
    state.invalid.includes(name) || (name === 'venue' && (cityMissing || cityTooFar));
  const invalidProps = (name: GiftCardOrderField) => (isInvalid(name) ? { 'aria-invalid': true as const } : {});

  let status = '';
  const { payment } = content;
  if (pending) status = method === 'card' ? content.redirecting : '';
  else if (cityMissing) status = content.status.invalid;
  else if (state.status === 'invalid') status = content.status.invalid;
  else if (state.status === 'unavailable') status = content.status.unavailable;
  else if (state.status === 'limited') status = payment.limited;

  if (paid) {
    return (
      <div className={styles.layout}>
        <div className={styles.intro}>{intro}</div>
        {/* Pagamento riuscito: conferma ben visibile al posto del modulo vuoto. */}
        <section className={styles.paid} role="status" aria-labelledby={fieldId('paid-title')} data-gift-card-paid>
          <span className={styles.paidMark} aria-hidden="true">
            ✓
          </span>
          <h2 id={fieldId('paid-title')}>{content.status.successTitle}</h2>
          <p>{content.status.success}</p>
          <a className="btn btn-outline-dark" href={pagePath(lang, 'giftCard')}>
            {content.status.successAgain}
          </a>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.layout}>
      <div className={styles.intro}>{intro}</div>
      <div className={`${styles.aside} enter`} style={{ '--i': 2 } as CSSProperties}>
        <VoucherPreview lang={lang} draft={draft} content={content} />
      </div>
      <form
        className={`${styles.picker} ${styles.form}`}
        noValidate
        onSubmit={onSubmit}
        // `onChange` risale dai campi al modulo: l'anteprima legge i valori a ogni modifica.
        ref={formRef}
        onChange={(event) => {
          setDraft(readDraft(event.currentTarget));
          saveDraft();
        }}
      >
        <input type="hidden" name="lang" value={lang} />
        {/* Trappola anti-bot: fuori schermo e fuori dal Tab, la compila solo chi riempie tutto in automatico. */}
        <div className={styles.trap} aria-hidden="true">
          <label>
            Website
            <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>

        {/* Pacchetto: decide la grafica della gift card e il prezzo a persona. */}
        <fieldset className={styles.group}>
          <legend className="eyebrow">{packages.label}</legend>
          <div className={styles.packages} {...invalidProps('package')}>
            {GIFT_CARD_PACKAGES.map((value) => (
              <label key={value} className={styles.package}>
                <input
                  type="radio"
                  name="package"
                  value={value}
                  checked={pkg === value}
                  onChange={() => setPkg(value)}
                />
                <span className={styles.packageCard}>
                  <span className={styles.packageName}>{packages.items[value].name}</span>
                  <span className={styles.packageText}>{packages.items[value].text}</span>
                  <span className={styles.packagePrice}>
                    {formatPrice(packagePrice(value, currency), currency, lang)}{' '}
                    <small>{packages.perPerson}</small>
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend className="eyebrow">{content.optionsLabel}</legend>
          <div className={styles.fields}>
            <div className="field">
              <label htmlFor={fieldId('people')}>{form.people} *</label>
              <input
                id={fieldId('people')}
                name="people"
                type="number"
                min={GIFT_CARD_MIN_PEOPLE}
                step={1}
                inputMode="numeric"
                required
                aria-describedby={fieldId('people-hint')}
                onChange={(event) => setPeopleText(event.target.value)}
                {...invalidProps('people')}
              />
              <small id={fieldId('people-hint')} className={styles.hint}>
                {form.peopleHint}
              </small>
            </div>
          </div>
          {/* Totale calcolato: prezzo a persona del pacchetto × persone (ricalcolato sul server). */}
          <div className={styles.total} aria-live="polite">
            <span className={styles.totalLabel}>{packages.total}</span>
            {amount !== null && !tooMany ? (
              <>
                <span className={styles.totalAmount}>{formatPrice(amount, currency, lang)}</span>
                <span className={styles.totalDetail}>
                  {packages.totalDetail.replace('{price}', pricePerPerson).replace('{people}', String(people))}
                </span>
              </>
            ) : (
              <span className={styles.totalDetail}>
                {tooMany ? content.status.invalid : packages.totalEmpty}
              </span>
            )}
          </div>
          <div className="field">
            <p className="qlabel">{form.currencyLabel}</p>
            <div className="chips" role="radiogroup" aria-label={form.currencyLabel}>
              {GIFT_CARD_CURRENCIES.map((value) => (
                <label key={value} className="chip">
                  <input
                    type="radio"
                    name="currency"
                    value={value}
                    checked={currency === value}
                    onChange={() => setCurrency(value)}
                  />
                  <span>{value === 'eur' ? form.currencyEur : form.currencyChf}</span>
                </label>
              ))}
            </div>
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend className="eyebrow">{form.buyerTitle}</legend>
          <div className={styles.fields}>
            <div className="field">
              <label htmlFor={fieldId('buyerName')}>{form.buyerName} *</label>
              <input
                id={fieldId('buyerName')}
                name="buyerName"
                autoComplete="name"
                maxLength={100}
                required
                {...invalidProps('buyerName')}
              />
            </div>
            <div className="field">
              <label htmlFor={fieldId('buyerEmail')}>{form.buyerEmail} *</label>
              <input
                id={fieldId('buyerEmail')}
                name="buyerEmail"
                type="email"
                autoComplete="email"
                required
                {...invalidProps('buyerEmail')}
              />
            </div>
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend className="eyebrow">{form.recipientTitle}</legend>
          <div className={styles.fields}>
            <div className="field">
              <label htmlFor={fieldId('recipientName')}>{form.recipientName} *</label>
              <input
                id={fieldId('recipientName')}
                name="recipientName"
                maxLength={100}
                required
                {...invalidProps('recipientName')}
              />
            </div>
            <div className={`field ${styles.wide}`}>
              <label htmlFor={fieldId('message')}>{form.message}</label>
              <textarea
                id={fieldId('message')}
                name="message"
                maxLength={MESSAGE_MAX_LENGTH}
                rows={3}
                aria-describedby={fieldId('message-hint')}
                onChange={(event) => setMessageLength(event.target.value.length)}
                {...invalidProps('message')}
              />
              <small id={fieldId('message-hint')} className={styles.hint}>
                {form.messageHint.replace('{max}', String(MESSAGE_MAX_LENGTH))} ({messageLength}/{MESSAGE_MAX_LENGTH})
              </small>
            </div>
          </div>
        </fieldset>

        {/* Città della cena (solo città, scelta tra i suggerimenti), con distanza e avviso oltre i 40 km. */}
        <fieldset className={styles.group}>
          <legend className="eyebrow">{form.venueTitle}</legend>
          <div className="field">
            <label htmlFor={fieldId('venue')}>{form.venue} *</label>
            <VenueAutocomplete
              id={fieldId('venue')}
              name="venue"
              lang={lang}
              content={{
                ...location,
                addressPlaceholder: form.venuePlaceholder,
                noResults: form.venueNoResults,
                farWarning: form.venueFarWarning,
              }}
              disabled={false}
              invalid={isInvalid('venue')}
              persist={false}
              allowTyped={false}
              citiesOnly
              maxDistanceKm={MAX_SERVICE_KM}
              tooFarMessage={form.venueTooFar}
              key={restoredCity.key}
              initialPlace={restoredCity.place}
              onPlaceChange={(place) => {
                setCity(place);
                saveDraft(place);
                if (place) setCityMissing(false);
              }}
            />
            {isInvalid('venue') && !cityTooFar && <small className={styles.error}>{form.venueHint}</small>}
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend className="eyebrow">{form.deliverLabel}</legend>
          <div className="chips">
            {(['buyer', 'recipient'] as const).map((value) => (
              <label key={value} className="chip">
                <input
                  type="radio"
                  name="deliverTo"
                  value={value}
                  checked={deliverTo === value}
                  onChange={() => setDeliverTo(value)}
                />
                <span>{value === 'buyer' ? form.deliverBuyer : form.deliverRecipient}</span>
              </label>
            ))}
          </div>
          {deliverTo === 'recipient' && (
            <div className={`field ${styles.recipientEmail}`}>
              <label htmlFor={fieldId('recipientEmail')}>{form.recipientEmail} *</label>
              <input
                id={fieldId('recipientEmail')}
                name="recipientEmail"
                type="email"
                required
                {...invalidProps('recipientEmail')}
              />
            </div>
          )}
        </fieldset>

        {/*
          Solo su smartphone: l'anteprima in cima è lontana dai campi, quindi la gift card compilata
          ricompare qui, per ricontrollarla prima di pagare. Su computer è già accanto al modulo.
        */}
        <div className={styles.review}>
          <VoucherPreview lang={lang} draft={draft} content={content} label={content.preview.reviewLabel} preload={false} />
        </div>

        {/* Modo di pagamento: carta (disattivata finché Stripe non è configurato) o bonifico / TWINT. */}
        <fieldset className={styles.group}>
          <legend className="eyebrow">{payment.label}</legend>
          <div className="chips">
            {methods.map((value) => {
              const soon = value === 'card' && !cardEnabled;
              return (
                <label key={value} className={`chip ${soon ? styles.soon : ''}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={value}
                    checked={method === value}
                    disabled={soon}
                    onChange={() => setMethod(value)}
                  />
                  <span>
                    {payment[value]}
                    {soon && <small>{payment.cardSoon}</small>}
                  </span>
                </label>
              );
            })}
          </div>
          <small className={styles.hint}>{cardEnabled ? payment[`${method}Hint`] : payment.cardSoonHint}</small>
        </fieldset>

        <div className={styles.submit}>
          <button className="btn" type="submit" disabled={pending || cityTooFar}>
            {method === 'card' ? content.buy : payment.submitTransfer}
          </button>
          {method === 'card' && <p className={styles.secure}>{content.secureNote}</p>}
          <p className={styles.secure}>
            {/* Nuova scheda: il modulo compilato resta com'è. */}
            <a href={pagePath(lang, 'privacy')} target="_blank" rel="noopener">
              {content.privacyLink}
            </a>
          </p>
        </div>
        <p className="status" role="status">
          {status}
        </p>

        {/* Bonifico / TWINT: dati per il pagamento (gli stessi dell'e-mail). */}
        {state.status === 'transfer' && (
          <div className={styles.done} role="status">
            <p>{payment.transferDone.replace('{email}', state.email)}</p>
            {state.lines.length > 0 ? (
              <dl className={styles.details}>
                {state.lines.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>{payment.detailsLater}</p>
            )}
            <p>{payment.afterPayment}</p>
          </div>
        )}
      </form>
    </div>
  );
}
