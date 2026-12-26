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

/** Posizione di «Cena privata» in `event.types`: è la tipologia che cambia il modulo. */
const PRIVATE_DINNER = 0;

/** Posizione di «Chef privato per la tua vacanza»: anche lei ha solo il campo indirizzo. */
const VACATION = 1;

/** Tipologie (posizioni in `event.types`) che possono durare più giorni: vacanza e matrimonio. */
const MULTI_DAY_TYPES: readonly number[] = [1, 2];

/** L'indirizzo ha una bozza propria, gestita da `VenueAutocomplete`. */
const DRAFT_SKIP = ['address'] as const;

export interface QuoteFormProps {
  lang: Locale;
  content: QuoteContent;
  /** Menù con prezzo a persona (pagina Cena privata): le formule della cena privata. */
  formulas: Formulas;
  /** Nomi dei servizi, per «Altro» quando il servizio di provenienza non ha una tipologia. */
  serviceNames: Record<ServicePageKey, string>;
  /** Numero di Marco: l'invio apre una chat WhatsApp con questo numero. */
  whatsappPhone: string;
  /** E-mail di Marco, per chi preferisce inviare la richiesta per posta. */
  email: string;
}

interface SectionProps {
  number: number;
  title: string;
  children: ReactNode;
  /**
   * Sezione nascosta e disattivata: i campi conservano la scelta ma non vengono inviati né
   * validati (es. la formula quando non è selezionata la cena privata).
   */
  inactive?: boolean;
}

/** Sezione numerata del modulo («01», «02», … con `StepNumber`). */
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
  /** Valore dell'opzione «Altro»: se presente, selezionarla mostra un campo di testo. */
  other?: string;
  otherLabel?: string;
  /** Etichetta accessibile del gruppo quando non coincide con la legenda della sezione. */
  label?: string;
  /** Chiamata con il valore dell'opzione appena selezionata. */
  onSelect?: (value: string) => void;
  /** Solo radio: preseleziona la prima opzione (predefinito). */
  preselectFirst?: boolean;
}

/** Gruppo di chip (checkbox o radio) con l'eventuale opzione «Altro» e il relativo campo. */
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
                // Con i radio la selezione di un'altra opzione deseleziona «Altro» senza evento.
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

/** Messaggio WhatsApp discorsivo con tutti i campi compilati, nella lingua della pagina. */
function buildQuoteMessage(data: FormData, content: QuoteContent, formulas: Formulas, lang: Locale): string {
  const text = (name: string) => String(data.get(name) ?? '').trim();
  /** Indici delle opzioni scelte; `options.length` è «Altro». */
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
  /** Data del campo (`yyyy-mm-dd`) scritta per esteso, o il testo così com'è se non valida. */
  const formatDate = (name: string) => {
    const date = new Date(`${text(name)}T00:00`);
    return Number.isNaN(date.getTime()) ? text(name) : dateFormat.format(date);
  };
  const km = Number.parseFloat(text('address-distanceKm'));
  const serviceChoice = choice('services', services.options);
  const eventType = choice('eventType', event.types);
  const privateDinner = eventType.indices[0] === PRIVATE_DINNER;
  // Vacanza: anche lei mostra solo il campo indirizzo, senza scelta della location.
  const addressOnly = privateDinner || eventType.indices[0] === VACATION;
  // La formula c'è solo per la cena privata (altrimenti i suoi campi non sono nel modulo).
  const formula = formulas.items[Number.parseInt(text('formula'), 10)];

  return composeQuoteMessage(
    {
      firstName: text('firstName'),
      lastName: text('lastName'),
      email: text('email'),
      phone: text('phone'),
      eventType,
      date: formatDate('date'),
      // Presente solo per gli eventi di più giorni (altrimenti il campo non è nel modulo).
      dateEnd: text('dateEnd') ? formatDate('dateEnd') : '',
      guests: Number(text('guests')),
      budget: text('budget'),
      // Cena privata o vacanza: c'è solo il campo indirizzo, come con «Ho già una location».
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
 * Arrivando dalla pagina di un servizio (`?servizio=…`) seleziona la tipologia di evento
 * corrispondente, oppure «Altro» con il nome del servizio se non ce n'è una.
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
  // Il campo «Altro» compare dopo il render.
  window.setTimeout(() => {
    const other = form.querySelector<HTMLInputElement>('input[name="eventType-altro"]');
    if (other && !other.value) other.value = serviceNames[service];
    saveFormDraft(form, DRAFT_SKIP);
  });
}

/**
 * Modulo Preventivo in sezioni numerate, che cambia con la tipologia di evento. Con la cena
 * privata il budget è disattivato, la location diventa un solo campo indirizzo, sotto i servizi
 * compare la nota sui costi aggiuntivi e si aggiunge la scelta della formula (obbligatoria).
 * Un invio valido apre WhatsApp sulla chat con Marco, con un messaggio che riassume il modulo.
 */
export function QuoteForm({ lang, content, formulas, serviceNames, whatsappPhone, email }: Readonly<QuoteFormProps>) {
  const [invalid, setInvalid] = useState<QuoteRequiredField[]>([]);
  const [status, setStatus] = useState(content.status.initial);
  // La prima opzione («Ho già una location») è preselezionata e abilita il campo indirizzo.
  const [hasVenue, setHasVenue] = useState(true);
  // Tipologia scelta (posizione in `event.types`, -1 per nessuna o «Altro»).
  const [eventIndex, setEventIndex] = useState(-1);
  const privateDinner = eventIndex === PRIVATE_DINNER;
  // Vacanza: la location è solo il campo con il nome/indirizzo, senza scelta radio.
  const vacation = eventIndex === VACATION;
  const addressOnly = privateDinner || vacation;
  // La casella «più giorni» conserva la scelta anche quando la tipologia non la prevede.
  const [multiDayChecked, setMultiDayChecked] = useState(false);
  const multiDayAllowed = MULTI_DAY_TYPES.includes(eventIndex);
  const multiDay = multiDayAllowed && multiDayChecked;
  const needsAddress = addressOnly || hasVenue;
  const formRef = useRef<HTMLFormElement>(null);
  // Vero durante il ripristino della bozza: i clic simulati non devono sovrascriverla a metà.
  const restoringRef = useRef(true);
  const id = useId();

  // La bozza segue solo il cambio di lingua: un clic sul link dell'altra lingua (`hreflang`)
  // la segna da riprendere. Ricaricando o lasciando la pagina l'indicazione si toglie, così il
  // modulo riparte vuoto (al cambio di lingua resta, perché è più recente dell'apertura).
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

  // Dopo un cambio di lingua ripristina la bozza: prima le scelte, poi, dopo il render che
  // mostra gli eventuali campi «Altro» e la formula, i testi. Altrimenti la cancella.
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
      // Secondo passaggio: la formula si può scegliere solo dopo il render della cena privata.
      restoreChoices(form, draft, DRAFT_SKIP);
      restoreFields(form, draft, DRAFT_SKIP);
      restoringRef.current = false;
      // Ripresa una volta sola: un successivo ritorno sulla pagina parte da vuoto.
      endDraftCarry();
    });
    return () => window.clearTimeout(timer);
    // Dipendenze stabili: lingua e nomi arrivano dalla pagina (server) e non cambiano.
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

    // Il pulsante «per e-mail» è un secondo submit: Invio da tastiera usa sempre WhatsApp.
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (submitter?.getAttribute('value') === 'email') {
      const name = [text('firstName'), text('lastName')].map((s) => s.trim()).join(' ');
      const subject = content.emailSubject.replace('{name}', name);
      // mailto apre il programma di posta senza lasciare la pagina.
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
      setStatus(content.status.sentEmail.replace('{email}', email));
      return;
    }

    const url = whatsappUrl(whatsappPhone, message);
    // Nuova scheda (il modulo resta compilato); se il browser la blocca, si apre qui.
    const tab = window.open(url, '_blank');
    if (tab) tab.opener = null;
    else window.location.href = url;
    setStatus(content.status.sent);
  };

  const invalidProps = (name: QuoteRequiredField) => (invalid.includes(name) ? { 'aria-invalid': true as const } : {});

  const { client, event, location, services, formula, menu, allergies, source, notes } = content;
  // Numeri delle sezioni nell'ordine di render: la formula compare solo per la cena privata.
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
        {/* Solo per vacanza e matrimonio: con la casella la data diventa un intervallo. */}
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
          {/* Disattivato per la cena privata: non viene inviato, il prezzo è quello della formula. */}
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

      {/* Cena privata o vacanza: niente scelta della location, solo l'indirizzo
          (stesso campo, che conserva il testo). */}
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

      {/* Sempre presente: cambiando tipologia e tornando alla cena privata la formula resta scelta.
          Viene prima dei servizi richiesti. */}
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
            {/* Nuova scheda: il modulo compilato resta com'è. */}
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
