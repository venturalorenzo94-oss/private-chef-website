'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { invalidQuoteFields, type QuoteRequiredField } from '@/lib/quote-form';
import {
  carryDraft,
  clearFormDraft,
  draftCarriedAt,
  endDraftCarry,
  loadFormDraft,
  restoreChoices,
  restoreFields,
  saveFormDraft,
} from '@/lib/quote-draft';
import { composeQuoteMessage, lowerFirst, type Choice } from '@/lib/quote-message';
import { SERVICE_EVENT_TYPE, SERVICE_PARAM, serviceFromParam } from '@/lib/quote-service';
import { pagePath, type ServicePageKey } from '@/lib/i18n/paths';
import { whatsappUrl } from '@/lib/whatsapp';
import { StepNumber } from '../motion/StepNumber';
import { VenueAutocomplete } from './VenueAutocomplete';
import styles from './QuoteForm.module.css';

type QuoteContent = Dictionary['quote'];
type Formulas = Dictionary['servicePage']['menus'];

/** Position of "Private dinner" in `event.types`: it is the type that changes the form. */
const PRIVATE_DINNER = 0;

/** Position of "Private chef for your holiday": it also has only the address field. */
const VACATION = 1;

/** Types (positions in `event.types`) that can last several days: holiday and wedding. */
const MULTI_DAY_TYPES: readonly number[] = [1, 2];

/** The address has its own draft, managed by `VenueAutocomplete`. */
const DRAFT_SKIP = ['address'] as const;

export interface QuoteFormProps {
  lang: Locale;
  content: QuoteContent;
  /** Menus with price per person (Private dinner page): the private dinner menu options. */
  formulas: Formulas;
  /** Service names, for "Other" when the originating service has no matching type. */
  serviceNames: Record<ServicePageKey, string>;
  /** Marco's number: submitting opens a WhatsApp chat with this number. */
  whatsappPhone: string;
  /** Marco's email, for those who prefer to send the request by email. */
  email: string;
}

interface SectionProps {
  number: number;
  title: string;
  children: ReactNode;
  /**
   * Hidden and disabled section: the fields keep the choice but are neither submitted nor validated
   * (e.g. the menu option when private dinner is not selected).
   */
  inactive?: boolean;
}

/** Numbered form section ("01", "02", … with `StepNumber`). */
function Section({ number, title, children, inactive = false }: Readonly<SectionProps>) {
  return (
    <fieldset className={styles.section} hidden={inactive} disabled={inactive}>
      <legend>
        <StepNumber index={number - 1} /> {title}
      </legend>
      {children}
    </fieldset>
  );
}

interface ChipGroupProps {
  name: string;
  type: 'checkbox' | 'radio';
  options: string[];
  /** Value of the "Other" option: if present, selecting it shows a text field. */
  other?: string;
  otherLabel?: string;
  /** Accessible label of the group when it differs from the section legend. */
  label?: string;
  /** Called with the value of the option just selected. */
  onSelect?: (value: string) => void;
  /** Radio only: preselects the first option (default). */
  preselectFirst?: boolean;
}

/** Group of chips (checkbox or radio) with the optional "Other" choice and its field. */
function ChipGroup({
  name,
  type,
  options,
  other,
  otherLabel,
  label,
  onSelect,
  preselectFirst = true,
}: Readonly<ChipGroupProps>) {
  const [otherChecked, setOtherChecked] = useState(false);
  const otherId = useId();
  const all = other ? [...options, other] : options;

  return (
    <>
      <div className="chips" role={label ? 'group' : undefined} aria-label={label}>
        {all.map((option, index) => (
          <label key={option} className="chip">
            <input
              type={type}
              name={name}
              value={option}
              defaultChecked={type === 'radio' && preselectFirst && index === 0}
              onChange={(event) => {
                // With radios, selecting another option deselects "Other" without an event.
                const form = event.currentTarget.form;
                const otherInput = form?.querySelector<HTMLInputElement>(
                  `input[name="${name}"][value="${CSS.escape(other ?? '')}"]`,
                );
                setOtherChecked(Boolean(otherInput?.checked));
                if (event.currentTarget.checked) onSelect?.(option);
              }}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
      {other && otherChecked && (
        <div className="field">
          <label htmlFor={otherId}>{otherLabel}</label>
          <input id={otherId} name={`${name}-altro`} />
        </div>
      )}
    </>
  );
}

/** Conversational WhatsApp message with all the completed fields, in the page language. */
function buildQuoteMessage(data: FormData, content: QuoteContent, formulas: Formulas, lang: Locale): string {
  const text = (name: string) => String(data.get(name) ?? '').trim();
  /** Indices of the chosen options; `options.length` is "Other". */
  const choice = (name: string, options: readonly string[]): Choice => {
    const all = [...options, content.other];
    return {
      indices: data
        .getAll(name)
        .map((value) => all.indexOf(String(value)))
        .filter((i) => i >= 0),
      other: text(`${name}-altro`),
    };
  };
  const { event, location, services, menu, source } = content;

  const dateFormat = new Intl.DateTimeFormat(lang, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  /** Field date (`yyyy-mm-dd`) written out in full, or the text as it is if invalid. */
  const formatDate = (name: string) => {
    const date = new Date(`${text(name)}T00:00`);
    return Number.isNaN(date.getTime()) ? text(name) : dateFormat.format(date);
  };
  const km = Number.parseFloat(text('address-distanceKm'));
  const serviceChoice = choice('services', services.options);
  const eventType = choice('eventType', event.types);
  const privateDinner = eventType.indices[0] === PRIVATE_DINNER;
  // Holiday: this too only shows the address field, with no venue choice.
  const addressOnly = privateDinner || eventType.indices[0] === VACATION;
  // The menu option only exists for private dinners (otherwise its fields are not in the form).
  const formula = formulas.items[Number.parseInt(text('formula'), 10)];

  return composeQuoteMessage(
    {
      firstName: text('firstName'),
      lastName: text('lastName'),
      email: text('email'),
      phone: text('phone'),
      eventType,
      date: formatDate('date'),
      // Only present for multi-day events (otherwise the field is not in the form).
      dateEnd: text('dateEnd') ? formatDate('dateEnd') : '',
      guests: Number(text('guests')),
      budget: text('budget'),
      // Private dinner or holiday: only the address field, as with "I already have a venue".
      venue: addressOnly ? 0 : (choice('location', location.options).indices[0] ?? null),
      address: text('address'),
      distanceKm: Number.isFinite(km) ? km : null,
      formula: formula
        ? {
            name: formula.name,
            price: formula.price,
            currency: formulas.currency,
          }
        : null,
      services: serviceChoice.indices.flatMap((i) => {
        if (i < services.options.length) return [lowerFirst(services.options[i])];
        return serviceChoice.other ? [serviceChoice.other] : [];
      }),
      menu: choice('menu', menu.options).indices,
      allergies: text('allergies'),
      notes: text('notes'),
      source: choice('source', source.options),
    },
    content.message,
    lang,
  );
}

/**
 * When coming from a service page (`?servizio=…`), selects the matching event type, or "Other" with
 * the service name if there is none.
 */
function preselectService(form: HTMLFormElement, lang: Locale, serviceNames: Record<ServicePageKey, string>) {
  const service = serviceFromParam(lang, new URLSearchParams(window.location.search).get(SERVICE_PARAM));
  if (!service) return;
  const options = form.querySelectorAll<HTMLInputElement>('input[name="eventType"]');
  const index = SERVICE_EVENT_TYPE[service];
  if (index !== null) {
    options[index]?.click();
    return;
  }
  options[options.length - 1]?.click();
  // The "Other" field appears after the render.
  window.setTimeout(() => {
    const other = form.querySelector<HTMLInputElement>('input[name="eventType-altro"]');
    if (other && !other.value) other.value = serviceNames[service];
    saveFormDraft(form, DRAFT_SKIP);
  });
}

/**
 * Quote form in numbered sections, which changes with the event type. For a private dinner the
 * budget is disabled, the venue becomes a single address field, a note on extra costs appears below
 * the services and the (required) menu option is added. A valid submission opens WhatsApp on the
 * chat with Marco, with a message summarizing the form.
 */
export function QuoteForm({ lang, content, formulas, serviceNames, whatsappPhone, email }: Readonly<QuoteFormProps>) {
  const [invalid, setInvalid] = useState<QuoteRequiredField[]>([]);
  const [status, setStatus] = useState(content.status.initial);
  // The first option ("I already have a venue") is preselected and enables the address field.
  const [hasVenue, setHasVenue] = useState(true);
  // Chosen type (position in `event.types`, -1 for none or "Other").
  const [eventIndex, setEventIndex] = useState(-1);
  const privateDinner = eventIndex === PRIVATE_DINNER;
  // Holiday: the venue is only the name/address field, with no radio choice.
  const vacation = eventIndex === VACATION;
  const addressOnly = privateDinner || vacation;
  // The "several days" checkbox keeps its value even when the type does not support it.
  const [multiDayChecked, setMultiDayChecked] = useState(false);
  const multiDayAllowed = MULTI_DAY_TYPES.includes(eventIndex);
  const multiDay = multiDayAllowed && multiDayChecked;
  const needsAddress = addressOnly || hasVenue;
  const formRef = useRef<HTMLFormElement>(null);
  // True while restoring the draft: the simulated clicks must not overwrite it halfway through.
  const restoringRef = useRef(true);
  const id = useId();

  // The draft only follows a language change: a click on the other language's link (`hreflang`)
  // marks it to be resumed. Reloading or leaving the page removes the mark, so the form starts
  // empty (on a language change it stays, because it is more recent than the page opening).
  useEffect(() => {
    const openedAt = Date.now();
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest?.('a[hreflang]')) carryDraft();
    };
    const onPageHide = () => {
      const at = draftCarriedAt();
      if (at === null || at < openedAt) endDraftCarry();
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  // After a language change, restores the draft: first the choices, then, after the render that
  // shows any "Other" fields and the menu option, the texts. Otherwise deletes it.
  useEffect(() => {
    const form = formRef.current;
    const draft = loadFormDraft();
    if (!form || !draft) {
      clearFormDraft();
      restoringRef.current = false;
      if (form) preselectService(form, lang, serviceNames);
      return;
    }
    restoreChoices(form, draft, DRAFT_SKIP);
    const timer = window.setTimeout(() => {
      // Second pass: the menu option can only be chosen after private dinner has rendered.
      restoreChoices(form, draft, DRAFT_SKIP);
      restoreFields(form, draft, DRAFT_SKIP);
      restoringRef.current = false;
      // Resumed only once: a later return to the page starts empty.
      endDraftCarry();
    });
    return () => window.clearTimeout(timer);
    // Stable dependencies: language and names come from the page (server) and do not change.
  }, [lang, serviceNames]);

  const saveDraft = () => {
    if (!restoringRef.current && formRef.current) saveFormDraft(formRef.current, DRAFT_SKIP);
  };
  const fieldId = (name: string) => `${id}-${name}`;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '');
    const errors = invalidQuoteFields({
      firstName: text('firstName'),
      lastName: text('lastName'),
      email: text('email'),
      phone: text('phone'),
      date: text('date'),
      multiDay,
      dateEnd: text('dateEnd'),
      guests: text('guests'),
      needsAddress,
      address: text('address'),
      needsBudget: !privateDinner,
      budget: text('budget'),
      needsFormula: privateDinner,
      formula: text('formula'),
      privacy: data.get('privacy') !== null,
    });
    setInvalid(errors);

    if (errors.length > 0) {
      setStatus(content.status.invalid);
      formRef.current?.querySelector<HTMLInputElement>(`[name="${errors[0]}"]`)?.focus();
      return;
    }

    const message = buildQuoteMessage(data, content, formulas, lang);

    // The "by email" button is a second submit: pressing Enter always uses WhatsApp.
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (submitter?.getAttribute('value') === 'email') {
      const name = [text('firstName'), text('lastName')].map((s) => s.trim()).join(' ');
      const subject = content.emailSubject.replace('{name}', name);
      // mailto opens the mail program without leaving the page.
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
      setStatus(content.status.sentEmail.replace('{email}', email));
      return;
    }

    const url = whatsappUrl(whatsappPhone, message);
    // New tab (the form stays filled in); if the browser blocks it, it opens here.
    const tab = window.open(url, '_blank');
    if (tab) tab.opener = null;
    else window.location.href = url;
    setStatus(content.status.sent);
  };

  const invalidProps = (name: QuoteRequiredField) => (invalid.includes(name) ? { 'aria-invalid': true as const } : {});

  const { client, event, location, services, formula, menu, allergies, source, notes } = content;
  // Section numbers in render order: the menu option only appears for private dinners.
  let sectionCount = 0;
  const nextSection = () => ++sectionCount;

  return (
    <form ref={formRef} className={styles.form} noValidate onSubmit={onSubmit} onChange={saveDraft}>
      <Section number={nextSection()} title={client.title}>
        <div className={styles.grid}>
          <div className="field">
            <label htmlFor={fieldId('firstName')}>{client.firstName} *</label>
            <input
              id={fieldId('firstName')}
              name="firstName"
              autoComplete="given-name"
              required
              {...invalidProps('firstName')}
            />
          </div>
          <div className="field">
            <label htmlFor={fieldId('lastName')}>{client.lastName} *</label>
            <input
              id={fieldId('lastName')}
              name="lastName"
              autoComplete="family-name"
              required
              {...invalidProps('lastName')}
            />
          </div>
          <div className="field">
            <label htmlFor={fieldId('email')}>{client.email} *</label>
            <input
              id={fieldId('email')}
              name="email"
              type="email"
              autoComplete="email"
              required
              {...invalidProps('email')}
            />
          </div>
          <div className="field">
            <label htmlFor={fieldId('phone')}>{client.phone} *</label>
            <input
              id={fieldId('phone')}
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              {...invalidProps('phone')}
            />
          </div>
        </div>
      </Section>

      <Section number={nextSection()} title={event.title}>
        <p className="qlabel">{event.typeLabel}</p>
        <ChipGroup
          name="eventType"
          type="radio"
          preselectFirst={false}
          options={event.types}
          other={content.other}
          otherLabel={content.otherLabel}
          label={event.typeLabel}
          onSelect={(value) => setEventIndex(event.types.indexOf(value))}
        />
        {/* Only for holidays and weddings: with the checkbox the date becomes a range. */}
        <div hidden={!multiDayAllowed}>
          <label className={styles.check}>
            <input
              type="checkbox"
              name="multiDay"
              onChange={(change) => setMultiDayChecked(change.currentTarget.checked)}
            />
            <span>{event.multiDay}</span>
          </label>
        </div>
        <div className={multiDay ? `${styles.grid} ${styles.three}` : styles.grid}>
          <div className="field">
            <label htmlFor={fieldId('date')}>{multiDay ? event.dateStart : event.date} *</label>
            <input
              id={fieldId('date')}
              name="date"
              type="date"
              required
              aria-describedby={fieldId('date-hint')}
              {...invalidProps('date')}
            />
            <small id={fieldId('date-hint')} className={styles.hint}>
              {event.dateHint}
            </small>
          </div>
          {multiDay && (
            <div className="field">
              <label htmlFor={fieldId('dateEnd')}>{event.dateEnd} *</label>
              <input
                id={fieldId('dateEnd')}
                name="dateEnd"
                type="date"
                required
                aria-describedby={fieldId('dateEnd-hint')}
                {...invalidProps('dateEnd')}
              />
              <small id={fieldId('dateEnd-hint')} className={styles.hint}>
                {event.dateEndHint}
              </small>
            </div>
          )}
          <div className="field">
            <label htmlFor={fieldId('guests')}>{event.guests} *</label>
            <input
              id={fieldId('guests')}
              name="guests"
              type="number"
              min={1}
              inputMode="numeric"
              required
              aria-describedby={fieldId('guests-hint')}
              {...invalidProps('guests')}
            />
            <small id={fieldId('guests-hint')} className={styles.hint}>
              {event.guestsHint}
            </small>
          </div>
        </div>
        <div className="field">
          <label htmlFor={fieldId('budget')}>
            {event.budget}
            {privateDinner ? '' : ' *'}
          </label>
          {/* Disabled for private dinners: it is not submitted, the price is that of the menu
              option. */}
          <input
            id={fieldId('budget')}
            name="budget"
            disabled={privateDinner}
            required={!privateDinner}
            placeholder={privateDinner ? event.budgetDisabled : event.budgetPlaceholder}
            {...invalidProps('budget')}
          />
        </div>
      </Section>

      {/* Private dinner or holiday: no venue choice, only the address (same field, which keeps
          its text). */}
      <Section number={nextSection()} title={privateDinner ? location.dinnerTitle : location.title}>
        <div hidden={addressOnly}>
          <ChipGroup
            name="location"
            type="radio"
            options={location.options}
            onSelect={(value) => setHasVenue(value === location.options[0])}
          />
        </div>
        <div className="field">
          <label htmlFor={fieldId('address')}>
            {privateDinner ? location.dinnerAddress : location.address}
            {needsAddress && ' *'}
          </label>
          <VenueAutocomplete
            id={fieldId('address')}
            name="address"
            lang={lang}
            content={location}
            disabled={!needsAddress}
            invalid={needsAddress && invalid.includes('address')}
          />
        </div>
      </Section>

      {/* Always present: when changing type and returning to private dinner, the menu option
          stays chosen. It comes before the requested services. */}
      <Section number={privateDinner ? nextSection() : 0} title={`${formula.title} *`} inactive={!privateDinner}>
        <div className={`${styles.formulas} ${invalid.includes('formula') ? styles.invalid : ''}`}>
          {formulas.items.map((item, index) => (
            <label key={item.name} className={styles.formula}>
              <input type="radio" name="formula" value={index} {...invalidProps('formula')} />
              <span className={styles.formulaCard}>
                <span className={styles.formulaName}>{item.name}</span>
                <span className={styles.formulaText}>{item.text}</span>
                <span className={styles.formulaPrice}>
                  {item.price} <small>{formulas.currency}</small>
                  <small className={styles.perPerson}>{formulas.perPerson}</small>
                </span>
              </span>
            </label>
          ))}
        </div>
      </Section>

      <Section number={nextSection()} title={services.title}>
        <ChipGroup
          name="services"
          type="checkbox"
          options={services.options}
          other={content.other}
          otherLabel={content.otherLabel}
        />
        {privateDinner && <p className={styles.note}>{services.extraCost}</p>}
      </Section>

      <Section number={nextSection()} title={menu.title}>
        <ChipGroup name="menu" type="checkbox" options={menu.options} />
      </Section>

      <Section number={nextSection()} title={allergies.title}>
        <div className="field">
          <label htmlFor={fieldId('allergies')}>{allergies.label}</label>
          <textarea id={fieldId('allergies')} name="allergies" />
        </div>
      </Section>

      <Section number={nextSection()} title={source.title}>
        <ChipGroup
          name="source"
          type="checkbox"
          options={source.options}
          other={content.other}
          otherLabel={content.otherLabel}
        />
      </Section>

      <Section number={nextSection()} title={notes.title}>
        <div className="field">
          <label htmlFor={fieldId('notes')}>{notes.label}</label>
          <textarea id={fieldId('notes')} name="notes" />
        </div>
      </Section>

      <div className={styles.foot}>
        <label className={styles.consent}>
          <input type="checkbox" name="privacy" required {...invalidProps('privacy')} />
          <span>
            {content.privacy} *{' '}
            {/* New tab: the completed form stays as it is. */}
            <a href={pagePath(lang, 'privacy')} target="_blank" rel="noopener">
              {content.privacyLink}
            </a>
          </span>
        </label>
        <div className={styles.submit}>
          <button className="btn" type="submit">
            {content.submit}
          </button>
          <span className="status" role="status">
            {status}
          </span>
        </div>
        <p className={styles.alt}>
          {content.emailPrompt}{' '}
          <button className={styles.altLink} type="submit" name="channel" value="email">
            {content.emailLink}
          </button>
        </p>
      </div>
    </form>
  );
}
