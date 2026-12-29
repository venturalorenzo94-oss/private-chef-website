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
  /** Card payment active (Stripe configured); otherwise the card appears as "coming soon". */
  cardEnabled: boolean;
  /** Texts of the field with suggestions (the same as the Quote form), for the dinner city. */
  location: Dictionary['quote']['location'];
  /** Page header: above the form, with the preview next to it (above it on mobile). */
  intro: ReactNode;
}

/** Current form values, for the preview. */
function readDraft(form: HTMLFormElement): VoucherDraft {
  const draft: VoucherDraft = {};
  for (const [name, value] of new FormData(form)) if (typeof value === 'string') draft[name] = value;
  return draft;
}

const initialState: GiftCardFormState = { status: 'idle', invalid: [] };

/** Payment methods: card only if Stripe is configured. */
type PaymentMethod = 'card' | 'transfer';

/**
 * Gift card purchase: package (Essential, Signature, Prestige) and number of people, which give the
 * total (price per person × people), buyer and recipient details, dinner city (with the surcharge
 * warning beyond 40 km), who to send it to, and payment on Stripe. Next to the form, the gift card
 * preview (artwork of the chosen package) updates on every change. The total shown here is only
 * indicative: the amount charged is recalculated on the server.
 */
export function GiftCardPicker({ lang, content, cardEnabled, location, intro }: Readonly<GiftCardPickerProps>) {
  const [state, formAction, pending] = useActionState(submitGiftCardOrder, initialState);
  // The card option is always visible; until Stripe is configured it is disabled and bank transfer
  // is preselected.
  const methods: PaymentMethod[] = ['card', 'transfer'];
  const [method, setMethod] = useState<PaymentMethod>(cardEnabled ? 'card' : 'transfer');
  // Moment the page was opened, in the browser: on submit it becomes the time taken to fill in the
  // form.
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = Date.now();
  }, []);

  // Order successful: the draft is no longer needed.
  useEffect(() => {
    if (state.status === 'transfer') clearGiftCardDraft();
  }, [state]);
  const [deliverTo, setDeliverTo] = useState<'buyer' | 'recipient'>('buyer');
  const [currency, setCurrency] = useState<(typeof GIFT_CARD_CURRENCIES)[number]>('eur');
  const [pkg, setPkg] = useState<GiftCardPackage>('essential');
  const [peopleText, setPeopleText] = useState('');
  // City chosen from the suggestions: without a choice the form is not submitted (no free text).
  const [city, setCity] = useState<PlaceSuggestion | null>(null);
  const [cityMissing, setCityMissing] = useState(false);
  // City beyond the served area: the order is not submitted (the server checks it again).
  const cityTooFar = city !== null && distanceKm(CHEF_BASE, city.position) > MAX_SERVICE_KM;
  const [messageLength, setMessageLength] = useState(0);
  const [draft, setDraft] = useState<VoucherDraft>({});
  const formRef = useRef<HTMLFormElement>(null);
  // City restored from the draft: changing `key` restarts the field with that value.
  const [restoredCity, setRestoredCity] = useState<{ key: number; place: PlaceSuggestion | null }>({
    key: 0,
    place: null,
  });

  // Saves the draft (fields and chosen city) on every change: reloading the page brings everything
  // back.
  const saveDraft = (place: PlaceSuggestion | null = city) => {
    if (formRef.current) saveGiftCardDraft(readDraft(formRef.current), place);
  };

  // Return from Stripe after a successful payment (`?acquisto=ok`): the confirmation box replaces
  // the form, and the draft is no longer needed.
  const [paid, setPaid] = useState(false);
  // The confirmation must be the first thing visible, on phones too.
  useEffect(() => {
    if (paid) document.querySelector('[data-gift-card-paid]')?.scrollIntoView({ block: 'center' });
  }, [paid]);

  // On opening, restores the draft, except when returning from a successful payment. First the
  // choices (React state), then, after the render that shows the conditional fields, the texts.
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
      // Whoever returns with a draft has already filled in the form: no anti-bot minimum wait.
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

  // Indicative total: package price per person × people, in the chosen currency.
  const people = Number.parseInt(peopleText, 10);
  const peopleOk = Number.isInteger(people) && people >= GIFT_CARD_MIN_PEOPLE;
  const amount = peopleOk ? giftCardAmount(pkg, people, currency) : null;
  const tooMany = amount !== null && amount > GIFT_CARD_MAX_AMOUNT * 100;
  const pricePerPerson = formatPrice(packagePrice(pkg, currency), currency, lang);

  // Manual submit: with `<form action>` React would clear the form even on error.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!city || cityTooFar) {
      setCityMissing(!city);
      // Scroll only, no focus: it would open the suggestions over the error message.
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
        {/* Payment successful: clearly visible confirmation in place of the empty form. */}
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
        // `onChange` bubbles up from the fields to the form: the preview reads the values on every
        // change.
        ref={formRef}
        onChange={(event) => {
          setDraft(readDraft(event.currentTarget));
          saveDraft();
        }}
      >
        <input type="hidden" name="lang" value={lang} />
        {/* Anti-bot trap: off screen and out of the Tab order, only filled in by whoever fills
            in everything automatically. */}
        <div className={styles.trap} aria-hidden="true">
          <label>
            Website
            <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>

        {/* Package: decides the gift card artwork and the price per person. */}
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
          {/* Calculated total: package price per person × people (recalculated on the server). */}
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

        {/* Dinner city (cities only, chosen from the suggestions), with distance and a warning
            beyond 40 km. */}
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
          * Smartphones only: the preview at the top is far from the fields, so the completed gift
          * card appears again here, to check it before paying. On computers it is already next to
          * the form.
          */}
        <div className={styles.review}>
          <VoucherPreview lang={lang} draft={draft} content={content} label={content.preview.reviewLabel} preload={false} />
        </div>

        {/* Payment method: card (disabled until Stripe is configured) or bank transfer / TWINT. */}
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
            {/* New tab: the completed form stays as it is. */}
            <a href={pagePath(lang, 'privacy')} target="_blank" rel="noopener">
              {content.privacyLink}
            </a>
          </p>
        </div>
        <p className="status" role="status">
          {status}
        </p>

        {/* Bank transfer / TWINT: payment details (the same as in the email). */}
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
